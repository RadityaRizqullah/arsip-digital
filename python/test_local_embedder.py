"""
Unit tests for python/processors/local_embedder.py and OCRHandler embedding endpoints.
Uses a local mock HTTP server and synthetic ONNX/tokenizer stubs (no internet download).
"""

import json
import os
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

import numpy as np
from tokenizers import Tokenizer
from tokenizers.models import WordLevel
from tokenizers.pre_tokenizers import Whitespace

sys.path.insert(0, str(Path(__file__).parent))

from processors import local_embedder
import ocr_service


def _build_tiny_tokenizer_json() -> str:
    vocab = {"<s>": 0, "<pad>": 1, "</s>": 2, "<unk>": 3, "surat": 4, "domisili": 5, "arsip": 6}
    tok = Tokenizer(WordLevel(vocab=vocab, unk_token="<unk>"))
    tok.pre_tokenizer = Whitespace()
    return tok.to_str()


class _FakeInput:
    def __init__(self, name: str):
        self.name = name


class _FakeSession:
    def __init__(self, dim: int = 1024, include_token_type_ids: bool = True):
        self.dim = dim
        self.include_token_type_ids = include_token_type_ids
        self.last_feed = None

    def get_inputs(self):
        inputs = [_FakeInput("input_ids"), _FakeInput("attention_mask")]
        if self.include_token_type_ids:
            inputs.append(_FakeInput("token_type_ids"))
        return inputs

    def run(self, _outputs, feed):
        self.last_feed = feed
        batch, seq_len = feed["input_ids"].shape
        rng = np.random.default_rng(42)
        hidden = rng.normal(size=(batch, seq_len, self.dim)).astype(np.float32)
        return [hidden]


