"""
PDF text extractor using PyMuPDF (fitz).

Strategy:
  1. Extract text from each page with PyMuPDF get_text().
  2. If a page yields fewer than MIN_CHARS characters, it is likely a
     scanned/image page — flag it so the caller can hand it off to OCR.
"""

import io
from typing import Optional
import fitz  # PyMuPDF


MIN_CHARS_PER_PAGE = 30


def extract_pdf(file_bytes: bytes) -> dict:
    """
    Extract text from a PDF byte blob.

    Returns:
        {
            "text": str,           # concatenated text from all pages
            "page_count": int,
            "needs_ocr": bool,     # True if most pages had little/no text
            "ocr_page_indices": list[int],  # 0-based page indices needing OCR
        }
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    page_count = len(doc)
    pages_text: list[str] = []
    ocr_page_indices: list[int] = []

    for i, page in enumerate(doc):
        text = page.get_text("text").strip()
        pages_text.append(text)
        if len(text) < MIN_CHARS_PER_PAGE:
            ocr_page_indices.append(i)

    doc.close()

    full_text = "\n\n".join(t for t in pages_text if t)
    needs_ocr = len(ocr_page_indices) > page_count / 2

    return {
        "text": full_text,
        "page_count": page_count,
        "needs_ocr": needs_ocr,
        "ocr_page_indices": ocr_page_indices,
    }


def render_pdf_page_as_image(file_bytes: bytes, page_index: int = 0, dpi: int = 200) -> bytes:
    """
    Render a single PDF page to PNG bytes at the given DPI.
    Used when a page needs OCR.
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    if page_index >= len(doc):
        doc.close()
        raise ValueError(f"Page index {page_index} out of range ({len(doc)} pages)")

    page = doc[page_index]
    mat = fitz.Matrix(dpi / 72, dpi / 72)
    pix = page.get_pixmap(matrix=mat)
    png_bytes = pix.tobytes("png")
    doc.close()
    return png_bytes


def render_pdf_thumbnail(file_bytes: bytes, max_width: int = 400, quality: int = 85) -> bytes:
    """
    Render page 0 of a PDF and return it as a JPEG thumbnail.

    Renders at 150 DPI for a good quality/size tradeoff, then downscales
    to *max_width* pixels wide (preserving aspect ratio) before JPEG encoding.
    """
    from PIL import Image  # Pillow — already in requirements.txt

    doc = fitz.open(stream=file_bytes, filetype="pdf")
    if len(doc) == 0:
        doc.close()
        raise ValueError("PDF has no pages")

    page = doc[0]
    mat = fitz.Matrix(150 / 72, 150 / 72)  # 150 DPI
    pix = page.get_pixmap(matrix=mat)
    doc.close()

    # Convert pixmap to PIL Image (pixmap.samples is raw RGB bytes)
    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

    # Downscale if wider than max_width, preserving aspect ratio
    if img.width > max_width:
        ratio = max_width / img.width
        img = img.resize((max_width, int(img.height * ratio)), Image.LANCZOS)

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True)
    return buf.getvalue()
