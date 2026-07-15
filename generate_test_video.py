#!/usr/bin/env python3
"""
Generate a synthetic test video for the Apex CV tagging prototype.
Simulates a simplified sports scene with players moving, passing,
shooting, and defensive actions.

Usage:
  python generate_test_video.py --output test_match.mp4 [--duration 30]
"""

import argparse
import cv2
import numpy as np

# ──────────────────────────────────────────────
# Helper: draw a simple player (circle + triangle)
# ──────────────────────────────────────────────

def draw_player(frame, cx, cy, color, label="", radius=20):
    """Draw a simple player figure."""
    # Body circle
    cv2.circle(frame, (cx, cy), radius, color, -1)
    cv2.circle(frame, (cx, cy), radius, (255, 255, 255), 1)
    # Direction indicator (small triangle)
    pts = np.array([
        [cx, cy - radius - 8],
        [cx - 6, cy - radius + 2],
        [cx + 6, cy - radius + 2],
    ], dtype=np.int32)
    cv2.fillPoly(frame, [pts], (255, 255, 255))
    if label:
        cv2.putText(frame, label, (cx - 10, cy + 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)


def draw_ball(frame, cx, cy, radius=5):
    """Draw a ball."""
    cv2.circle(frame, (cx, cy), radius, (255, 255, 200), -1)
    cv2.circle(frame, (cx, cy), radius, (200, 200, 200), 1)


# ──────────────────────────────────────────────
# Scene templates
# ──────────────────────────────────────────────

class SyntheticScene:
    """A scene with players and a ball performing an action."""

    def __init__(self, w, h, fps):
        self.w = w
        self.h = h
        self.fps = fps
        self.frame_count = 0
        self.max_frames = int(fps * 2.5)  # default 2.5s per scene

    def set_max_frames(self, seconds):
        self.max_frames = int(self.fps * seconds)

class ScenePass(SyntheticScene):
    """Two players with a ball moving between them."""

    def render(self, frame):
        t = self.frame_count / self.max_frames
        h, cy = self.h // 2, self.h // 2
        w = self.w

        # Player A (starts left, moves slightly)
        ax = int(w * 0.25 + 0 * t)
        # Player B (starts right)
        bx = int(w * 0.75 + 0 * t)

        draw_player(frame, ax, cy, (0, 100, 200), "A")
        draw_player(frame, bx, cy, (200, 100, 0), "B")

        # Ball travels from A to B in the middle of the scene
        if t < 0.4:
            # Ball near A
            ball_x = int(ax + 25 + t * 10)
            ball_y = cy
        elif t < 0.7:
            # Ball in transit
            ball_progress = (t - 0.4) / 0.3
            ball_x = int(ax + 25 + ball_progress * (bx - ax - 50))
            ball_y = cy + int(np.sin(ball_progress * np.pi) * 30)  # arc
        else:
            # Ball near B
            ball_x = int(bx - 25)
            ball_y = cy

        draw_ball(frame, ball_x, ball_y)

        return self.frame_count >= self.max_frames


class SceneShot(SyntheticScene):
    """A player shooting a ball toward the goal."""

    def __init__(self, w, h, fps):
        super().__init__(w, h, fps)
        self.goal_x = w - 30
        self.goal_y = h // 2
        self.goal_w = 60
        self.goal_h = 180

    def render(self, frame):
        t = self.frame_count / self.max_frames

        # Draw goal on the right
        goal_top = self.goal_y - self.goal_h // 2
        goal_bot = self.goal_y + self.goal_h // 2
        cv2.rectangle(frame, (self.goal_x, goal_top),
                      (self.goal_x + 10, goal_bot), (255, 255, 255), 2)
        # Net lines
        for ny in range(goal_top, goal_bot, 15):
            cv2.line(frame, (self.goal_x, ny),
                     (self.goal_x + 10, ny), (100, 100, 100), 1)

        # Player (shooter)
        px, py = int(self.w * 0.5 - 20 * t), self.goal_y
        draw_player(frame, px, py, (0, 200, 50), "S")

        # Ball - fast trajectory toward goal
        if t < 0.3:
            # Wind-up
            bx = px + 20
            by = py - 5
        else:
            # Ball in flight — fast ballistic arc
            shot_t = (t - 0.3) / 0.7
            bx = int(px + 20 + shot_t * (self.goal_x - px - 20))
            by = int(py - 5 + np.sin(shot_t * np.pi * 0.8) * 40)

        draw_ball(frame, bx, by)

        # Speed indicator
        speed = int(abs(bx - px) * self.fps / (self.max_frames * 0.7))
        cv2.putText(frame, f"SHOT! Speed: {speed}px/s",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 255), 2)

        return self.frame_count >= self.max_frames


