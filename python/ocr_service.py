"""
OCR Microservice for Arsip Digital
===================================
Lightweight HTTP server (no Flask/FastAPI) that processes document files
and returns extracted text.

Endpoints:
  POST /extract   multipart/form-data with field "file"
  GET  /health    returns {"status": "ok"}

Supported file types:
  PDF             → PyMuPDF text extraction → PaddleOCR for scanned pages
  DOCX            → python-docx
  XLSX            → openpyxl
  PNG / JPG       → PaddleOCR directly

Usage:
  python python/ocr_service.py [--port 8765]

Environment variables:
  OCR_SERVICE_PORT  default 8765
  OCR_LANG          PaddleOCR language, default "id" (Indonesian)
  OCR_MAX_PAGES     max PDF pages to OCR, default 10
"""

import argparse
import email.parser
import email.policy
import io
import json
import logging
import os
import sys
import traceback
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("ocr_service")

sys.path.insert(0, str(Path(__file__).parent))

from processors.pdf_extractor import extract_pdf, render_pdf_page_as_image
from processors.docx_extractor import extract_docx
from processors.xlsx_extractor import extract_xlsx
from processors.paddle_ocr import ocr_image_bytes

OCR_MAX_PAGES = int(os.environ.get("OCR_MAX_PAGES", "10"))


def process_file(filename: str, file_bytes: bytes) -> dict:
    """
    Route file to the appropriate extractor.
    Returns {"text", "ocr_engine", "page_count"?, "needs_ocr"?, "avg_confidence"?}
    """
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        result = extract_pdf(file_bytes)
        text = result["text"]
        ocr_engine = "pymupdf"
        ocr_pages_text: list[str] = []

        if result["needs_ocr"] or result["ocr_page_indices"]:
            try:
                pages_to_ocr = result["ocr_page_indices"][:OCR_MAX_PAGES]
                logger.info(
                    f"PDF '{filename}' needs OCR on {len(pages_to_ocr)} pages "
                    f"(total {result['page_count']})"
                )
                all_conf: list[float] = []
                for page_idx in pages_to_ocr:
                    img_bytes = render_pdf_page_as_image(file_bytes, page_index=page_idx, dpi=200)
                    ocr_result = ocr_image_bytes(img_bytes)
                    if ocr_result["text"]:
                        ocr_pages_text.append(ocr_result["text"])
                    if ocr_result["avg_confidence"] > 0:
                        all_conf.append(ocr_result["avg_confidence"])

                if ocr_pages_text:
                    text = (text + "\n\n" + "\n\n".join(ocr_pages_text)).strip()
                    ocr_engine = "pymupdf+paddleocr"
                    avg_conf = round(sum(all_conf) / len(all_conf), 4) if all_conf else 0.0
                    return {
                        "text": text,
                        "ocr_engine": ocr_engine,
                        "page_count": result["page_count"],
                        "avg_confidence": avg_conf,
                    }
            except RuntimeError as e:
                logger.warning(f"PaddleOCR unavailable, falling back to PyMuPDF text only: {e}")

        return {
            "text": text,
            "ocr_engine": ocr_engine,
            "page_count": result["page_count"],
        }

    elif ext in (".docx",):
        result = extract_docx(file_bytes)
        return {
            "text": result["text"],
            "ocr_engine": "python-docx",
            "paragraph_count": result["paragraph_count"],
        }

    elif ext in (".xlsx", ".xls"):
        result = extract_xlsx(file_bytes)
        return {
            "text": result["text"],
            "ocr_engine": "openpyxl",
            "sheet_count": result["sheet_count"],
        }

    elif ext in (".png", ".jpg", ".jpeg", ".webp", ".tiff", ".bmp"):
        result = ocr_image_bytes(file_bytes)
        return {
            "text": result["text"],
            "ocr_engine": "paddleocr",
            "line_count": result["line_count"],
            "avg_confidence": result["avg_confidence"],
        }

    else:
        raise ValueError(f"Unsupported file type: '{ext}'")


class OCRHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        logger.info(f"{self.address_string()} - {format % args}")

    def send_json(self, status: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self.send_json(200, {"status": "ok", "service": "arsip-ocr"})
        else:
            self.send_json(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/extract":
            self.send_json(404, {"error": "Not found"})
            return

        content_type = self.headers.get("Content-Type", "")
        content_length = int(self.headers.get("Content-Length", 0))

        if not content_type.startswith("multipart/form-data"):
            self.send_json(400, {"error": "Expected multipart/form-data"})
            return

        body = self.rfile.read(content_length)

        try:
            raw_message = (
                f"Content-Type: {content_type}\r\n\r\n".encode() + body
            )
            msg = email.parser.BytesParser(policy=email.policy.compat32).parsebytes(raw_message)
            parts = msg.get_payload()
            if not isinstance(parts, list):
                self.send_json(400, {"error": "Failed to parse multipart: no parts found"})
                return
            file_part = None
            for part in parts:
                disposition = part.get_param("name", header="content-disposition")
                if disposition == "file":
                    file_part = part
                    break
        except Exception as e:
            self.send_json(400, {"error": f"Failed to parse multipart: {e}"})
            return

        if file_part is None:
            self.send_json(400, {"error": "Field 'file' missing from form data"})
            return

        filename = file_part.get_filename() or "document"
        file_bytes = file_part.get_payload(decode=True)

        if not file_bytes:
            self.send_json(400, {"error": "Uploaded file is empty"})
            return

        logger.info(f"Processing '{filename}' ({len(file_bytes):,} bytes)")

        try:
            result = process_file(filename, file_bytes)
            result["filename"] = filename
            result["success"] = True
            self.send_json(200, result)
        except ValueError as e:
            self.send_json(400, {"success": False, "error": str(e)})
        except Exception:
            tb = traceback.format_exc()
            logger.error(f"Error processing '{filename}':\n{tb}")
            self.send_json(500, {"success": False, "error": "Internal OCR error", "detail": tb})


def main():
    parser = argparse.ArgumentParser(description="Arsip Digital OCR Microservice")
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("OCR_SERVICE_PORT", "8765")),
        help="Port to listen on (default: 8765)",
    )
    args = parser.parse_args()

    server = HTTPServer(("127.0.0.1", args.port), OCRHandler)
    logger.info(f"OCR service started on http://127.0.0.1:{args.port}")
    logger.info("Endpoints: GET /health  |  POST /extract (multipart/form-data, field='file')")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down OCR service")
        server.server_close()


if __name__ == "__main__":
    main()
