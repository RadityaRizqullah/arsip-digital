# 0001. Semantic Search Toggle Gate

Date: 2026-11-30

## Status

Accepted

## Context

OCR extraction and embedding vector generation are computationally expensive external service calls (PaddleOCR and LLM/embedding endpoints). Administrators need a way to disable them system-wide during outages, maintenance, or high system load without interrupting general document archival workflows.

## Decision

1. **Gating points in pipeline**:
   - Gate embedding generation at confirmation time on `semantic_search_enabled`.
   - Gate OCR at processing time only when both `semantic_search_enabled` and `ai_suggest_enabled` are disabled (OCR text remains necessary for AI metadata suggestions even if semantic search is disabled).

2. **No automatic backfill queue**:
   - Re-enabling the toggle does not automatically trigger batch re-indexing for existing unindexed documents. Instead, administrators explicitly trigger per-document indexing via "Embed Now". This prevents sudden load spikes on external services in a deployment architecture lacking dedicated background task queue infrastructure.

3. **OCR re-run during Embed Now**:
   - The "Embed Now" action re-runs OCR on the stored physical file prior to embedding. Generating embeddings from metadata alone was evaluated and rejected because metadata is too sparse for effective semantic search across scanned paper documents.

4. **Tracking unindexed state**:
   - Documents confirmed while semantic search is disabled are persisted with `embeddingSkipped: true`. The flag is reset to `false` upon successful completion of "Embed Now".

## Consequences

- Documents uploaded while semantic search is disabled are silently excluded from semantic search results until an administrator manually re-indexes them.
- Operational load on OCR and embedding services can be managed or eliminated immediately via settings toggles.
- Administrative document views expose clear status indicators ("Belum Diindeks") and indexing actions ("Indeks Sekarang") to resolve skipped documents on demand.
