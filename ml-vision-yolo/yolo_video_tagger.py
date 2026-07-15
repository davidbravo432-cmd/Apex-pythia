#!/usr/bin/env python3
"""
Apex Sports Intelligence — YOLO Deep Learning Video Tagging
============================================================
Upgrades the classical CV prototype with YOLO object detection for
dramatically improved event classification.

Key improvements over classical CV:
  - Detects actual objects (players, ball) instead of motion blobs
  - Ball detection works independently of motion (enables pass detection!)
  - Player detection is accurate even when players are stationary
  - Much higher precision for shot/pass/defense classification

Approach:
  1. YOLOv8 object detection (Ultralytics) on each frame
  2. Centroid-based tracking across frames
  3. Ball trajectory analysis for shot/pass detection
  4. Player convergence detection for defense
  5. Event deduplication and JSON output

Usage:
  python yolo_video_tagger.py -i match.mp4 -o events.json
  python yolo_video_tagger.py --demo -o events.json

Dependencies:
  opencv-python, numpy, ultralytics (pip install ultralytics)
"""

import argparse
import json
import os
import sys
import time
from collections import deque, defaultdict
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

# Ultralytics is imported lazily (only when needed)


# ═══════════════════════════════════════════════════════════════
# Data Structures
# ═══════════════════════════════════════════════════════════════

@dataclass
class Detection:
    class_id: int
    class_name: str
    confidence: float
    bbox: Tuple[int, int, int, int]  # x1, y1, x2, y2
    center: Tuple[int, int]

@dataclass
class TrackedObject:
    track_id: int
    class_name: str
    positions: List[Tuple[int, int]] = field(default_factory=list)
    frame_numbers: List[int] = field(default_factory=list)
    last_seen: int = 0
    birth_frame: int = 0
    speed: float = 0.0

@dataclass
class TaggedEvent:
    event_type: str       # "shot" | "pass" | "defense"
    start_frame: int
    end_frame: int
    start_time: float
    end_time: float
    confidence: float
    location: Tuple[int, int] = (0, 0)
    description: str = ""
    involved_objects: List[str] = field(default_factory=list)


# ═══════════════════════════════════════════════════════════════
# YOLO Detector (Ultralytics)
# ═══════════════════════════════════════════════════════════════

class YOLODetector:
    """
    YOLOv8 object detector using Ultralytics.
    Downloads the model automatically on first use.
    """

    # COCO class IDs relevant to sports
    SPORTS_CLASSES = {0: "person", 32: "sports ball"}

    def __init__(self, model_size: str = "n", conf_threshold: float = 0.25):
        self.conf_threshold = conf_threshold
        self.model = None
        self.model_name = f"yolov8{model_size}"

    def _load_model(self):
        """Lazy-load the YOLO model."""
        if self.model is None:
            from ultralytics import YOLO
            print(f"  [YOLO] Loading {self.model_name}...", file=sys.stderr)
            self.model = YOLO(self.model_name)  # Downloads automatically
            print(f"  [YOLO] Model loaded.", file=sys.stderr)

    def detect(self, frame: np.ndarray) -> List[Detection]:
        """Run YOLO detection and return sports-relevant detections."""
        self._load_model()

        results = self.model(frame, verbose=False, conf=self.conf_threshold, iou=0.5)
        detections = []

        if not results or len(results) == 0:
            return detections

        boxes = results[0].boxes
        if boxes is None or len(boxes) == 0:
            return detections

        for i in range(len(boxes)):
            cls_id = int(boxes.cls[i].item())
            if cls_id not in self.SPORTS_CLASSES:
                continue

            conf = float(boxes.conf[i].item())
            x1, y1, x2, y2 = [int(v) for v in boxes.xyxy[i].tolist()]
            cx = (x1 + x2) // 2
            cy = (y1 + y2) // 2

            detections.append(Detection(
                class_id=cls_id,
                class_name=self.SPORTS_CLASSES[cls_id],
                confidence=conf,
                bbox=(x1, y1, x2, y2),
                center=(cx, cy),
            ))

        return detections


# ═══════════════════════════════════════════════════════════════
# Object Tracker
# ═══════════════════════════════════════════════════════════════

