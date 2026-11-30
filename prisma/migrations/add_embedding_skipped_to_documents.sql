-- Add embedding_skipped column to documents table
-- Migration: add_embedding_skipped_to_documents

ALTER TABLE "documents"
ADD COLUMN IF NOT EXISTS "embedding_skipped" BOOLEAN NOT NULL DEFAULT false;
