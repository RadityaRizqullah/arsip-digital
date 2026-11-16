"""
Document Scan Processor
=======================
Detects document edges in a camera photo, crops, deskews, and enhances
the image so it looks like a clean scan.

Strategy
--------
1. Convert to greyscale → Gaussian blur → Canny edge detection
2. Find contours → pick the largest ~quadrilateral contour
3. Apply a perspective transform (four-point warp) to produce a top-down crop
4. Enhance the result: adaptive threshold → sharpening filter
5. If no clear rectangle is found, fall back to an auto-levelled version of the
   original (no crop, no warp) so the caller always gets *something*.

Dependencies
------------
    pip install opencv-python-headless numpy Pillow

Usage (standalone)
------------------
    from scan_processor import process_scan
    with open("photo.jpg", "rb") as f:
        result_bytes = process_scan(f.read())  # returns PNG bytes
"""

from __future__ import annotations

import io
import logging
import math
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def normalize_image(image_bytes: bytes) -> tuple["np.ndarray", bytes]:
    """
    Decodes image bytes, fixes EXIF orientation, and returns:
    (bgr_numpy_array, normalized_jpeg_bytes)
    """
    import cv2
    from PIL import Image, ImageOps

    # ponytail: decode via PIL for EXIF transpose, convert to BGR for OpenCV.
    # Upgrade path: pass EXIF metadata directly through libjpeg-turbo if high throughput required.
    with Image.open(io.BytesIO(image_bytes)) as pil_img:
        pil_img = ImageOps.exif_transpose(pil_img)
        if pil_img.mode != "RGB":
            pil_img = pil_img.convert("RGB")
        rgb_arr = np.array(pil_img)
        bgr_arr = cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2BGR)

        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=90)
        normalized_bytes = buf.getvalue()

    return bgr_arr, normalized_bytes


def detect_document_corners(img: "np.ndarray") -> tuple[list[list[float]], bool]:
    """
    Detect document corners in image.
    Returns:
        (corners, is_detected)
        corners: list of 4 [x, y] points: [top-left, top-right, bottom-right, bottom-left].
        If no reliable document detected, returns full image corners:
        [[0, 0], [w, 0], [w, h], [0, h]], and is_detected = False.
    """
    contour = _detect_document_contour(img)
    if contour is not None:
        return [[float(p[0]), float(p[1])] for p in contour], True

    h, w = img.shape[:2]
    fallback = [
        [0.0, 0.0],
        [float(w), 0.0],
        [float(w), float(h)],
        [0.0, float(h)],
    ]
    return fallback, False


def warp_document_bytes(
    image_bytes: bytes,
    corners: Optional[list[list[float]]] = None,
) -> bytes:
    """
    Warps full-resolution image using corner points and returns clean color PNG bytes.
    If corners is None or invalid, auto-detects corners.
    """
    import cv2

    img, _ = normalize_image(image_bytes)
    h, w = img.shape[:2]

    if not corners or len(corners) != 4:
        detected_corners, _ = detect_document_corners(img)
        pts = np.array(detected_corners, dtype=np.float32)
    else:
        pts = np.array(corners, dtype=np.float32)
        pts = _order_points(pts)

    warped = _four_point_transform(img, pts)

    success, encoded = cv2.imencode(".png", warped)
    if not success:
        raise RuntimeError("Failed to encode processed image to PNG")
    return encoded.tobytes()