class ObjectTracker:
    """Centroid-based tracker matching detections across frames."""

    MAX_DISTANCE = 120
    MAX_MISSED = 15

    def __init__(self):
        self.tracks: Dict[int, TrackedObject] = {}
        self.next_id = 0
        self.frame_count = 0

    def update(self, detections: List[Detection]) -> Dict[int, TrackedObject]:
        self.frame_count += 1
        matched = set()

        for det in detections:
            best_id = None
            best_dist = float('inf')

            for tid, track in self.tracks.items():
                if not track.positions:
                    continue
                dist = np.hypot(det.center[0] - track.positions[-1][0],
                                det.center[1] - track.positions[-1][1])
                if dist < best_dist and dist < self.MAX_DISTANCE:
                    best_dist = dist
                    best_id = tid

            if best_id is not None:
                track = self.tracks[best_id]
                track.positions.append(det.center)
                track.frame_numbers.append(self.frame_count)
                track.last_seen = self.frame_count
                if len(track.positions) >= 2:
                    dx = track.positions[-1][0] - track.positions[-2][0]
                    dy = track.positions[-1][1] - track.positions[-2][1]
                    track.speed = np.hypot(dx, dy)
                matched.add(best_id)
            else:
                track = TrackedObject(
                    track_id=self.next_id,
                    class_name=det.class_name,
                    positions=[det.center],
                    frame_numbers=[self.frame_count],
                    last_seen=self.frame_count,
                    birth_frame=self.frame_count,
                )
                self.tracks[self.next_id] = track
                self.next_id += 1

        # Prune stale tracks
        for tid in list(self.tracks.keys()):
            if self.frame_count - self.tracks[tid].last_seen > self.MAX_MISSED:
                del self.tracks[tid]

        return self.tracks


# ═══════════════════════════════════════════════════════════════
# Event Classifier
# ═══════════════════════════════════════════════════════════════

