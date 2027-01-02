"""
OCR Microservice for Arsip Digital
===================================
Lightweight HTTP server (no Flask/FastAPI) that processes document files
and returns extracted text.

Endpoints:
  POST /extract              multipart/form-data with field "file"
  GET  /health               returns {"status": "ok"}

  --- Camera Scan Session endpoints ---
  POST /scan/session         Create a scan session → returns {session_id, upload_url}
  GET  /scan/session/<id>    Poll session status   → returns {status, image_b64, corners, width, height}
  POST /scan/upload/<id>     Phone uploads image   → multipart/form-data field "file"
  POST /scan/crop/<id>       Crop & straighten     → returns {cropped_image_b64}
  POST /scan/process/<id>    Crop + OCR the image  → same shape as /extract

Supported file types:
  PDF             → PyMuPDF text extraction → PaddleOCR for scanned pages
  DOCX            → python-docx
  XLSX            → openpyxl
  PNG / JPG       → PaddleOCR directly

Usage:
  uv run --project python python/ocr_service.py [--port 8765]

Environment variables:
  OCR_SERVICE_PORT  default 8765
  OCR_LANG          PaddleOCR language, default "id" (Indonesian)
  OCR_MAX_PAGES     max PDF pages to OCR, default 10
"""

import argparse
import base64
import email.parser
import email.policy
import io
import json
import logging
import os
import secrets
import sys
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("ocr_service")

sys.path.insert(0, str(Path(__file__).parent))

from processors.pdf_extractor import extract_pdf, render_pdf_page_as_image, render_pdf_thumbnail
from processors.docx_extractor import extract_docx
from processors.xlsx_extractor import extract_xlsx
from processors.paddle_ocr import ocr_image_bytes
from processors.local_embedder import (
    embed_texts,
    list_models_status,
    start_model_install,
)

OCR_MAX_PAGES = int(os.environ.get("OCR_MAX_PAGES", "10"))


# ---------------------------------------------------------------------------
# Thumbnail helpers
# ---------------------------------------------------------------------------

def _generate_image_thumbnail(file_bytes: bytes, max_width: int = 400) -> bytes:
    """
    Resize an image (PNG/JPG/WEBP) to a JPEG thumbnail.
    Returns JPEG bytes.
    """
    from PIL import Image  # Pillow — already in pyproject.toml
    img = Image.open(io.BytesIO(file_bytes)).convert("RGB")
    if img.width > max_width:
        ratio = max_width / img.width
        img = img.resize((max_width, int(img.height * ratio)), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85, optimize=True)
    return buf.getvalue()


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


# ---------------------------------------------------------------------------
# Scan Session Store
# ---------------------------------------------------------------------------
# In-memory store: {session_id → {status, image_bytes, created_at, expire_at}}
# Status lifecycle: "waiting" → "captured" → (consumed by /scan/process)
# Sessions expire after SCAN_SESSION_TTL_SECONDS to prevent memory leaks.

SCAN_SESSION_TTL_SECONDS = 600  # 10 minutes

_scan_sessions: dict[str, dict] = {}
_scan_lock = threading.Lock()


def _create_scan_session() -> str:
    session_id = secrets.token_urlsafe(24)
    now = time.time()
    with _scan_lock:
        _scan_sessions[session_id] = {
            "status": "waiting",
            "image_bytes": None,
            "filename": None,
            "created_at": now,
            "expires_at": now + SCAN_SESSION_TTL_SECONDS,
        }
        _purge_expired_sessions()
    return session_id


def _get_scan_session(session_id: str) -> dict | None:
    with _scan_lock:
        sess = _scan_sessions.get(session_id)
        if sess and time.time() > sess["expires_at"]:
            del _scan_sessions[session_id]
            return None
        return sess


def _purge_expired_sessions():
    now = time.time()
    expired = [k for k, v in _scan_sessions.items() if now > v["expires_at"]]
    for k in expired:
        del _scan_sessions[k]


# ---------------------------------------------------------------------------
# Multipart parser helper (reused by /extract and /scan/upload)
# ---------------------------------------------------------------------------