class TestLocalEmbedder(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.orig_env = os.environ.get("LOCAL_MODELS_DIR")
        self.orig_hf = os.environ.get("HF_ENDPOINT")
        os.environ["LOCAL_MODELS_DIR"] = self.tmpdir.name
        local_embedder.unload_model()
        with local_embedder._state_lock:
            local_embedder._download_states.clear()

    def tearDown(self):
        local_embedder.unload_model()
        with local_embedder._state_lock:
            local_embedder._download_states.clear()
        if self.orig_env is None:
            os.environ.pop("LOCAL_MODELS_DIR", None)
        else:
            os.environ["LOCAL_MODELS_DIR"] = self.orig_env
        if self.orig_hf is None:
            os.environ.pop("HF_ENDPOINT", None)
        else:
            os.environ["HF_ENDPOINT"] = self.orig_hf
        self.tmpdir.cleanup()

    def test_registry_contains_bge_m3(self):
        self.assertIn("BAAI/bge-m3", local_embedder.LOCAL_MODEL_REGISTRY)
        spec = local_embedder.LOCAL_MODEL_REGISTRY["BAAI/bge-m3"]
        self.assertEqual(spec["dimensions"], 1024)
        self.assertEqual(spec["max_length"], 8192)
        self.assertEqual(spec["pooling"], "cls")

    def test_initial_status_not_installed(self):
        st = local_embedder.get_model_status("BAAI/bge-m3")
        self.assertEqual(st["status"], "not_installed")
        self.assertFalse(st["installed"])
        self.assertEqual(st["progress_percent"], 0.0)
        self.assertEqual(st["dimensions"], 1024)

    def test_unsupported_model_raises(self):
        with self.assertRaises(ValueError):
            local_embedder.get_model_status("unknown/model")
        with self.assertRaises(ValueError):
            local_embedder.start_model_install("unknown/model")

    def test_pool_and_normalize_3d_cls_and_2d(self):
        hidden = np.array([[[3.0, 4.0], [10.0, 10.0]]], dtype=np.float32)
        mask = np.array([[1, 1]], dtype=np.int64)
        vec = local_embedder.pool_and_normalize(hidden, mask, pooling="cls")
        self.assertEqual(vec.shape, (1, 2))
        self.assertAlmostEqual(float(np.linalg.norm(vec[0])), 1.0, places=5)
        self.assertAlmostEqual(float(vec[0, 0]), 0.6, places=5)
        self.assertAlmostEqual(float(vec[0, 1]), 0.8, places=5)

        vec_2d = local_embedder.pool_and_normalize(np.array([[0.0, 5.0]], dtype=np.float32), mask)
        self.assertAlmostEqual(float(vec_2d[0, 1]), 1.0, places=5)

    def test_embed_texts_requires_installed_model(self):
        with self.assertRaises(FileNotFoundError):
            local_embedder.embed_texts("BAAI/bge-m3", ["surat domisili"])

    def test_embed_texts_produces_normalized_1024_dim_vectors(self):
        mdir = local_embedder._model_dir("BAAI/bge-m3")
        mdir.mkdir(parents=True, exist_ok=True)
        (mdir / "tokenizer.json").write_text(_build_tiny_tokenizer_json(), encoding="utf-8")
        (mdir / "tokenizer_config.json").write_text("{}", encoding="utf-8")
        (mdir / "config.json").write_text("{}", encoding="utf-8")
        (mdir / "model_int8.onnx").write_bytes(b"fake-onnx")

        fake_session = _FakeSession(dim=1024, include_token_type_ids=True)
        with mock.patch("onnxruntime.InferenceSession", return_value=fake_session):
            res = local_embedder.embed_texts("BAAI/bge-m3", ["surat domisili", "   "])

        self.assertEqual(res["model"], "BAAI/bge-m3")
        self.assertEqual(res["dimensions"], 1024)
        self.assertEqual(len(res["embeddings"]), 2)
        self.assertIn("token_type_ids", fake_session.last_feed)
        for vec in res["embeddings"]:
            self.assertEqual(len(vec), 1024)
            norm = float(np.linalg.norm(np.array(vec, dtype=np.float32)))
            self.assertAlmostEqual(norm, 1.0, places=4)

    def test_streaming_install_with_mock_hf_server_and_http_routes(self):
        payloads = {
            "/Xenova/bge-m3/resolve/main/onnx/model_int8.onnx": b"A" * 2048,
            "/Xenova/bge-m3/resolve/main/tokenizer.json": _build_tiny_tokenizer_json().encode("utf-8"),
            "/Xenova/bge-m3/resolve/main/tokenizer_config.json": b"{}",
            "/Xenova/bge-m3/resolve/main/config.json": b"{}",
        }

        class MockHFHandler(BaseHTTPRequestHandler):
            def log_message(self, *_args):
                pass

            def do_GET(self):
                data = payloads.get(self.path)
                if data is None:
                    self.send_response(404)
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        hf_server = ThreadingHTTPServer(("127.0.0.1", 0), MockHFHandler)
        hf_thread = threading.Thread(target=hf_server.serve_forever, daemon=True)
        hf_thread.start()

        # Patch expected file sizes to match mock payloads
        orig_files = local_embedder.LOCAL_MODEL_REGISTRY["BAAI/bge-m3"]["files"]
        patched_files = [
            {"remote": "onnx/model_int8.onnx", "local": "model_int8.onnx", "size_bytes": len(payloads["/Xenova/bge-m3/resolve/main/onnx/model_int8.onnx"])},
            {"remote": "tokenizer.json", "local": "tokenizer.json", "size_bytes": len(payloads["/Xenova/bge-m3/resolve/main/tokenizer.json"])},
            {"remote": "tokenizer_config.json", "local": "tokenizer_config.json", "size_bytes": len(payloads["/Xenova/bge-m3/resolve/main/tokenizer_config.json"])},
            {"remote": "config.json", "local": "config.json", "size_bytes": len(payloads["/Xenova/bge-m3/resolve/main/config.json"])},
        ]

        ocr_server = ThreadingHTTPServer(("127.0.0.1", 0), ocr_service.OCRHandler)
        ocr_thread = threading.Thread(target=ocr_server.serve_forever, daemon=True)
        ocr_thread.start()

        try:
            os.environ["HF_ENDPOINT"] = f"http://127.0.0.1:{hf_server.server_port}"
            local_embedder.LOCAL_MODEL_REGISTRY["BAAI/bge-m3"]["files"] = patched_files
            base_ocr = f"http://127.0.0.1:{ocr_server.server_port}"

            # 1. GET /embeddings/models -> not_installed
            with urllib.request.urlopen(f"{base_ocr}/embeddings/models") as r:
                body = json.loads(r.read().decode("utf-8"))
                self.assertTrue(body["success"])
                self.assertFalse(body["models"][0]["installed"])

            # 2. POST /embeddings/install -> triggers background download
            req = urllib.request.Request(
                f"{base_ocr}/embeddings/install",
                data=json.dumps({"model": "BAAI/bge-m3"}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req) as r:
                body = json.loads(r.read().decode("utf-8"))
                self.assertTrue(body["success"])

            # Poll until installed
            deadline = time.time() + 5.0
            final_model = None
            while time.time() < deadline:
                with urllib.request.urlopen(f"{base_ocr}/embeddings/models") as r:
                    models = json.loads(r.read().decode("utf-8"))["models"]
                    final_model = models[0]
                    if final_model["status"] in ("installed", "error"):
                        break
                time.sleep(0.05)

            self.assertIsNotNone(final_model)
            self.assertEqual(final_model["status"], "installed", msg=final_model)
            self.assertTrue(final_model["installed"])
            self.assertEqual(final_model["progress_percent"], 100.0)

            # 3. POST /embeddings/embed via HTTP route
            fake_session = _FakeSession(dim=1024)
            with mock.patch("onnxruntime.InferenceSession", return_value=fake_session):
                embed_req = urllib.request.Request(
                    f"{base_ocr}/embeddings/embed",
                    data=json.dumps({"model": "BAAI/bge-m3", "input": "surat arsip"}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(embed_req) as r:
                    embed_body = json.loads(r.read().decode("utf-8"))
                    self.assertTrue(embed_body["success"])
                    self.assertEqual(embed_body["dimensions"], 1024)
                    self.assertEqual(len(embed_body["embeddings"][0]), 1024)
        finally:
            local_embedder.LOCAL_MODEL_REGISTRY["BAAI/bge-m3"]["files"] = orig_files
            ocr_server.shutdown()
            ocr_server.server_close()
            hf_server.shutdown()
            hf_server.server_close()

    def test_download_failure_sets_error_state(self):
        class FailingHandler(BaseHTTPRequestHandler):
            def log_message(self, *_args):
                pass

            def do_GET(self):
                self.send_response(500)
                self.end_headers()

        hf_server = ThreadingHTTPServer(("127.0.0.1", 0), FailingHandler)
        hf_thread = threading.Thread(target=hf_server.serve_forever, daemon=True)
        hf_thread.start()
        try:
            os.environ["HF_ENDPOINT"] = f"http://127.0.0.1:{hf_server.server_port}"
            local_embedder.start_model_install("BAAI/bge-m3")
            deadline = time.time() + 5.0
            st = None
            while time.time() < deadline:
                st = local_embedder.get_model_status("BAAI/bge-m3")
                if st["status"] == "error":
                    break
                time.sleep(0.05)
            self.assertEqual(st["status"], "error")
            self.assertFalse(st["installed"])
            self.assertTrue(bool(st["error"]))
        finally:
            hf_server.shutdown()
            hf_server.server_close()

    def test_download_succeeds_with_gzip_and_chunked_responses(self):
        import gzip

        raw_tok = _build_tiny_tokenizer_json().encode("utf-8")
        gz_tok = gzip.compress(raw_tok)
        raw_cfg = b'{"model_type":"xlm-roberta","extra":true}'
        seen_accept_encodings = []

        payloads = {
            "/Xenova/bge-m3/resolve/main/onnx/model_int8.onnx": b"B" * 1024,
            "/Xenova/bge-m3/resolve/main/tokenizer_config.json": b"{}",
        }

        class MixedEncodingHFHandler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *_args):
                pass

            def do_GET(self):
                seen_accept_encodings.append(self.headers.get("Accept-Encoding", ""))
                if self.path == "/Xenova/bge-m3/resolve/main/tokenizer.json":
                    # Simulate a proxy ignoring Accept-Encoding and returning gzip + compressed Content-Length
                    self.send_response(200)
                    self.send_header("Content-Encoding", "gzip")
                    self.send_header("Content-Length", str(len(gz_tok)))
                    self.end_headers()
                    self.wfile.write(gz_tok)
                    return
                if self.path == "/Xenova/bge-m3/resolve/main/config.json":
                    # Omit Content-Length and differ from hardcoded size_bytes
                    self.send_response(200)
                    self.send_header("Connection", "close")
                    self.end_headers()
                    self.wfile.write(raw_cfg)
                    return
                data = payloads.get(self.path)
                if data is None:
                    self.send_response(404)
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        hf_server = ThreadingHTTPServer(("127.0.0.1", 0), MixedEncodingHFHandler)
        hf_thread = threading.Thread(target=hf_server.serve_forever, daemon=True)
        hf_thread.start()
        try:
            os.environ["HF_ENDPOINT"] = f"http://127.0.0.1:{hf_server.server_port}"
            local_embedder.start_model_install("BAAI/bge-m3")
            deadline = time.time() + 5.0
            st = None
            while time.time() < deadline:
                st = local_embedder.get_model_status("BAAI/bge-m3")
                if st["status"] in ("installed", "error"):
                    break
                time.sleep(0.05)

            self.assertEqual(st["status"], "installed", msg=st)
            self.assertTrue(st["installed"])
            self.assertTrue(all(ae == "identity" for ae in seen_accept_encodings))
            mdir = local_embedder._model_dir("BAAI/bge-m3")
            self.assertEqual((mdir / "tokenizer.json").read_bytes(), raw_tok)
            self.assertEqual((mdir / "config.json").read_bytes(), raw_cfg)
        finally:
            hf_server.shutdown()
            hf_server.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
