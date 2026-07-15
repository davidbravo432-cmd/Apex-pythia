---
name: opencv5-setup
description: Set up OpenCV 5 with Python for computer vision work in this environment. Covers venv creation, contrib package for HOG, and numpy JSON serialization.
---

# OpenCV 5 Setup for Sports CV Prototyping

## Environment

This sandbox has Python 3.12 but uses `pip` in an "externally-managed" mode.
Always use a virtual environment:

```bash
python3 -m venv /tmp/cv-env
source /tmp/cv-env/bin/activate
```

## Install OpenCV

**Important:** OpenCV 5 moved many features (including HOG) to the contrib package.
Install `opencv-contrib-python` (not `opencv-python`) for full functionality:

```bash
pip install opencv-contrib-python numpy
```

## Verify HOG is Available

```python
import cv2
hog = cv2.HOGDescriptor()
hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
```

## JSON Serialization with numpy

OpenCV 5 returns `np.float32` values which are not JSON-serializable by default.
Use this encoder:

```python
import json
import numpy as np

class NumpyEncoder(json.JSONEncoder):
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

# Usage:
json.dump(data, f, cls=NumpyEncoder)
```

## OpenCV 5 API Changes

- `cv2.HOGDescriptor()` → works via `opencv-contrib-python` only
- `cv2.createBackgroundSubtractorMOG2()` → still works in base package
- `cv2.calcOpticalFlowFarneback()` → still works in base package
- `cv2.detectMultiScale()` on HOG → same API as OpenCV 4