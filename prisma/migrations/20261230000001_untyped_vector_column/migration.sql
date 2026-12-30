-- Ensure documents.embedding is untyped vector so different model dimensions (e.g. 1024, 1536, 2048)
-- can coexist safely during model switching and incremental re-embedding without data loss.
ALTER TABLE "documents"
ALTER COLUMN "embedding" TYPE vector USING "embedding"::vector;
