"""
Local ONNX embedding manager for Arsip Digital.

Manages downloading, status tracking, and local inference for embedding models
using ONNX Runtime + Hugging Face tokenizers (no PyTorch dependency).
"""

from __future__ import annotations

import json
import logging
import os
import threading
from pathlib import Path
from typing import Any

import numpy as np

logger = logging.getLogger("local_embedder")

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent.parent / "storage" / "models"


def get_models_root() -> Path:
    custom = os.environ.get("LOCAL_MODELS_DIR", "").strip()
    return Path(custom) if custom else DEFAULT_MODELS_DIR


# Registry of supported local embedding models.
# Add future models here so both the API and UI dropdown expose them automatically.
LOCAL_MODEL_REGISTRY: dict[str, dict[str, Any]] = {
    "BAAI/bge-m3": {
        "id": "BAAI/bge-m3",
        "display_name": "BAAI/bge-m3",
        "description": "Model multilingual (100+ bahasa termasuk Indonesia) dengan konteks hingga 8.192 token.",
        "hf_repo": "Xenova/bge-m3",
        "dimensions": 1024,
        "max_length": 8192,
        "pooling": "cls",
        "quantization": "INT8 ONNX",
        "model_file": "model_int8.onnx",
        "pad_token_id": 1,
        "pad_token": "<pad>",
        "files": [
            {"remote": "onnx/model_int8.onnx", "local": "model_int8.onnx", "size_bytes": 568_456_694},
            {"remote": "tokenizer.json", "local": "tokenizer.json", "size_bytes": 17_082_821},
            {"remote": "tokenizer_config.json", "local": "tokenizer_config.json", "size_bytes": 1_173},
            {"remote": "config.json", "local": "config.json", "size_bytes": 770},
        ],
    }
}


def _model_dir(model_id: str) -> Path:
    safe_name = model_id.replace("/", "--")
    return get_models_root() / safe_name


def _is_model_installed(model_id: str) -> tuple[bool, int]:
    spec = LOCAL_MODEL_REGISTRY.get(model_id)
    if not spec:
        return False, 0
    mdir = _model_dir(model_id)
    total_disk = 0
    for f in spec["files"]:
        fp = mdir / f["local"]
        if not fp.is_file():
            return False, 0
        size = fp.stat().st_size
        if size <= 0:
            return False, 0
        total_disk += size
    return True, total_disk


_state_lock = threading.Lock()
_download_states: dict[str, dict[str, Any]] = {}

_infer_lock = threading.Lock()
_loaded_sessions: dict[str, tuple[Any, Any]] = {}


def _default_state(model_id: str) -> dict[str, Any]:
    spec = LOCAL_MODEL_REGISTRY[model_id]
    total_bytes = sum(int(f["size_bytes"]) for f in spec["files"])
    installed, disk_bytes = _is_model_installed(model_id)
    return {
        "model_id": model_id,
        "display_name": spec["display_name"],
        "description": spec["description"],
        "dimensions": spec["dimensions"],
        "max_length": spec["max_length"],
        "quantization": spec["quantization"],
        "status": "installed" if installed else "not_installed",
        "installed": installed,
        "loaded": model_id in _loaded_sessions,
        "downloaded_bytes": disk_bytes if installed else 0,
        "total_bytes": disk_bytes if installed else total_bytes,
        "progress_percent": 100.0 if installed else 0.0,
        "current_file": None,
        "error": None,
    }


def get_model_status(model_id: str) -> dict[str, Any]:
    if model_id not in LOCAL_MODEL_REGISTRY:
        raise ValueError(f"Unsupported local embedding model: {model_id}")
    with _state_lock:
        state = _download_states.get(model_id)
        if state and state["status"] == "downloading":
            snap = dict(state)
            snap["loaded"] = model_id in _loaded_sessions
            return snap
        if state and state["status"] == "error":
            installed, disk_bytes = _is_model_installed(model_id)
            if installed:
                fresh = _default_state(model_id)
                _download_states[model_id] = fresh
                return dict(fresh)
            snap = dict(state)
            snap["loaded"] = model_id in _loaded_sessions
            return snap
        fresh = _default_state(model_id)
        _download_states[model_id] = fresh
        return dict(fresh)


def list_models_status() -> list[dict[str, Any]]:
    return [get_model_status(mid) for mid in LOCAL_MODEL_REGISTRY]


