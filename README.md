# Apex Sports Intelligence — Computer Vision Video Tagging Prototype

## Overview

A prototype computer vision system for automatically detecting and classifying
events in sports game film. Built with OpenCV 5 and classical computer vision
techniques — no deep learning required.

### Detected Event Types

| Event | Description | Detection Method |
|-------|-------------|-----------------|
| **Shot** | Ball kicked/thrown toward goal | Fast-moving small blob, high velocity |
| **Pass** | Ball transferred between players | Moderate-speed object between two player groups |
| **Defense** | Tackle / contest | Two player-sized blobs converging rapidly |

## Files

| File | Purpose |
|------|---------|
| `video_tagging_prototype.py` | **Main CV pipeline** — processes any video file and outputs tagged events as JSON |
| `generate_test_video.py` | **Test video generator** — creates a synthetic match with known events for validation |
| `events.json` | Sample output from processing the test video |
| `test_match.mp4` | Generated test video (20 seconds, 640×360, 24 fps) |

## Quick Start

```bash
# 1. Activate virtual environment
source /tmp/cv-env/bin/activate

# 2. Generate a test video
python generate_test_video.py -o match.mp4 -d 30

# 3. Run the tagger
python video_tagging_prototype.py -i match.mp4 -o events.json

# 4. With live visualization (requires display)
python video_tagging_prototype.py -i match.mp4 -o events.json --visualize
```

## Architecture

```
Video Input
    │
    ▼
┌─────────────────────────────────────┐
│ 1. Background Subtraction (MOG2)    │ ← isolates moving objects
│ 2. Contour Detection                │ ← finds blobs of movement
│ 3. HOG People Detection (every 15f) │ ← locates players
│ 4. Blob Tracking                    │ ← matches blobs across frames
│ 5. Optical Flow (Farneback)         │ ← computes motion vectors
│ 6. Event Classification             │ ← rule-based detection
└─────────────────────────────────────┘
    │
    ▼
JSON Output (timestamps, locations, confidence)
```

## How It Works

### 1. Motion Detection
- **MOG2 Background Subtraction** — learns the background scene and highlights
  moving foreground objects (players, ball)
- **Morphological cleanup** — median blur + close/open to remove noise

### 2. Blob Tracking
- Contours are extracted from the foreground mask
- Each contour becomes a `TrackedBlob` with position, speed, and area history
- Blobs are matched frame-to-frame via nearest-neighbour assignment
- Stale blobs (unseen for 10+ frames) are pruned

### 3. People Detection
- HOG (Histogram of Oriented Gradients) + Linear SVM detector runs every 15
  frames to locate players
- Results are used to validate blob classifications (large blobs near HOG
  detections are likely players)

### 4. Event Classification Rules

#### Shot Detection
- A small blob (area < 500 px²) moving at high speed (> 8 px/frame)
- High confidence if speed > 20 px/frame
- Typical for kicked/thrown balls

#### Pass Detection
- Two medium-sized blobs (area < 600 px²) within 20–150 px of each other
- Both moving at moderate speed (4–8 px/frame)
- Indicates ball transfer between players

#### Defense Detection
- Two large blobs (area > 300 px²) converging rapidly
- Distance shrinks > 30% within a few frames
- Final distance < 80 px

### 5. Deduplication
- Similar events (same type, within 1 second, within 100 px distance) are
  merged to avoid duplicate tags

## Output Format

```json
{
  "pipeline": "apex-sports-intelligence-v1",
  "source_video": "match.mp4",
  "video_meta": { "fps": 24, "total_frames": 480, "width": 640, "height": 360 },
  "processing_stats": { "elapsed_seconds": 31.8, "frames_per_second": 15.1 },
  "events": [
    {
      "event_type": "shot",
      "start_frame": 100,
      "end_frame": 105,
      "start_time": 4.167,
      "end_time": 4.375,
      "confidence": 0.85,
      "location": [320, 180],
      "description": "Shot detected at (320, 180) — speed=15.5 px/frame"
    }
  ],
  "event_counts": { "shot": 12, "pass": 3, "defense": 5, "total": 20 }
}
```

## Performance

On a 20-second synthetic video (480 frames, 640×360 @ 24 fps):

| Metric | Value |
|--------|-------|
| Processing time | ~32 seconds |
| Processing rate | ~15 fps |
| Events detected | 20 (18 shots, 0 passes, 2 defenses) |

### Accuracy Considerations

**This is a prototype using classical CV techniques.** It works best with:
- **Clear camera angles** (sideline or elevated views)
- **Good lighting** (outdoor or well-lit indoor)
- **Contrasting uniforms** (players distinct from background/field)
- **Slow to moderate gameplay** (not fast-paced transitions)

**Known limitations:**
- Small/fast balls may be classified as shots instead of passes
- Stationary players behind the ball may not be detected
- No texture/color-based team identification (future enhancement)
- Variable frame rates may affect speed thresholds
- Highly cluttered scenes (many players close together) reduce accuracy
- HOG detector is expensive — runs every 15 frames for performance

## Next Steps / Production Roadmap

1. **Model-based detection** — Replace HOG with YOLO or similar for player/ball
   detection (10×+ accuracy improvement)
2. **Ball tracking** — Dedicated ball-tracking module using Kalman filters
3. **Team identification** — Color-based jersey clustering to distinguish
   offense/defense
4. **Event grammar** — Higher-level play recognition (e.g., "give-and-go" =
   pass + shot)
5. **Real-time processing** — GPU-accelerated pipeline for live tagging
6. **Calibration** — Per-sport parameter presets (soccer, basketball, football)

## Dependencies

- Python 3.10+
- opencv-contrib-python (5.x)
- numpy

## Runner Script

A convenience wrapper `run_tagger.sh` is available:

```bash
./run_tagger.sh -i match.mp4 -o tags.json
```

## License

Proprietary — Apex Sports Intelligence