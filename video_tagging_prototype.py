#!/usr/bin/env python3
"""
Apex Sports Intelligence — Computer Vision Video Tagging Prototype
===================================================================
Detects and classifies sports events (shots, passes, defensive actions)
from game film using classical computer vision techniques.

Approach:
  1. Background subtraction (MOG2) to isolate moving objects (players/ball)
  2. HOG-based people detection to locate players
  3. Optical flow (Farneback) to compute motion vectors
  4. Contour analysis + blob tracking across frames
  5. Rule-based event classification:
     - SHOT:  Small, fast-moving blob with ballistic trajectory
     - PASS:  Ball-like motion between two player groups
     - DEFENSE: Two player blobs converging rapidly (tackle/contest)
  6. Output: timestamped event log as JSON

Usage:
  python video_tagging_prototype.py --input game_film.mp4 --output events.json [--visualize]

Dependencies:
  opencv-python, numpy
"""

import argparse
import json
import os
import sys
import time
from collections import deque
from dataclasses import dataclass, field, asdict
from typing import List, Optional, Tuple

import cv2
import numpy as np


class NumpyEncoder(json.JSONEncoder):
    """Custom JSON encoder that handles numpy types."""
    def default(self, obj):
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            return float(obj)
        if isinstance(obj, (np.ndarray,)):
            return obj.tolist()
        if isinstance(obj, np.bool_):
            return bool(obj)
        return super().default(obj)


# ──────────────────────────────────────────────
# Data structures
# ──────────────────────────────────────────────

@dataclass
class TrackedBlob:
    """A tracked moving region across frames."""
    id: int
    positions: List[Tuple[float, float]] = field(default_factory=list)
    bboxes: List[Tuple[int, int, int, int]] = field(default_factory=list)
    speeds: List[float] = field(default_factory=list)
    timestamps: List[float] = field(default_factory=list)
    last_seen: int = 0
    birth_frame: int = 0
    label: str = "unknown"
    avg_area: float = 0.0

    @property
    def avg_speed(self) -> float:
        return float(np.mean(self.speeds)) if self.speeds else 0.0

    @property
    def direction(self) -> str:
        """Coarse direction label."""
        if len(self.positions) < 2:
            return "stationary"
        dx = self.positions[-1][0] - self.positions[0][0]
        dy = self.positions[-1][1] - self.positions[0][1]
        if abs(dx) < 5 and abs(dy) < 5:
            return "stationary"
        if abs(dx) > abs(dy):
            return "right" if dx > 0 else "left"
        return "down" if dy > 0 else "up"


@dataclass
class TaggedEvent:
    """A detected sports event with metadata."""
    event_type: str       # "shot" | "pass" | "defense"
    start_frame: int
    end_frame: int
    start_time: float     # seconds
    end_time: float       # seconds
    confidence: float     # 0.0 – 1.0
    location: Tuple[int, int] = (0, 0)
    description: str = ""


# ──────────────────────────────────────────────
# Video Tagging Engine
# ──────────────────────────────────────────────