def process_scan(image_bytes: bytes, enhance: bool = False) -> bytes:
    """
    Detect, crop, deskew and optionally enhance a document in *image_bytes*.

    Parameters
    ----------
    image_bytes : bytes
        Raw bytes of the input image (JPEG, PNG, …).
    enhance : bool
        Whether to apply sharpening / adaptive-threshold enhancement after
        perspective correction (default: False for clean color preservation).

    Returns
    -------
    bytes
        PNG-encoded bytes of the processed image.
    """
    try:
        import cv2  # noqa: PLC0415
    except ImportError:
        raise RuntimeError(
            "opencv-python-headless is not installed. "
            "Run:  pip install opencv-python-headless numpy Pillow"
        )

    img, _ = normalize_image(image_bytes)

    # Detect document contour
    corners, _ = detect_document_corners(img)
    warped = _four_point_transform(img, np.array(corners, dtype=np.float32))

    if enhance:
        warped = _enhance(warped)

    # Encode to PNG
    success, encoded = cv2.imencode(".png", warped)
    if not success:
        raise RuntimeError("Failed to encode processed image to PNG")

    return encoded.tobytes()


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _detect_document_contour(img: "np.ndarray") -> Optional["np.ndarray"]:
    """
    Return the four corner points (shape (4, 2)) of the document if found,
    or None if no reliable quadrilateral was detected.
    """
    import cv2

    h, w = img.shape[:2]
    img_area = h * w

    # Work on a small copy for speed
    scale = min(1.0, 800 / max(h, w))
    small = cv2.resize(img, (int(w * scale), int(h * scale)))

    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)

    # Try two Canny thresholds to handle different lighting conditions
    for lo, hi in [(50, 150), (30, 100)]:
        edged = cv2.Canny(blurred, lo, hi)
        edged = cv2.dilate(edged, np.ones((3, 3), np.uint8), iterations=1)
        contours, _ = cv2.findContours(edged, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            continue

        # Sort by area descending; look for a quadrilateral that covers at
        # least 15 % of the image area
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        for cnt in contours[:10]:
            peri = cv2.arcLength(cnt, True)
            approx = cv2.approxPolyDP(cnt, 0.02 * peri, True)
            if len(approx) == 4:
                cnt_area = cv2.contourArea(approx) / (scale ** 2)
                if cnt_area > img_area * 0.15:
                    # Scale corners back to original size
                    pts = approx.reshape(4, 2).astype(np.float32) / scale
                    return _order_points(pts)

    return None


def _order_points(pts: "np.ndarray") -> "np.ndarray":
    """
    Order four points as: top-left, top-right, bottom-right, bottom-left.
    """
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]   # top-left  (smallest x+y)
    rect[2] = pts[np.argmax(s)]   # bot-right (largest  x+y)
    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]  # top-right (smallest y-x)
    rect[3] = pts[np.argmax(diff)]  # bot-left  (largest  y-x)
    return rect


def _four_point_transform(img: "np.ndarray", pts: "np.ndarray") -> "np.ndarray":
    """Apply a perspective warp using the four ordered corner points."""
    import cv2

    tl, tr, br, bl = pts

    # Compute output width
    width_top = math.hypot(tr[0] - tl[0], tr[1] - tl[1])
    width_bot = math.hypot(br[0] - bl[0], br[1] - bl[1])
    max_width = max(int(width_top), int(width_bot))

    # Compute output height
    height_left = math.hypot(bl[0] - tl[0], bl[1] - tl[1])
    height_right = math.hypot(br[0] - tr[0], br[1] - tr[1])
    max_height = max(int(height_left), int(height_right))

    if max_width < 50 or max_height < 50:
        logger.warning("Computed warp dimensions too small; skipping warp")
        return img

    dst = np.array(
        [[0, 0], [max_width - 1, 0], [max_width - 1, max_height - 1], [0, max_height - 1]],
        dtype=np.float32,
    )
    M = cv2.getPerspectiveTransform(pts, dst)
    warped = cv2.warpPerspective(img, M, (max_width, max_height))
    return warped


def _enhance(img: "np.ndarray") -> "np.ndarray":
    """
    Enhance a warped document image:
    - Convert to greyscale → adaptive threshold (binarisation)
    - Apply unsharp mask for sharpness

    Returns a 3-channel (BGR) image for consistency.
    """
    import cv2

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Binarise: adaptive Gaussian threshold gives clean black-on-white text
    binary = cv2.adaptiveThreshold(
        gray, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        blockSize=15,
        C=9,
    )

    # Convert back to 3-channel so it can be stored as a regular image
    enhanced = cv2.cvtColor(binary, cv2.COLOR_GRAY2BGR)

    # Light sharpening (unsharp mask)
    blurred = cv2.GaussianBlur(enhanced, (0, 0), 3)
    sharpened = cv2.addWeighted(enhanced, 1.5, blurred, -0.5, 0)

    return sharpened
