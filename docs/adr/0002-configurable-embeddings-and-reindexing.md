# 0002. Configurable Local/API Embeddings and Bulk Re-indexing

Date: 2026-12-30

## Status

Accepted (extends ADR-0001)

## Context

Previously, semantic search embeddings were hardcoded to OpenRouter (`nvidia/nemotron-3-embed-1b:free`, 2048 dimensions) via environment variables, while `documents.embedding` used an untyped pgvector `vector` column without tracking which model or dimension generated each row.

Administrators need to choose between an OpenAI-compatible API (configurable Base URL, API key, and model ID) and a local on-premise model (`BAAI/bge-m3`, 1024 dimensions) installable in one click with progress tracking. Switching models changes vector dimensions or vector spaces, which would otherwise cause pgvector cosine-distance SQL errors or silent relevance corruption.

## Decision

1. **Local ONNX embedding runtime inside the Python service**:
   - Serve `BAAI/bge-m3` (INT8 ONNX via `onnxruntime` + `tokenizers` + `huggingface_hub`) through the existing Python microservice (`python/ocr_service.py`) switched to `ThreadingHTTPServer`, so model downloads and inference run without adding PyTorch or blocking OCR requests.
   - Drive the local model list from a shared registry so future local models can be added to the dropdown without schema changes.
   - Gate activation of local mode in Admin Settings until the selected local model finishes downloading.

2. **Database-backed embedding configuration with secret redaction and `.env` fallback**:
   - Persist embedding provider settings (`embedding_provider`, `embedding_base_url`, `embedding_api_key`, `embedding_model`, `embedding_local_model`, `embedding_dimensions`) in `settings`, falling back to `.env` only when DB embedding settings have not been configured yet.
   - Auto-probe OpenAI-compatible `/embeddings` on Test and Save to detect exact vector dimensions.
   - Redact `embedding_api_key` from `GET /api/settings` responses (admin receives masked hints only; non-admin staff receive only non-secret flags).

3. **Per-document model/dimension tracking and safe partial search**:
   - Track `embedding_model` and `embedding_dim` on `documents` while keeping `embedding` untyped `vector` to avoid destructive column rebuilds.
   - Filter pgvector search queries by `vector_dims(d.embedding)` and matching `embedding_model` so mixed-dimension states never fail with SQL errors.
   - Surface outdated/unindexed document counts in Admin Settings and Semantic Search results.

4. **Explicit admin-triggered bulk re-embedding (extending ADR-0001)**:
   - Retain ADR-0001's `semantic_search_enabled` gate without automatic backfill spikes on toggle.
   - Add an explicit admin-triggered background Bulk Re-embed job (`embedding_reindex_jobs`) with progress tracking that survives page refreshes.
   - Reuse stored `ocrFullText` during re-embedding and only invoke OCR on the stored file when `ocrFullText` is empty, avoiding unnecessary OCR load across large archives.
   - Also keep `POST /api/documents`, `PUT /api/documents/[id]`, and `POST /api/documents/[id]/embed` aligned with active embedding metadata.

## Consequences

- Archives can operate offline/on-premise with `BAAI/bge-m3` or connect to any OpenAI-compatible embedding provider via Admin Settings.
- Mixed-dimension archives remain searchable without runtime crashes while re-embedding proceeds incrementally.
- Existing `documents` rows without `embedding_model` are safely backfilled with `embedding_dim = vector_dims(embedding)` and flagged for re-embedding when switching away from the legacy model.