class VideoTaggingEngine:
    """Core CV pipeline for sports event detection."""

    # Tunable thresholds
    MIN_BLOB_AREA = 80          # px² — filter out noise
    MAX_BLOB_AREA = 8000        # px² — max player/blob size
    SPEED_SHOT_THRESHOLD = 8.0  # px/frame — quick motion (shot)
    SPEED_PASS_THRESHOLD = 4.0  # px/frame — moderate motion (pass)
    PROXIMITY_DEFENSE = 80      # px — two blobs within this = defense
    BLOB_TTL = 10               # frames — blob disappears after this many misses
    CONFIDENCE_FLOOR = 0.30     # minimum confidence to emit event

    def __init__(self, video_path: str, visualize: bool = False):
        self.video_path = video_path
        self.visualize = visualize

        self.cap = cv2.VideoCapture(video_path)
        if not self.cap.isOpened():
            raise IOError(f"Cannot open video: {video_path}")

        self.fps = self.cap.get(cv2.CAP_PROP_FPS)
        self.total_frames = int(self.cap.get(cv2.CAP_PROP_FRAME_COUNT))
        self.frame_w = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        self.frame_h = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        # Background subtractor (MOG2 with shadow detection off)
        self.bg_subtractor = cv2.createBackgroundSubtractorMOG2(
            history=500, varThreshold=36, detectShadows=False
        )

        # HOG people detector
        self.hog = cv2.HOGDescriptor()
        self.hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())

        # Blob tracker (blob_id → TrackedBlob)
        self.tracked_blobs: dict[int, TrackedBlob] = {}
        self.next_blob_id = 0
        self.events: List[TaggedEvent] = []
        self.frame_count = 0

        # Previous frame (for optical flow)
        self.prev_gray: Optional[np.ndarray] = None

        # For event dedup
        self.recent_events: deque = deque(maxlen=30)

    def run(self) -> List[TaggedEvent]:
        """Process the entire video and return tagged events."""
        print(f"Processing {self.video_path} "
              f"({self.total_frames} frames @ {self.fps:.1f} fps, "
              f"{self.frame_w}x{self.frame_h})")

        if self.visualize:
            cv2.namedWindow("Apex CV Tagging", cv2.WINDOW_NORMAL)
            cv2.resizeWindow("Apex CV Tagging", 1280, 720)

        try:
            while True:
                ret, frame = self.cap.read()
                if not ret:
                    break

                self.frame_count += 1
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

                # -- Step 1: Foreground mask (moving objects) --
                fg_mask = self.bg_subtractor.apply(frame)
                fg_mask = cv2.medianBlur(fg_mask, 5)
                # Morphological cleanup
                kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
                fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, kernel)
                fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)

                # -- Step 2: Find moving contours --
                contours, _ = cv2.findContours(
                    fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
                )

                # -- Step 3: People detection (every 15 frames for performance) --
                people_boxes = []
                if self.frame_count % 15 == 0:
                    (rects, _) = self.hog.detectMultiScale(
                        frame, winStride=(8, 8), padding=(4, 4), scale=1.05
                    )
                    people_boxes = rects

                # -- Step 4: Classify moving blobs --
                current_blobs: List[TrackedBlob] = []
                for cnt in contours:
                    area = cv2.contourArea(cnt)
                    if area < self.MIN_BLOB_AREA or area > self.MAX_BLOB_AREA:
                        continue

                    x, y, w, h = cv2.boundingRect(cnt)
                    cx, cy = x + w // 2, y + h // 2

                    # Skip near edges (likely artifact)
                    if (x < 5 or y < 5 or
                        x + w > self.frame_w - 5 or y + h > self.frame_h - 5):
                        continue

                    blob = TrackedBlob(
                        id=self.next_blob_id,
                        positions=[(float(cx), float(cy))],
                        bboxes=[(x, y, w, h)],
                        timestamps=[self.frame_count / self.fps],
                        birth_frame=self.frame_count,
                        last_seen=self.frame_count,
                        avg_area=float(area),
                    )
                    self.next_blob_id += 1
                    current_blobs.append(blob)

                # -- Step 5: Match blobs to tracked ones (nearest-neighbour) --
                self._match_blobs(current_blobs)
                self._prune_stale_blobs()

                # -- Step 6: Compute optical flow for motion analysis --
                flow = None
                if self.prev_gray is not None:
                    flow = cv2.calcOpticalFlowFarneback(
                        self.prev_gray, gray, None,
                        0.5, 3, 15, 3, 5, 1.2, 0
                    )
                self.prev_gray = gray

                # -- Step 7: Update blob motion features --
                for blob_id, blob in self.tracked_blobs.items():
                    if len(blob.positions) >= 2:
                        dx = blob.positions[-1][0] - blob.positions[-2][0]
                        dy = blob.positions[-1][1] - blob.positions[-2][1]
                        speed = np.sqrt(dx**2 + dy**2)
                        blob.speeds.append(speed)

                    # Apply optical flow info if available
                    if flow is not None and len(blob.positions) > 0:
                        bx, by = int(blob.positions[-1][0]), int(blob.positions[-1][1])
                        if (0 <= bx < flow.shape[1] and 0 <= by < flow.shape[0]):
                            fx, fy = flow[by, bx]
                            blob.positions[-1] = (
                                blob.positions[-1][0] + fx,
                                blob.positions[-1][1] + fy
                            )

                # -- Step 8: Classify events --
                self._detect_events(people_boxes)

                # -- Visualize --
                if self.visualize and self.frame_count % 3 == 0:
                    vis = self._draw_overlay(frame)
                    cv2.imshow("Apex CV Tagging", vis)
                    key = cv2.waitKey(1) & 0xFF
                    if key == ord('q'):
                        break
                    if key == ord('p'):  # pause
                        cv2.waitKey(0)

                # Progress
                if self.frame_count % 100 == 0:
                    pct = self.frame_count / self.total_frames * 100
                    print(f"  [{self.frame_count}/{self.total_frames}] "
                          f"{pct:.0f}% — {len(self.events)} events found",
                          flush=True)

        finally:
            self.cap.release()
            if self.visualize:
                cv2.destroyAllWindows()

        print(f"Done. Found {len(self.events)} events.")
        return self.events

    # ── Internals ──────────────────────────────

    def _match_blobs(self, current_blobs: List[TrackedBlob]) -> None:
        """Match current-frame blobs to existing tracked blobs by proximity."""
        if not current_blobs:
            return

        if not self.tracked_blobs:
            for b in current_blobs:
                self.tracked_blobs[b.id] = b
            return

        for cb in current_blobs:
            best_id = None
            best_dist = float('inf')
            for tb_id, tb in self.tracked_blobs.items():
                if len(tb.positions) == 0:
                    continue
                last_pos = tb.positions[-1]
                dist = np.hypot(cb.positions[0][0] - last_pos[0],
                                cb.positions[0][1] - last_pos[1])
                if dist < best_dist:
                    best_dist = dist
                    best_id = tb_id

            # Match if close enough
            if best_id is not None and best_dist < 60:
                tb = self.tracked_blobs[best_id]
                tb.positions.append(cb.positions[0])
                tb.bboxes.append(cb.bboxes[0])
                tb.timestamps.append(cb.timestamps[0])
                tb.last_seen = self.frame_count
                tb.avg_area = (tb.avg_area + cb.avg_area) / 2
            else:
                self.tracked_blobs[cb.id] = cb

    def _prune_stale_blobs(self) -> None:
        """Remove blobs not seen for BLOB_TTL frames."""
        stale = [
            bid for bid, b in self.tracked_blobs.items()
            if self.frame_count - b.last_seen > self.BLOB_TTL
        ]
        for bid in stale:
            del self.tracked_blobs[bid]

    def _detect_events(self, people_boxes: List[Tuple]) -> None:
        """Run event classification on tracked blobs."""
        # ── SHOT detection ──
        for blob_id, blob in self.tracked_blobs.items():
            if len(blob.speeds) < 3:
                continue

            recent_speeds = blob.speeds[-5:]
            avg_recent_speed = np.mean(recent_speeds)

            # Shot: a sudden burst of high speed
            if (avg_recent_speed > self.SPEED_SHOT_THRESHOLD
                    and blob.avg_area < 500
                    and blob.direction != "stationary"):

                conf = min(1.0, avg_recent_speed / (self.SPEED_SHOT_THRESHOLD * 2.5))
                if conf >= self.CONFIDENCE_FLOOR:
                    t = blob.timestamps[-1]
                    loc = (int(blob.positions[-1][0]), int(blob.positions[-1][1]))
                    event = TaggedEvent(
                        event_type="shot",
                        start_frame=max(0, self.frame_count - len(recent_speeds)),
                        end_frame=self.frame_count,
                        start_time=t - (len(recent_speeds) / self.fps),
                        end_time=t,
                        confidence=round(conf, 2),
                        location=loc,
                        description=(
                            f"Shot detected at ({loc[0]}, {loc[1]}) — "
                            f"speed={avg_recent_speed:.1f} px/frame, "
                            f"area={blob.avg_area:.0f} px²"
                        ),
                    )
                    if not self._is_duplicate(event):
                        self.events.append(event)

        # ── PASS detection ──
        # Pass: a moderate-speed blob moving between two player groups
        blob_list = list(self.tracked_blobs.values())
        for i in range(len(blob_list)):
            for j in range(i + 1, len(blob_list)):
                b1, b2 = blob_list[i], blob_list[j]
                if len(b1.positions) < 2 or len(b2.positions) < 2:
                    continue

                dist = np.hypot(
                    b1.positions[-1][0] - b2.positions[-1][0],
                    b1.positions[-1][1] - b2.positions[-1][1],
                )

                # Two blobs close together with moderate speed patterns — possible pass
                if 20 < dist < 150:
                    s1, s2 = b1.avg_speed, b2.avg_speed
                    if (self.SPEED_PASS_THRESHOLD < s1 < self.SPEED_SHOT_THRESHOLD
                            and self.SPEED_PASS_THRESHOLD < s2 < self.SPEED_SHOT_THRESHOLD
                            and b1.avg_area < 600 and b2.avg_area < 600):

                        conf = min(0.8, 0.4 + (150 - dist) / 300)
                        if conf >= self.CONFIDENCE_FLOOR:
                            mid_x = (b1.positions[-1][0] + b2.positions[-1][0]) / 2
                            mid_y = (b1.positions[-1][1] + b2.positions[-1][1]) / 2
                            t = max(b1.timestamps[-1], b2.timestamps[-1])
                            event = TaggedEvent(
                                event_type="pass",
                                start_frame=max(b1.birth_frame, b2.birth_frame),
                                end_frame=self.frame_count,
                                start_time=t - (3 / self.fps),
                                end_time=t,
                                confidence=round(conf, 2),
                                location=(int(mid_x), int(mid_y)),
                                description=(
                                    f"Pass detected near ({int(mid_x)}, {int(mid_y)}) — "
                                    f"blobs dist={dist:.0f}px"
                                ),
                            )
                            if not self._is_duplicate(event):
                                self.events.append(event)

        # ── DEFENSE detection ──
        # Defense: player-sized blobs converging quickly
        for i in range(len(blob_list)):
            for j in range(i + 1, len(blob_list)):
                b1, b2 = blob_list[i], blob_list[j]
                if len(b1.positions) < 3 or len(b2.positions) < 3:
                    continue

                # Current distance
                cur_dist = np.hypot(
                    b1.positions[-1][0] - b2.positions[-1][0],
                    b1.positions[-1][1] - b2.positions[-1][1],
                )
                # Distance a few frames ago
                prev_i = min(3, len(b1.positions) - 1)
                prev_j = min(3, len(b2.positions) - 1)
                prev_dist = np.hypot(
                    b1.positions[-prev_i - 1][0] - b2.positions[-prev_j - 1][0],
                    b1.positions[-prev_i - 1][1] - b2.positions[-prev_j - 1][1],
                )

                # Two player-like blobs converging rapidly = defensive action
                if (cur_dist < self.PROXIMITY_DEFENSE
                        and prev_dist > cur_dist * 1.3
                        and b1.avg_area > 300 and b2.avg_area > 300):

                    conf = min(0.9, 0.3 + (prev_dist - cur_dist) / prev_dist)
                    if conf >= self.CONFIDENCE_FLOOR:
                        mid_x = int((b1.positions[-1][0] + b2.positions[-1][0]) / 2)
                        mid_y = int((b1.positions[-1][1] + b2.positions[-1][1]) / 2)
                        t = max(b1.timestamps[-1], b2.timestamps[-1])
                        event = TaggedEvent(
                            event_type="defense",
                            start_frame=max(b1.birth_frame, b2.birth_frame),
                            end_frame=self.frame_count,
                            start_time=t - (3 / self.fps),
                            end_time=t,
                            confidence=round(conf, 2),
                            location=(mid_x, mid_y),
                            description=(
                                f"Defensive action at ({mid_x}, {mid_y}) — "
                                f"convergence {prev_dist:.0f}→{cur_dist:.0f}px"
                            ),
                        )
                        if not self._is_duplicate(event):
                            self.events.append(event)

    def _is_duplicate(self, event: TaggedEvent) -> bool:
        """Check if a similar event was emitted recently (dedup)."""
        for prev in self.recent_events:
            if (prev.event_type == event.event_type
                    and abs(prev.start_time - event.start_time) < 1.0
                    and np.hypot(prev.location[0] - event.location[0],
                                 prev.location[1] - event.location[1]) < 100):
                return True
        self.recent_events.append(event)
        return False

    def _draw_overlay(self, frame: np.ndarray) -> np.ndarray:
        """Draw detection overlay on frame for visualization."""
        vis = frame.copy()

        # Draw tracked blobs
        for blob_id, blob in self.tracked_blobs.items():
            if not blob.positions:
                continue
            cx, cy = int(blob.positions[-1][0]), int(blob.positions[-1][1])

            # Color by speed
            speed = blob.avg_speed
            if speed > self.SPEED_SHOT_THRESHOLD:
                color = (0, 0, 255)       # red = shot-speed
            elif speed > self.SPEED_PASS_THRESHOLD:
                color = (0, 255, 255)     # yellow = pass-speed
            else:
                color = (0, 255, 0)       # green = slow

            cv2.circle(vis, (cx, cy), 6, color, -1)
            cv2.putText(vis, str(blob_id), (cx + 8, cy),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)

            # Draw trail
            for k in range(1, len(blob.positions)):
                alpha = k / len(blob.positions)
                trail_color = (int(0 * alpha), int(255 * alpha), int(255 * (1 - alpha)))
                pt1 = (int(blob.positions[k - 1][0]), int(blob.positions[k - 1][1]))
                pt2 = (int(blob.positions[k][0]), int(blob.positions[k][1]))
                cv2.line(vis, pt1, pt2, trail_color, 1)

        # Draw recent events
        for event in self.events[-20:]:
            color_map = {
                "shot": (0, 0, 255),
                "pass": (0, 255, 255),
                "defense": (255, 0, 0),
            }
            color = color_map.get(event.event_type, (255, 255, 255))
            cv2.circle(vis, event.location, 20, color, 2)
            cv2.putText(vis, f"{event.event_type.upper()} {event.confidence:.0%}",
                        (event.location[0] + 25, event.location[1]),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

        # HUD
        cv2.putText(vis, f"Frame: {self.frame_count}/{self.total_frames}",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.putText(vis, f"Events: {len(self.events)}",
                    (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

        return vis


# ──────────────────────────────────────────────
# CLI entry
# ──────────────────────────────────────────────

def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Apex Sports Intelligence — Video Event Tagging Prototype",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  python video_tagging_prototype.py -i match.mp4 -o events.json\n"
            "  python video_tagging_prototype.py -i match.mp4 -o events.json --visualize\n"
        ),
    )
    parser.add_argument("-i", "--input", required=True,
                        help="Path to input video file")
    parser.add_argument("-o", "--output", default="events.json",
                        help="Path to output JSON file (default: events.json)")
    parser.add_argument("--visualize", action="store_true",
                        help="Show live visualization window")
    parser.add_argument("--fps", type=float, default=None,
                        help="Override FPS (for metadata only)")
    return parser.parse_args()


def main():
    args = parse_args()

    if not os.path.isfile(args.input):
        print(f"Error: input file not found: {args.input}", file=sys.stderr)
        sys.exit(1)

    engine = VideoTaggingEngine(args.input, visualize=args.visualize)

    if args.fps:
        engine.fps = args.fps

    start = time.time()
    events = engine.run()
    elapsed = time.time() - start

    # Build output payload
    output = {
        "pipeline": "apex-sports-intelligence-v1",
        "source_video": os.path.basename(args.input),
        "video_meta": {
            "fps": engine.fps,
            "total_frames": engine.total_frames,
            "width": engine.frame_w,
            "height": engine.frame_h,
        },
        "processing_stats": {
            "elapsed_seconds": round(elapsed, 2),
            "frames_per_second": round(engine.total_frames / elapsed, 1) if elapsed > 0 else 0,
        },
        "events": [asdict(ev) for ev in events],
        "event_counts": {
            "shot": sum(1 for e in events if e.event_type == "shot"),
            "pass": sum(1 for e in events if e.event_type == "pass"),
            "defense": sum(1 for e in events if e.event_type == "defense"),
            "total": len(events),
        },
    }

    with open(args.output, "w") as f:
        json.dump(output, f, indent=2, cls=NumpyEncoder)

    print(f"\nResults saved to {args.output}")
    print(f"  Total events: {output['event_counts']['total']}")
    print(f"    Shots:   {output['event_counts']['shot']}")
    print(f"    Passes:  {output['event_counts']['pass']}")
    print(f"    Defense: {output['event_counts']['defense']}")
    print(f"  Processing time: {elapsed:.1f}s "
          f"({output['processing_stats']['frames_per_second']} fps)")


if __name__ == "__main__":
    main()
