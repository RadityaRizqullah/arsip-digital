-- Enable extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Documents table
CREATE TABLE IF NOT EXISTS documents (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title           TEXT NOT NULL,
  "documentNumber" TEXT NOT NULL DEFAULT '',
  category        TEXT NOT NULL DEFAULT '',
  year            INTEGER NOT NULL DEFAULT 0,
  date            TEXT NOT NULL DEFAULT '',
  "fileType"      TEXT NOT NULL DEFAULT 'PDF',
  "fileSize"      TEXT NOT NULL DEFAULT '',
  "fileUrl"       TEXT,
  "storagePath"   TEXT,
  "uploadedBy"    TEXT NOT NULL DEFAULT 'system',
  status          TEXT NOT NULL DEFAULT 'archived',
  "applicantName" TEXT NOT NULL DEFAULT '',
  "applicantNik"  TEXT NOT NULL DEFAULT '',
  "rtRw"          TEXT NOT NULL DEFAULT '',
  "verifiedBy"    TEXT,
  version         TEXT NOT NULL DEFAULT 'v1.0',
  description     TEXT NOT NULL DEFAULT '',
  "ocrConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  tags            TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  "ocrSnippet"    TEXT,
  "ocrFullText"   TEXT,
  "storageLocation" TEXT NOT NULL DEFAULT '',
  embedding       vector(2048),
  "createdAt"     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Note: vector index skipped — pgvector index types (hnsw/ivfflat) support max 2000 dims,
-- but embedding model outputs 2048 dims. Similarity search still works via sequential scan.

CREATE INDEX IF NOT EXISTS documents_category_idx ON documents (category);
CREATE INDEX IF NOT EXISTS documents_year_idx     ON documents (year);
CREATE INDEX IF NOT EXISTS documents_status_idx   ON documents (status);