def _download_worker(model_id: str) -> None:
    import requests

    spec = LOCAL_MODEL_REGISTRY[model_id]
    mdir = _model_dir(model_id)
    mdir.mkdir(parents=True, exist_ok=True)
    hf_endpoint = os.environ.get("HF_ENDPOINT", "https://huggingface.co").rstrip("/")
    repo = spec["hf_repo"]
    expected_total = sum(int(f["size_bytes"]) for f in spec["files"])

    # Compute actual bytes across files dynamically as headers come in
    file_sizes = [int(f["size_bytes"]) for f in spec["files"]]
    completed_bytes = 0

    try:
        for idx, file_spec in enumerate(spec["files"]):
            local_path = mdir / file_spec["local"]
            part_path = mdir / f"{file_spec['local']}.part"

            if local_path.is_file() and local_path.stat().st_size > 0:
                actual = local_path.stat().st_size
                file_sizes[idx] = actual
                completed_bytes += actual
                with _state_lock:
                    st = _download_states[model_id]
                    st["current_file"] = file_spec["local"]
                    st["downloaded_bytes"] = completed_bytes
                    st["total_bytes"] = max(sum(file_sizes), completed_bytes)
                    st["progress_percent"] = round(min(99.9, (completed_bytes / st["total_bytes"]) * 100.0), 1)
                continue

            url = f"{hf_endpoint}/{repo}/resolve/main/{file_spec['remote']}"
            logger.info("Downloading %s -> %s", url, local_path)

            with _state_lock:
                _download_states[model_id]["current_file"] = file_spec["local"]

            with requests.get(
                url,
                headers={"Accept-Encoding": "identity"},
                stream=True,
                timeout=(15, 120),
                allow_redirects=True,
            ) as resp:
                resp.raise_for_status()
                header_len = resp.headers.get("Content-Length")
                content_encoding = (resp.headers.get("Content-Encoding") or "").strip().lower()
                expected_file_len: int | None = None
                if header_len and header_len.isdigit() and content_encoding in ("", "identity"):
                    expected_file_len = int(header_len)
                    file_sizes[idx] = expected_file_len

                total_now = max(sum(file_sizes), expected_total)
                with _state_lock:
                    _download_states[model_id]["total_bytes"] = total_now

                file_downloaded = 0
                with open(part_path, "wb") as out_f:
                    for chunk in resp.iter_content(chunk_size=1024 * 512):
                        if not chunk:
                            continue
                        out_f.write(chunk)
                        file_downloaded += len(chunk)
                        overall = completed_bytes + file_downloaded
                        with _state_lock:
                            st = _download_states[model_id]
                            st["downloaded_bytes"] = overall
                            st["total_bytes"] = max(sum(file_sizes), overall)
                            st["progress_percent"] = round(
                                min(99.9, (overall / st["total_bytes"]) * 100.0), 1
                            )

            actual_part_size = part_path.stat().st_size
            if expected_file_len is not None and actual_part_size != expected_file_len:
                raise RuntimeError(
                    f"Incomplete download for {file_spec['local']}: "
                    f"got {actual_part_size} bytes, expected {expected_file_len}"
                )
            if actual_part_size <= 0:
                raise RuntimeError(f"Empty download for {file_spec['local']}")

            os.replace(part_path, local_path)
            completed_bytes += local_path.stat().st_size

        installed, disk_bytes = _is_model_installed(model_id)
        if not installed:
            raise RuntimeError("Downloaded files verification failed")

        with _state_lock:
            _download_states[model_id].update(
                {
                    "status": "installed",
                    "installed": True,
                    "downloaded_bytes": disk_bytes,
                    "total_bytes": disk_bytes,
                    "progress_percent": 100.0,
                    "current_file": None,
                    "error": None,
                }
            )
        logger.info("Local embedding model '%s' installed (%d bytes)", model_id, disk_bytes)
    except Exception as exc:
        logger.exception("Failed installing local embedding model '%s'", model_id)
        with _state_lock:
            _download_states[model_id].update(
                {
                    "status": "error",
                    "installed": False,
                    "current_file": None,
                    "error": str(exc),
                }
            )


def start_model_install(model_id: str) -> dict[str, Any]:
    if model_id not in LOCAL_MODEL_REGISTRY:
        raise ValueError(f"Unsupported local embedding model: {model_id}")

    with _state_lock:
        current = _download_states.get(model_id)
        if current and current["status"] == "downloading":
            return dict(current)

        installed, disk_bytes = _is_model_installed(model_id)
        if installed:
            fresh = _default_state(model_id)
            _download_states[model_id] = fresh
            return dict(fresh)

        spec = LOCAL_MODEL_REGISTRY[model_id]
        total_bytes = sum(int(f["size_bytes"]) for f in spec["files"])
        _download_states[model_id] = {
            "model_id": model_id,
            "display_name": spec["display_name"],
            "description": spec["description"],
            "dimensions": spec["dimensions"],
            "max_length": spec["max_length"],
            "quantization": spec["quantization"],
            "status": "downloading",
            "installed": False,
            "loaded": False,
            "downloaded_bytes": 0,
            "total_bytes": total_bytes,
            "progress_percent": 0.0,
            "current_file": spec["files"][0]["local"],
            "error": None,
        }
        snapshot = dict(_download_states[model_id])

    thread = threading.Thread(target=_download_worker, args=(model_id,), daemon=True)
    thread.start()
    return snapshot