class EventClassifier:
    """Classifies sports events from tracked objects (YOLO labels)."""

    def __init__(self, fps: float):
        self.fps = fps
        self.events: List[TaggedEvent] = []
        self.recent_events: deque = deque(maxlen=50)
        self.frame_count = 0
        self.ball_positions: List[Tuple[int, int, int]] = []

    def classify(self, tracks: Dict[int, TrackedObject], frame_count: int):
        self.frame_count = frame_count

        players = {tid: t for tid, t in tracks.items() if t.class_name == "person"}
        balls = {tid: t for tid, t in tracks.items() if t.class_name == "sports ball"}

        # Track ball trajectory
        for bid, ball in balls.items():
            if ball.positions:
                self.ball_positions.append((*ball.positions[-1], frame_count))
        if len(self.ball_positions) > 90:
            self.ball_positions = self.ball_positions[-90:]

        # ── SHOT: ball moving fast ──
        for bid, ball in balls.items():
            if len(ball.positions) < 4:
                continue
            speeds = [np.hypot(ball.positions[i][0]-ball.positions[i-1][0],
                               ball.positions[i][1]-ball.positions[i-1][1])
                      for i in range(max(1,len(ball.positions)-4), len(ball.positions))]
            if not speeds:
                continue
            avg_speed = np.mean(speeds)

            if avg_speed > 5.0:
                conf = min(1.0, avg_speed / 15.0)
                loc = ball.positions[-1]
                event = TaggedEvent(
                    event_type="shot",
                    start_frame=max(0, frame_count - 8),
                    end_frame=frame_count,
                    start_time=(frame_count - 8) / self.fps,
                    end_time=frame_count / self.fps,
                    confidence=round(conf, 2),
                    location=loc,
                    description=f"Shot — ball speed {avg_speed:.1f}px/frame",
                    involved_objects=[f"ball_{bid}"],
                )
                if not self._is_duplicate(event):
                    self.events.append(event)

        # ── PASS: ball between two players ──
        for bid, ball in balls.items():
            if len(ball.positions) < 8 or len(players) < 2:
                continue

            ball_pos = ball.positions[-1]
            # Find nearest player now
            near_now = sorted(
                [(np.hypot(ball_pos[0]-p.positions[-1][0],
                           ball_pos[1]-p.positions[-1][1]), pid, p)
                 for pid, p in players.items() if p.positions],
                key=lambda x: x[0]
            )

            # Find nearest player 8 frames ago
            i_prev = min(8, len(ball.positions)-1)
            old_ball = ball.positions[-i_prev-1]
            near_old = sorted(
                [(np.hypot(old_ball[0]-p.positions[min(-i_prev-1, -1)][0],
                           old_ball[1]-p.positions[min(-i_prev-1, -1)][1]), pid, p)
                 for pid, p in players.items() if len(p.positions) > i_prev],
                key=lambda x: x[0]
            )

            if near_now and near_old and near_now[0][1] != near_old[0][1]:
                if near_now[0][0] < 120 and near_old[0][0] < 120:
                    conf = round(0.5 + 0.3 * (1 - near_now[0][0] / 120), 2)
                    mid = ((near_now[0][2].positions[-1][0] + near_old[0][2].positions[-1][0])//2,
                           (near_now[0][2].positions[-1][1] + near_old[0][2].positions[-1][1])//2)
                    event = TaggedEvent(
                        event_type="pass",
                        start_frame=max(0, frame_count-15),
                        end_frame=frame_count,
                        start_time=(frame_count-15)/self.fps,
                        end_time=frame_count/self.fps,
                        confidence=conf,
                        location=mid,
                        description=f"Pass between players",
                        involved_objects=[f"ball_{bid}", f"player_{near_old[0][1]}", f"player_{near_now[0][1]}"],
                    )
                    if not self._is_duplicate(event):
                        self.events.append(event)

        # ── DEFENSE: two players converging ──
        p_list = list(players.values())
        for i in range(len(p_list)):
            for j in range(i+1, len(p_list)):
                p1, p2 = p_list[i], p_list[j]
                if len(p1.positions) < 5 or len(p2.positions) < 5:
                    continue
                cur = np.hypot(p1.positions[-1][0]-p2.positions[-1][0],
                               p1.positions[-1][1]-p2.positions[-1][1])
                pi = min(8, len(p1.positions)-1)
                pj = min(8, len(p2.positions)-1)
                prev = np.hypot(p1.positions[-pi-1][0]-p2.positions[-pj-1][0],
                                p1.positions[-pi-1][1]-p2.positions[-pj-1][1])
                if cur < 100 and prev > cur * 1.3 and prev > 50:
                    conf = round(min(0.95, 0.4 + (prev-cur)/prev), 2)
                    mid = ((p1.positions[-1][0]+p2.positions[-1][0])//2,
                           (p1.positions[-1][1]+p2.positions[-1][1])//2)
                    event = TaggedEvent(
                        event_type="defense",
                        start_frame=max(0, frame_count-15),
                        end_frame=frame_count,
                        start_time=(frame_count-15)/self.fps,
                        end_time=frame_count/self.fps,
                        confidence=conf,
                        location=mid,
                        description=f"Defense — convergence {prev:.0f}→{cur:.0f}px",
                        involved_objects=[f"player_{p1.track_id}", f"player_{p2.track_id}"],
                    )
                    if not self._is_duplicate(event):
                        self.events.append(event)

    def _is_duplicate(self, event: TaggedEvent) -> bool:
        for prev in self.recent_events:
            if (prev.event_type == event.event_type
                    and abs(prev.start_time - event.start_time) < 1.5
                    and np.hypot(prev.location[0]-event.location[0],
                                 prev.location[1]-event.location[1]) < 150):
                return True
        self.recent_events.append(event)
        return False


# ═══════════════════════════════════════════════════════════════
# Main Pipeline
# ═══════════════════════════════════════════════════════════════

class YOLOVideoTagger:
    def __init__(self, video_path: str, visualize: bool = False, skip: int = 0):
        self.video_path = video_path
        self.visualize = visualize
        self.skip = skip

        self.cap = cv2.VideoCapture(video_path)
        if not self.cap.isOpened():
            raise IOError(f"Cannot open: {video_path}")

        self.fps = self.cap.get(cv2.CAP_PROP_FPS) or 24
        self.total_frames = int(self.cap.get(cv2.CAP_PROP_FRAME_COUNT))
        self.frame_w = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        self.frame_h = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        print(f"  Video: {self.frame_w}x{self.frame_h} @ {self.fps:.1f}fps, {self.total_frames} frames", file=sys.stderr)
        self.detector = YOLODetector()
        self.tracker = ObjectTracker()
        self.classifier = EventClassifier(fps=self.fps)
        self.frame_count = 0

    def run(self) -> List[TaggedEvent]:
        print(f"  Processing...", file=sys.stderr)
        if self.visualize:
            cv2.namedWindow("YOLO Sports Tagging", cv2.WINDOW_NORMAL)
            cv2.resizeWindow("YOLO Sports Tagging", 1280, 720)

        try:
            while True:
                ret, frame = self.cap.read()
                if not ret:
                    break
                self.frame_count += 1
                if self.skip > 0 and self.frame_count % (self.skip + 1) != 0:
                    continue

                dets = self.detector.detect(frame)
                tracks = self.tracker.update(dets)
                self.classifier.classify(tracks, self.frame_count)

                if self.visualize and self.frame_count % 3 == 0:
                    vis = self._draw_overlay(frame, dets, tracks)
                    cv2.imshow("YOLO Sports Tagging", vis)
                    if cv2.waitKey(1) & 0xFF == ord('q'):
                        break

                if self.frame_count % max(1, self.total_frames // 10) == 0:
                    print(f"    {self.frame_count/self.total_frames*100:.0f}% — {len(self.classifier.events)} events", file=sys.stderr, flush=True)
        finally:
            self.cap.release()
            if self.visualize:
                cv2.destroyAllWindows()

        print(f"  Done. {len(self.classifier.events)} events.", file=sys.stderr)
        return self.classifier.events

    def _draw_overlay(self, frame, dets, tracks):
        vis = frame.copy()
        for d in dets:
            x1, y1, x2, y2 = d.bbox
            color = (0, 255, 0) if d.class_name == "person" else (0, 255, 255)
            cv2.rectangle(vis, (x1, y1), (x2, y2), color, 2)
            cv2.putText(vis, f"{d.class_name} {d.confidence:.0%}", (x1, y1-5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
        for tid, t in tracks.items():
            if len(t.positions) < 2:
                continue
            color = (0, 255, 0) if t.class_name == "person" else (0, 255, 255)
            for k in range(1, len(t.positions)):
                a = k / len(t.positions)
                cv2.line(vis, t.positions[k-1], t.positions[k], (0, int(255*a), int(255*(1-a))), 2)
        for ev in self.classifier.events[-15:]:
            cm = {"shot": (0,0,255), "pass": (0,255,255), "defense": (255,0,0)}
            c = cm.get(ev.event_type, (255,255,255))
            cv2.circle(vis, ev.location, 25, c, 3)
            cv2.putText(vis, f"{ev.event_type.upper()} {ev.confidence:.0%}",
                        (ev.location[0]+30, ev.location[1]), cv2.FONT_HERSHEY_SIMPLEX, 0.7, c, 2)
        cv2.putText(vis, f"Frame: {self.frame_count}/{self.total_frames}  Events: {len(self.classifier.events)}",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255,255,255), 2)
        return vis


# ═══════════════════════════════════════════════════════════════
# Test Video Generator
# ═══════════════════════════════════════════════════════════════

def generate_test_video(path: str = "test_match_yolo.mp4", duration: int = 15):
    fps = 24
    w, h = 640, 360
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    out = cv2.VideoWriter(path, fourcc, fps, (w, h))

    def draw_field(f):
        for y in range(h):
            s = int(40 + 20 * np.sin(y * np.pi / h))
            f[y, :] = (0, s + 40, s)
        cv2.rectangle(f, (30, 30), (w-30, h-30), (255,255,255), 1)
        cv2.line(f, (w//2, 30), (w//2, h-30), (255,255,255), 1)

    def draw_player(f, cx, cy, color, label=""):
        cv2.circle(f, (cx, cy), 22, color, -1)
        cv2.circle(f, (cx, cy), 22, (255,255,255), 1)
        cv2.circle(f, (cx, cy-28), 8, (255,220,180), -1)

    def draw_ball(f, cx, cy):
        cv2.circle(f, (cx, cy), 8, (255,200,50), -1)
        cv2.circle(f, (cx, cy), 8, (200,100,0), 2)
        cv2.circle(f, (cx-2, cy-2), 3, (255,255,255), -1)

    cy = h // 2
    # Scene 1: Pass
    for f in range(5 * fps):
        t = f / (5 * fps)
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        draw_field(frame)
        p1x, p2x = int(w*0.25), int(w*0.75)
        draw_player(frame, p1x, cy, (0,100,200))
        draw_player(frame, p2x, cy, (200,100,0))
        if t < 0.3:
            bx, by = p1x+25, cy
        elif t < 0.7:
            bt = (t-0.3)/0.4
            bx, by = int(p1x+25+bt*(p2x-p1x-50)), int(cy+np.sin(bt*np.pi)*40)
        else:
            bx, by = p2x-25, cy
        draw_ball(frame, bx, by)
        cv2.putText(frame, "PASS", (10, h-10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255,255,255), 1)
        out.write(frame)

    # Scene 2: Shot
    for f in range(5 * fps):
        t = f / (5 * fps)
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        draw_field(frame)
        gx = w-30
        cv2.rectangle(frame, (gx, cy-90), (gx+10, cy+90), (255,255,255), 2)
        for ny in range(cy-90, cy+90, 15):
            cv2.line(frame, (gx, ny), (gx+10, ny), (100,100,100), 1)
        px = int(w*0.4)
        draw_player(frame, px, cy, (0,200,50))
        if t < 0.2:
            bx, by = px+20, cy
        else:
            bt = (t-0.2)/0.8
            bx, by = int(px+20+bt*(gx-px-20)), int(cy+np.sin(bt*np.pi*0.8)*60)
        draw_ball(frame, bx, by)
        cv2.putText(frame, "SHOT", (10, h-10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,0,255), 1)
        out.write(frame)

    # Scene 3: Defense
    for f in range(5 * fps):
        t = f / (5 * fps)
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        draw_field(frame)
        ax = int(w*0.2 + t*w*0.35)
        bx = int(w*0.8 - t*w*0.35)
        draw_player(frame, ax, cy, (0,100,200))
        draw_player(frame, bx, cy, (200,50,0))
        if abs(ax-bx) < 100:
            cv2.putText(frame, "DEFENSE!", (w//2-60, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0,0,255), 3)
        draw_ball(frame, ax+20, cy)
        cv2.putText(frame, "DEFENSE", (10, h-10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255,0,0), 1)
        out.write(frame)

    out.release()
    print(f"  [GEN] Created {path} ({5*fps*3} frames)", file=sys.stderr)


# ═══════════════════════════════════════════════════════════════
# CLI
# ═══════════════════════════════════════════════════════════════

def main():
    p = argparse.ArgumentParser(description="Apex Sports Intelligence — YOLO Video Tagging")
    p.add_argument("-i", "--input", help="Input video")
    p.add_argument("-o", "--output", default="yolo_events.json", help="Output JSON")
    p.add_argument("--visualize", action="store_true", help="Show visualization")
    p.add_argument("--skip", type=int, default=0, help="Skip N frames between detections")
    p.add_argument("--demo", action="store_true", help="Run with generated test video")
    return p.parse_args()


if __name__ == "__main__":
    args = main()

    if args.demo:
        generate_test_video()
        video_path = "test_match_yolo.mp4"
    elif args.input:
        video_path = args.input
    else:
        print("Use --demo or -i <video>", file=sys.stderr); sys.exit(1)

    tagger = YOLOVideoTagger(video_path, visualize=args.visualize, skip=args.skip)
    events = tagger.run()

    output = {
        "pipeline": "apex-yolo-video-tagger-v1",
        "source_video": os.path.basename(video_path),
        "video_meta": {"fps": tagger.fps, "total_frames": tagger.total_frames, "width": tagger.frame_w, "height": tagger.frame_h},
        "events": [asdict(e) for e in events],
        "event_counts": {
            "shot": sum(1 for e in events if e.event_type == "shot"),
            "pass": sum(1 for e in events if e.event_type == "pass"),
            "defense": sum(1 for e in events if e.event_type == "defense"),
            "total": len(events),
        },
    }

    with open(args.output, "w") as f:
        json.dump(output, f, indent=2)

    print(f"\nResults: {args.output}")
    print(f"  Events: {output['event_counts']['total']} (shots={output['event_counts']['shot']}, passes={output['event_counts']['pass']}, defense={output['event_counts']['defense']})")