def _parse_multipart_file(content_type: str, body: bytes) -> tuple[str, bytes] | None:
    """
    Parse the 'file' field from a multipart/form-data body.
    Returns (filename, file_bytes) or None if not found.
    """
    raw_message = f"Content-Type: {content_type}\r\n\r\n".encode() + body
    msg = email.parser.BytesParser(policy=email.policy.compat32).parsebytes(raw_message)
    parts = msg.get_payload()
    if not isinstance(parts, list):
        return None
    for part in parts:
        disposition = part.get_param("name", header="content-disposition")
        if disposition == "file":
            filename = part.get_filename() or "document"
            file_bytes = part.get_payload(decode=True)
            return (filename, file_bytes or b"")
    return None


# ---------------------------------------------------------------------------
# HTTP Request Handler
# ---------------------------------------------------------------------------

class OCRHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        logger.info(f"{self.address_string()} - {format % args}")

    def send_json(self, status: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_html(self, status: int, html: str):
        body = html.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # ------------------------------------------------------------------
    # OPTIONS (CORS preflight)
    # ------------------------------------------------------------------
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    # ------------------------------------------------------------------
    # GET
    # ------------------------------------------------------------------
    def do_GET(self):
        if self.path == "/health":
            self.send_json(200, {"status": "ok", "service": "arsip-ocr"})

        elif self.path == "/embeddings/models":
            self.send_json(200, {"success": True, "models": list_models_status()})

        elif self.path.startswith("/scan/session/"):
            # GET /scan/session/<id>  — poll status
            session_id = self.path[len("/scan/session/"):]
            sess = _get_scan_session(session_id)
            if sess is None:
                self.send_json(404, {"error": "Session not found or expired"})
                return
            payload: dict = {"status": sess["status"]}
            if sess["status"] == "captured" and sess["image_bytes"]:
                payload["image_b64"] = base64.b64encode(sess["image_bytes"]).decode()
                payload["filename"] = sess["filename"]
                payload["corners"] = sess.get("corners", [])
                payload["is_detected"] = sess.get("is_detected", False)
                payload["width"] = sess.get("width", 0)
                payload["height"] = sess.get("height", 0)
            self.send_json(200, payload)

        elif self.path.startswith("/scan/capture/"):
            # GET /scan/capture/<id>  —  minimal mobile browser upload page
            session_id = self.path[len("/scan/capture/"):]
            sess = _get_scan_session(session_id)
            if sess is None:
                self.send_html(404, "<h2>Sesi tidak ditemukan atau sudah kedaluwarsa.</h2>")
                return
            html = _build_capture_page(session_id)
            self.send_html(200, html)

        else:
            self.send_json(404, {"error": "Not found"})

    # ------------------------------------------------------------------
    # POST
    # ------------------------------------------------------------------
    def do_POST(self):
        content_type = self.headers.get("Content-Type", "")
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        # ── /embeddings/install ─────────────────────────────────────────
        if self.path == "/embeddings/install":
            try:
                data = json.loads(body) if body else {}
            except Exception:
                self.send_json(400, {"success": False, "error": "Invalid JSON body"})
                return
            model_id = str(data.get("model", "")).strip()
            if not model_id:
                self.send_json(400, {"success": False, "error": "Field 'model' is required"})
                return
            try:
                status = start_model_install(model_id)
                self.send_json(200, {"success": True, "model": status})
            except ValueError as e:
                self.send_json(400, {"success": False, "error": str(e)})
            except Exception as e:
                self.send_json(500, {"success": False, "error": str(e)})
            return

        # ── /embeddings/embed ───────────────────────────────────────────
        if self.path == "/embeddings/embed":
            try:
                data = json.loads(body) if body else {}
            except Exception:
                self.send_json(400, {"success": False, "error": "Invalid JSON body"})
                return
            model_id = str(data.get("model", "")).strip()
            raw_input = data.get("input")
            if not model_id:
                self.send_json(400, {"success": False, "error": "Field 'model' is required"})
                return
            if isinstance(raw_input, str):
                texts = [raw_input]
            elif isinstance(raw_input, list) and all(isinstance(item, str) for item in raw_input):
                texts = raw_input
            else:
                self.send_json(400, {"success": False, "error": "Field 'input' must be a string or string[]"})
                return
            try:
                result = embed_texts(model_id, texts)
                result["success"] = True
                self.send_json(200, result)
            except FileNotFoundError as e:
                self.send_json(409, {"success": False, "error": str(e)})
            except ValueError as e:
                self.send_json(400, {"success": False, "error": str(e)})
            except Exception:
                tb = traceback.format_exc()
                logger.error(f"Local embedding error for '{model_id}':\n{tb}")
                self.send_json(500, {"success": False, "error": "Internal local embedding error", "detail": tb})
            return

        # ── /extract ────────────────────────────────────────────────────
        if self.path == "/extract":
            if not content_type.startswith("multipart/form-data"):
                self.send_json(400, {"error": "Expected multipart/form-data"})
                return
            try:
                parsed = _parse_multipart_file(content_type, body)
            except Exception as e:
                self.send_json(400, {"error": f"Failed to parse multipart: {e}"})
                return
            if parsed is None:
                self.send_json(400, {"error": "Field 'file' missing from form data"})
                return
            filename, file_bytes = parsed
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
            return

        # ── /scan/session  (create) ──────────────────────────────────────
        if self.path == "/scan/session":
            session_id = _create_scan_session()
            logger.info(f"Scan session created: {session_id}")
            self.send_json(200, {"session_id": session_id, "success": True})
            return

        # ── /scan/upload/<id>  (phone → service) ─────────────────────────
        if self.path.startswith("/scan/upload/"):
            session_id = self.path[len("/scan/upload/"):]
            sess = _get_scan_session(session_id)
            if sess is None:
                self.send_json(404, {"error": "Session not found or expired"})
                return
            if sess["status"] != "waiting":
                self.send_json(409, {"error": "Image already uploaded for this session"})
                return

            if content_type.startswith("multipart/form-data"):
                try:
                    parsed = _parse_multipart_file(content_type, body)
                except Exception as e:
                    self.send_json(400, {"error": f"Failed to parse multipart: {e}"})
                    return
                if parsed is None:
                    self.send_json(400, {"error": "Field 'file' missing"})
                    return
                filename, file_bytes = parsed
            elif content_type.startswith("image/"):
                # Raw image body (some mobile browsers POST raw binary)
                file_bytes = body
                filename = "scan.jpg"
            else:
                self.send_json(400, {"error": "Expected multipart/form-data or image/*"})
                return

            if not file_bytes:
                self.send_json(400, {"error": "Empty file"})
                return

            # Normalize EXIF orientation and auto-detect corners
            try:
                from scan_processor import normalize_image, detect_document_corners
                bgr_img, normalized_bytes = normalize_image(file_bytes)
                corners, is_detected = detect_document_corners(bgr_img)
                h, w = bgr_img.shape[:2]
            except Exception as e:
                logger.warning(f"Scan detection fallback ({e}); using raw image")
                normalized_bytes = file_bytes
                corners = []
                is_detected = False
                h, w = 0, 0

            with _scan_lock:
                _scan_sessions[session_id]["image_bytes"] = normalized_bytes
                _scan_sessions[session_id]["filename"] = filename
                _scan_sessions[session_id]["status"] = "captured"
                _scan_sessions[session_id]["corners"] = corners
                _scan_sessions[session_id]["is_detected"] = is_detected
                _scan_sessions[session_id]["width"] = w
                _scan_sessions[session_id]["height"] = h

            logger.info(f"Scan session {session_id}: image received ({len(normalized_bytes):,} bytes, detected={is_detected})")
            # Return a friendly page for the phone browser
            self.send_html(200, _build_success_page())
            return

        # ── /scan/crop/<id>  (crop/warp only, returns clean image) ─────────
        if self.path.startswith("/scan/crop/"):
            session_id = self.path[len("/scan/crop/"):]
            sess = _get_scan_session(session_id)
            if sess is None:
                self.send_json(404, {"error": "Session not found or expired"})
                return
            if sess["status"] != "captured":
                self.send_json(409, {
                    "error": "Image not yet captured",
                    "status": sess["status"],
                })
                return

            raw_bytes: bytes = sess["image_bytes"]
            filename: str = sess["filename"] or "scan.jpg"

            corners = None
            if body:
                try:
                    data = json.loads(body)
                    corners = data.get("corners")
                except Exception:
                    pass

            try:
                from scan_processor import warp_document_bytes
                cropped_bytes = warp_document_bytes(raw_bytes, corners)
            except Exception as e:
                logger.warning(f"warp_document_bytes failed ({e}); using raw bytes")
                cropped_bytes = raw_bytes

            self.send_json(200, {
                "success": True,
                "session_id": session_id,
                "filename": filename,
                "cropped_image_b64": base64.b64encode(cropped_bytes).decode(),
            })
            return

        # ── /scan/process/<id>  (crop + OCR → same as /extract) ──────────
        if self.path.startswith("/scan/process/"):
            session_id = self.path[len("/scan/process/"):]
            sess = _get_scan_session(session_id)
            if sess is None:
                self.send_json(404, {"error": "Session not found or expired"})
                return
            if sess["status"] != "captured":
                self.send_json(409, {
                    "error": "Image not yet captured",
                    "status": sess["status"],
                })
                return

            raw_bytes: bytes = sess["image_bytes"]
            filename: str = sess["filename"] or "scan.jpg"

            # Parse optional body for settings
            enhance = False
            corners = None
            if body:
                try:
                    opts = json.loads(body)
                    enhance = bool(opts.get("enhance", False))
                    corners = opts.get("corners")
                except Exception:
                    pass

            # 1. Document crop / deskew
            try:
                from scan_processor import warp_document_bytes
                processed_bytes = warp_document_bytes(raw_bytes, corners)
                if enhance:
                    from scan_processor import _enhance, cv2
                    arr = np.frombuffer(processed_bytes, dtype=np.uint8)
                    decoded = cv2.imdecode(arr, cv2.IMREAD_COLOR)
                    if decoded is not None:
                        enhanced = _enhance(decoded)
                        _, enc = cv2.imencode(".png", enhanced)
                        processed_bytes = enc.tobytes()
                logger.info(f"Scan session {session_id}: image processed")
            except Exception as e:
                logger.warning(f"warp_document_bytes unavailable ({e}); using raw image")
                processed_bytes = raw_bytes

            # 2. OCR (same pipeline as uploaded PNG/JPG)
            try:
                result = process_file("scan.png", processed_bytes)
                result["filename"] = filename
                result["success"] = True
                result["processed_image_b64"] = base64.b64encode(processed_bytes).decode()
                result["scan_session_id"] = session_id
                self.send_json(200, result)
            except Exception:
                tb = traceback.format_exc()
                logger.error(f"Error during scan OCR for session {session_id}:\n{tb}")
                self.send_json(500, {"success": False, "error": "OCR error", "detail": tb})
            return

        # ── /thumbnail ───────────────────────────────────────────────────────────────────
        if self.path == "/thumbnail":
            if not content_type.startswith("multipart/form-data"):
                self.send_json(400, {"error": "Expected multipart/form-data"})
                return
            try:
                parsed = _parse_multipart_file(content_type, body)
            except Exception as e:
                self.send_json(400, {"error": f"Failed to parse multipart: {e}"})
                return
            if parsed is None:
                self.send_json(400, {"error": "Field 'file' missing from form data"})
                return
            filename, file_bytes = parsed
            if not file_bytes:
                self.send_json(400, {"error": "Uploaded file is empty"})
                return
            ext = Path(filename).suffix.lower()
            logger.info(f"Generating thumbnail for '{filename}' ({len(file_bytes):,} bytes)")
            try:
                if ext == ".pdf":
                    thumb_bytes = render_pdf_thumbnail(file_bytes)
                elif ext in (".png", ".jpg", ".jpeg", ".webp"):
                    thumb_bytes = _generate_image_thumbnail(file_bytes)
                else:
                    self.send_json(400, {
                        "success": False,
                        "error": f"Unsupported file type for thumbnail: '{ext}'",
                    })
                    return
                thumb_b64 = base64.b64encode(thumb_bytes).decode()
                self.send_json(200, {"success": True, "thumbnail_b64": thumb_b64, "format": "jpeg"})
            except Exception:
                tb = traceback.format_exc()
                logger.error(f"Thumbnail generation failed for '{filename}':\n{tb}")
                self.send_json(500, {"success": False, "error": "Thumbnail generation failed"})
            return

        self.send_json(404, {"error": "Not found"})


# ---------------------------------------------------------------------------
# Mobile camera page helpers
# ---------------------------------------------------------------------------

def _build_capture_page(session_id: str) -> str:
    """Minimal HTML page served to the phone that lets the user take a photo."""
    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Scan Dokumen — Arsip Digital</title>
<style>
  *{{box-sizing:border-box;margin:0;padding:0}}
  body{{font-family:system-ui,sans-serif;background:#0f172a;color:#f1f5f9;
       display:flex;flex-direction:column;align-items:center;justify-content:center;
       min-height:100vh;padding:24px;gap:20px}}
  h1{{font-size:1.4rem;font-weight:700;color:#38bdf8;text-align:center}}
  p{{font-size:.9rem;color:#94a3b8;text-align:center;max-width:320px}}
  label.btn{{display:inline-block;padding:14px 28px;border-radius:12px;
             background:#2563eb;color:#fff;font-size:1rem;font-weight:600;
             cursor:pointer;text-align:center;width:100%;max-width:320px}}
  label.btn:hover{{background:#1d4ed8}}
  input[type=file]{{display:none}}
  #preview{{max-width:320px;width:100%;border-radius:12px;display:none;margin-top:8px}}
  #status{{font-size:.85rem;color:#38bdf8;text-align:center;min-height:1.2em}}
  #upload-btn{{display:none;padding:12px 28px;border-radius:12px;border:none;
               background:#16a34a;color:#fff;font-size:1rem;font-weight:600;
               cursor:pointer;width:100%;max-width:320px}}
  #upload-btn:disabled{{background:#374151;cursor:not-allowed}}
</style>
</head>
<body>
<h1>📄 Scan Dokumen</h1>
<p>Ambil foto dokumen fisik Anda. Usahakan dokumen berada di tengah frame dan pencahayaan memadai.</p>

<label class="btn" for="photo-input">📷 Buka Kamera / Pilih Foto</label>
<input type="file" id="photo-input" accept="image/*" capture="environment"/>

<img id="preview" alt="Pratinjau"/>
<div id="status"></div>
<button id="upload-btn" onclick="uploadPhoto()">✅ Kirim Dokumen</button>

<script>
const SESSION_ID = "{session_id}";
let selectedFile = null;

document.getElementById("photo-input").addEventListener("change", function(e) {{
  const file = e.target.files[0];
  if (!file) return;
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = ev => {{
    const img = document.getElementById("preview");
    img.src = ev.target.result;
    img.style.display = "block";
  }};
  reader.readAsDataURL(file);
  document.getElementById("upload-btn").style.display = "block";
  document.getElementById("status").textContent = "Foto dipilih. Klik tombol hijau untuk mengirim.";
}});

async function uploadPhoto() {{
  if (!selectedFile) return;
  const btn = document.getElementById("upload-btn");
  btn.disabled = true;
  document.getElementById("status").textContent = "⏳ Mengirim...";
  const fd = new FormData();
  fd.append("file", selectedFile, selectedFile.name);
  try {{
    const res = await fetch("/scan/upload/{session_id}", {{method:"POST", body:fd}});
    if (res.ok) {{
      document.getElementById("status").textContent = "✅ Berhasil! Silakan kembali ke komputer.";
      document.getElementById("preview").style.opacity = "0.6";
    }} else {{
      const t = await res.text();
      document.getElementById("status").textContent = "❌ Gagal: " + t;
      btn.disabled = false;
    }}
  }} catch(err) {{
    document.getElementById("status").textContent = "❌ Error: " + err.message;
    btn.disabled = false;
  }}
}}
</script>
</body>
</html>"""


def _build_success_page() -> str:
    return """<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Berhasil — Arsip Digital</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0f172a;color:#f1f5f9;
       display:flex;flex-direction:column;align-items:center;justify-content:center;
       min-height:100vh;padding:24px;gap:20px;text-align:center}
  h1{font-size:2rem}
  p{color:#94a3b8;max-width:300px}
</style>
</head>
<body>
<h1>✅</h1>
<h2 style="color:#38bdf8">Foto Terkirim!</h2>
<p>Dokumen berhasil dikirim. Silakan kembali ke komputer untuk melanjutkan proses.</p>
</body>
</html>"""


# ---------------------------------------------------------------------------
# main()
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Arsip Digital OCR Microservice")
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("OCR_SERVICE_PORT", "8765")),
        help="Port to listen on (default: 8765)",
    )
    parser.add_argument(
        "--host",
        default=os.environ.get("OCR_SERVICE_HOST", "0.0.0.0"),
        help="Host to bind on (default: 0.0.0.0 — required to receive from phone on LAN)",
    )
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), OCRHandler)
    logger.info(f"OCR service started on http://{args.host}:{args.port}")
    logger.info(
        "Endpoints: GET /health | GET /embeddings/models | POST /embeddings/install | "
        "POST /embeddings/embed | POST /extract | POST /thumbnail | "
        "POST /scan/session | GET /scan/session/<id> | "
        "GET /scan/capture/<id> | POST /scan/upload/<id> | POST /scan/process/<id>"
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down OCR service")
        server.server_close()


if __name__ == "__main__":
    main()