class SceneDefense(SyntheticScene):
    """Two players converging for a defensive tackle."""

    def render(self, frame):
        t = self.frame_count / self.max_frames
        cy = self.h // 2

        # Attacker (moves left to right)
        ax = int(self.w * 0.2 + t * self.w * 0.4)
        # Defender (moves right to left to intercept)
        bx = int(self.w * 0.8 - t * self.w * 0.35)

        draw_player(frame, ax, cy, (0, 100, 200), "A")
        draw_player(frame, bx, cy, (200, 50, 0), "D")

        # Distance shrinking
        dist = abs(ax - bx)
        if dist < 80:
            cv2.putText(frame, "DEFENSE!",
                        (self.w // 2 - 60, 40),
                        cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 255), 3)

        # Ball near attacker
        draw_ball(frame, ax + 20, cy)

        # Convergence indicator
        if dist < 150:
            cv2.line(frame, (ax, cy), (bx, cy), (0, 0, 255), 1)

        return self.frame_count >= self.max_frames


# ──────────────────────────────────────────────
# Video generator
# ──────────────────────────────────────────────

def generate_test_video(output_path: str, duration_seconds: int = 30,
                        width: int = 640, height: int = 360, fps: int = 24):
    """Generate a synthetic match video with tagged events."""

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

    # Build scene list
    scenes = []
    remaining = int(fps * duration_seconds)

    while remaining > 0:
        # Alternate scene types
        idx = len(scenes) % 3
        if idx == 0:
            sc = ScenePass(width, height, fps)
        elif idx == 1:
            sc = SceneShot(width, height, fps)
        else:
            sc = SceneDefense(width, height, fps)

        # Duration: 2-4 seconds each
        dur = min(np.random.randint(int(fps * 2), int(fps * 4)), remaining)
        sc.max_frames = dur
        scenes.append(sc)
        remaining -= dur

    total_frames = int(fps * duration_seconds)
    print(f"Generating {total_frames} frames across {len(scenes)} scenes "
          f"→ {output_path} ({width}x{height} @ {fps}fps)")

    frame_count = 0
    scene_idx = 0
    for scene in scenes:
        scene.frame_count = 0
        while scene.frame_count < scene.max_frames:
            # Blank field (green pitch)
            frame = np.zeros((height, width, 3), dtype=np.uint8)
            # Grass gradient
            for y in range(height):
                shade = int(40 + 20 * np.sin(y * np.pi / height))
                frame[y, :] = (0, shade + 40, shade)

            # Field lines
            cv2.rectangle(frame, (30, 30), (width - 30, height - 30),
                          (255, 255, 255), 1)
            cv2.line(frame, (width // 2, 30), (width // 2, height - 30),
                     (255, 255, 255), 1)
            cv2.circle(frame, (width // 2, height // 2), 40,
                       (255, 255, 255), 1)

            # Scene number
            cv2.putText(frame, f"Scene {scene_idx + 1}: {type(scene).__name__}",
                        (10, height - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)

            # Render scene
            done = scene.render(frame)
            out.write(frame)

            frame_count += 1
            scene.frame_count += 1

            if frame_count % 100 == 0:
                pct = frame_count / total_frames * 100
                print(f"  {pct:.0f}%", flush=True)

        scene_idx += 1

    out.release()
    print(f"Done. {output_path} ({frame_count} frames written).")
    print(f"Scenes: {len(scenes)} ({sum(s.max_frames for s in scenes)} frames)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Generate synthetic sports test video for CV tagging prototype"
    )
    parser.add_argument("-o", "--output", default="test_match.mp4",
                        help="Output video path (default: test_match.mp4)")
    parser.add_argument("-d", "--duration", type=int, default=30,
                        help="Duration in seconds (default: 30)")
    parser.add_argument("--width", type=int, default=640,
                        help="Video width (default: 640)")
    parser.add_argument("--height", type=int, default=360,
                        help="Video height (default: 360)")
    parser.add_argument("--fps", type=int, default=24,
                        help="Frames per second (default: 24)")
    args = parser.parse_args()

    generate_test_video(args.output, args.duration, args.width, args.height, args.fps)
