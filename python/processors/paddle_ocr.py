"""
PaddleOCR processor for image-based documents.

Supports:
  - Direct image bytes (PNG, JPG)
  - PDF pages rendered as images (via pdf_extractor.render_pdf_page_as_image)

PaddleOCR is loaded lazily on first use to avoid startup overhead when not needed.
Set OCR_LANG in environment to change language (default: "id" Indonesian + "en").

Install before use:
    pip install paddlepaddle-gpu  # or paddlepaddle for CPU
    pip install paddleocr==3.7.0
"""

import io
import os
import logging

logger = logging.getLogger(__name__)

_ocr_instance = None


def _get_ocr():
    """Lazily initialise PaddleOCR (loads model on first call)."""
    global _ocr_instance
    if _ocr_instance is None:
        try:
            from paddleocr import PaddleOCR
            lang = os.environ.get("OCR_LANG", "id")
            logger.info(f"Initialising PaddleOCR lang={lang}")
            _ocr_instance = PaddleOCR(lang=lang)
            logger.info("PaddleOCR initialised successfully")
        except ImportError:
            raise RuntimeError(
                "PaddleOCR is not installed. "
                "Please activate your venv and run:\n"
                "  pip install paddlepaddle-gpu  # or paddlepaddle for CPU\n"
                "  pip install paddleocr==3.7.0"
            )
        except Exception as e:
            raise RuntimeError(f"Failed to initialise PaddleOCR: {e}") from e
    return _ocr_instance


def ocr_image_bytes(image_bytes: bytes) -> dict:
    """
    Run PaddleOCR on raw image bytes (PNG/JPG).

    Returns:
        {
            "text": str,           # concatenated recognised text
            "line_count": int,
            "avg_confidence": float,
        }
    """
    import numpy as np
    from PIL import Image

    ocr = _get_ocr()
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img_array = np.array(img)

    results = ocr.predict(img_array)

    lines: list[str] = []
    confidences: list[float] = []

    for res in (results or []):
        rec_texts = res.get("rec_texts") or []
        rec_scores = res.get("rec_scores") or []
        for text, score in zip(rec_texts, rec_scores):
            text = text.strip() if text else ""
            if text:
                lines.append(text)
                confidences.append(float(score))

    avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

    return {
        "text": "\n".join(lines),
        "line_count": len(lines),
        "avg_confidence": avg_conf,
    }
