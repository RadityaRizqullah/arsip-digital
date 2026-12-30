-- Add embedding model/dimension tracking on documents and reindex job state
ALTER TABLE "documents"
ADD COLUMN IF NOT EXISTS "embedding_model" TEXT,
ADD COLUMN IF NOT EXISTS "embedding_dim" INTEGER;

CREATE INDEX IF NOT EXISTS "documents_embedding_dim_idx" ON "documents"("embedding_dim");

-- Backfill dimension metadata for existing vector embeddings
UPDATE "documents"
SET "embedding_dim" = vector_dims("embedding")
WHERE "embedding" IS NOT NULL AND "embedding_dim" IS NULL;

-- Track server-side bulk re-embedding jobs across page refreshes
CREATE TABLE IF NOT EXISTS "embedding_reindex_jobs" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "target_model" TEXT NOT NULL,
    "target_dim" INTEGER NOT NULL,
    "total_docs" INTEGER NOT NULL DEFAULT 0,
    "processed_docs" INTEGER NOT NULL DEFAULT 0,
    "succeeded_docs" INTEGER NOT NULL DEFAULT 0,
    "failed_docs" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "triggered_by" TEXT,
    "started_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "embedding_reindex_jobs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "embedding_reindex_jobs_status_idx" ON "embedding_reindex_jobs"("status");
