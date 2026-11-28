#!/usr/bin/env python3
"""
Generate the full DICT_4X4_1000 dictionary as PNG files.
Run ONCE; the generated PNGs are committed (or deployed) to /public/aruco/.

Usage:
    pip install opencv-python numpy
    python scripts/generate-aruco-dict.py

Output: public/aruco/0.png ... public/aruco/1023.png  (white border, 6×6 modules
        + a 1-module quiet zone, total scaled to 240×240 px = 4cm @ 150 DPI)
"""
import os
import sys

try:
    import cv2
    import numpy as np
except ImportError:
    print("ERROR: pip install opencv-python numpy", file=sys.stderr)
    sys.exit(1)

OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'aruco')
SIZE_PX = 240          # output image side length
COUNT   = 1000         # DICT_4X4_1000 has exactly 1000 markers (despite the name)

os.makedirs(OUT_DIR, exist_ok=True)
aruco = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_1000)

for i in range(COUNT):
    img = cv2.aruco.generateImageMarker(aruco, i, SIZE_PX)
    # Add a 1-module quiet zone (white border) to keep readability when printed close to other markers
    border = SIZE_PX // 6
    bordered = cv2.copyMakeBorder(img, border, border, border, border, cv2.BORDER_CONSTANT, value=255)
    out = os.path.join(OUT_DIR, f'{i}.png')
    cv2.imwrite(out, bordered)
    if i % 100 == 0:
        print(f'{i}/{COUNT}…')

print(f'Done. {COUNT} markers written to {OUT_DIR}')
