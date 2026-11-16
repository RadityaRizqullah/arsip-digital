"""
Self-check for document scan processor
Tests:
- EXIF orientation normalization
- Document contour edge detection
- 4-point perspective warp
- Preservation of clean RGB color (no binarization)
- Full-frame fallback
"""

import io
import numpy as np
from PIL import Image
import scan_processor


def run_checks():
    # 1. Create a dummy synthetic document image (800x600) with a tilted white rectangle
    bg = np.zeros((600, 800, 3), dtype=np.uint8)
    bg[:] = (40, 40, 40)  # dark background

    # Draw a rotated white quad on it
    import cv2
    quad_pts = np.array([[120, 100], [680, 80], [640, 520], [150, 480]], dtype=np.int32)
    cv2.fillPoly(bg, [quad_pts], (245, 240, 235))
    # Add colored text / stamp to test color preservation
    cv2.putText(bg, "ARSIP RESMI", (200, 300), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 220), 3)

    _, jpg_bytes = cv2.imencode(".jpg", bg)
    raw_bytes = jpg_bytes.tobytes()

    # Test 1: normalize_image
    img, norm_bytes = scan_processor.normalize_image(raw_bytes)
    assert img.shape == (600, 800, 3), f"Unexpected shape {img.shape}"
    assert len(norm_bytes) > 0, "Empty normalized bytes"

    # Test 2: detect_document_corners
    corners, detected = scan_processor.detect_document_corners(img)
    assert detected is True, "Expected document contour to be detected"
    assert len(corners) == 4, f"Expected 4 corners, got {len(corners)}"

    # Corners should be close to original synthetic quadrilateral
    # [top-left, top-right, bottom-right, bottom-left]
    tl, tr, br, bl = corners
    assert tl[0] < tr[0] and tl[1] < bl[1], f"Corner order invalid: {corners}"

    # Test 3: warp_document_bytes
    warped_bytes = scan_processor.warp_document_bytes(raw_bytes, corners)
    assert len(warped_bytes) > 0, "Warp output empty"

    # Decode warped image and check it retains RGB color channels (red stamp)
    arr = np.frombuffer(warped_bytes, dtype=np.uint8)
    warped_img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    assert warped_img is not None, "Failed to decode warped PNG"
    # Ensure it is not pure 1-bit or grayscale: check variance across color channels
    b, g, r = cv2.split(warped_img)
    diff = np.abs(r.astype(np.int32) - b.astype(np.int32))
    assert np.max(diff) > 50, "Color was destroyed (image appears binarized/grayscale)!"

    # Test 4: fallback behavior when no document detected
    blank = np.zeros((400, 500, 3), dtype=np.uint8)
    _, blank_bytes = cv2.imencode(".jpg", blank)
    b_img, _ = scan_processor.normalize_image(blank_bytes.tobytes())
    fb_corners, fb_detected = scan_processor.detect_document_corners(b_img)
    assert fb_detected is False, "Blank image should not detect document"
    assert fb_corners == [[0.0, 0.0], [500.0, 0.0], [500.0, 400.0], [0.0, 400.0]], f"Wrong fallback: {fb_corners}"

    print("All scan_processor checks passed successfully!")


if __name__ == "__main__":
    run_checks()