def _get_session_and_tokenizer(model_id: str) -> tuple[Any, Any]:
    if model_id not in LOCAL_MODEL_REGISTRY:
        raise ValueError(f"Unsupported local embedding model: {model_id}")

    installed, _ = _is_model_installed(model_id)
    if not installed:
        raise FileNotFoundError(f"Local embedding model '{model_id}' is not installed")

    with _infer_lock:
        cached = _loaded_sessions.get(model_id)
        if cached is not None:
            return cached

        import onnxruntime as ort
        from tokenizers import Tokenizer

        spec = LOCAL_MODEL_REGISTRY[model_id]
        mdir = _model_dir(model_id)
        tok_path = mdir / "tokenizer.json"
        model_path = mdir / spec["model_file"]

        tokenizer = Tokenizer.from_file(str(tok_path))
        tokenizer.enable_truncation(max_length=int(spec["max_length"]))
        tokenizer.enable_padding(
            pad_id=int(spec.get("pad_token_id", 1)),
            pad_token=str(spec.get("pad_token", "<pad>")),
        )

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        session = ort.InferenceSession(
            str(model_path),
            sess_options=sess_opts,
            providers=["CPUExecutionProvider"],
        )

        _loaded_sessions[model_id] = (session, tokenizer)
        logger.info("Loaded ONNX embedding model '%s' from %s", model_id, mdir)
        return session, tokenizer


def pool_and_normalize(output: np.ndarray, attention_mask: np.ndarray, pooling: str = "cls") -> np.ndarray:
    """Pool token embeddings to sentence vectors and L2-normalize each row."""
    if output.ndim == 2:
        pooled = output.astype(np.float32)
    elif output.ndim == 3:
        if pooling == "mean":
            mask = attention_mask.astype(np.float32)[..., None]
            summed = np.sum(output.astype(np.float32) * mask, axis=1)
            counts = np.clip(np.sum(mask, axis=1), a_min=1e-9, a_max=None)
            pooled = summed / counts
        else:
            # Default CLS pooling (used by BAAI/bge-m3)
            pooled = output[:, 0, :].astype(np.float32)
    else:
        raise ValueError(f"Unexpected embedding tensor rank: {output.ndim}")

    norms = np.linalg.norm(pooled, axis=-1, keepdims=True)
    norms = np.clip(norms, a_min=1e-12, a_max=None)
    return pooled / norms


def embed_texts(model_id: str, texts: list[str]) -> dict[str, Any]:
    if not texts:
        raise ValueError("At least one input text is required")

    spec = LOCAL_MODEL_REGISTRY.get(model_id)
    if not spec:
        raise ValueError(f"Unsupported local embedding model: {model_id}")

    session, tokenizer = _get_session_and_tokenizer(model_id)

    cleaned = [t.strip() if isinstance(t, str) and t.strip() else " " for t in texts]
    encodings = tokenizer.encode_batch(cleaned)

    input_ids = np.array([enc.ids for enc in encodings], dtype=np.int64)
    attention_mask = np.array([enc.attention_mask for enc in encodings], dtype=np.int64)

    input_names = {inp.name for inp in session.get_inputs()}
    feed: dict[str, np.ndarray] = {}
    if "input_ids" in input_names:
        feed["input_ids"] = input_ids
    if "attention_mask" in input_names:
        feed["attention_mask"] = attention_mask
    if "token_type_ids" in input_names:
        feed["token_type_ids"] = np.zeros_like(input_ids, dtype=np.int64)

    with _infer_lock:
        outputs = session.run(None, feed)

    vectors = pool_and_normalize(outputs[0], attention_mask, pooling=spec.get("pooling", "cls"))
    return {
        "model": model_id,
        "dimensions": int(vectors.shape[1]),
        "embeddings": vectors.tolist(),
    }


def unload_model(model_id: str | None = None) -> None:
    with _infer_lock:
        if model_id is None:
            _loaded_sessions.clear()
        else:
            _loaded_sessions.pop(model_id, None)
