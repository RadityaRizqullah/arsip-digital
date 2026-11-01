-- Enable extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  identifier TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','asn')),
  active BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- User profile columns (idempotent)
ALTER TABLE users ADD COLUMN IF NOT EXISTS nip TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS department TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;

-- Migrate role from 'staff' to 'asn' and update constraint (must run before any user INSERT)
DO $$
BEGIN
  BEGIN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  EXCEPTION WHEN undefined_object THEN NULL;
  END;
  UPDATE users SET role = 'asn' WHERE role = 'staff';
  BEGIN
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin','asn'));
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, "expiresAt" TIMESTAMP NOT NULL);
CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', active BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS category_classification_codes (id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text, "categoryId" TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE, code TEXT NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE("categoryId", code));
CREATE TABLE IF NOT EXISTS audit_logs (id BIGSERIAL PRIMARY KEY, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "userId" TEXT, "userName" TEXT NOT NULL, role TEXT NOT NULL, "ipAddress" TEXT NOT NULL DEFAULT '-', "actionType" TEXT NOT NULL, "actionName" TEXT NOT NULL, "targetResource" TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'SUCCESS');

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text, title TEXT NOT NULL, "documentNumber" TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', "classificationCode" TEXT NOT NULL DEFAULT '', year INTEGER NOT NULL DEFAULT 0, date TEXT NOT NULL DEFAULT '', "fileType" TEXT NOT NULL DEFAULT 'PDF', "fileSize" TEXT NOT NULL DEFAULT '', "fileUrl" TEXT, "storagePath" TEXT, "uploadedBy" TEXT NOT NULL DEFAULT 'system', status TEXT NOT NULL DEFAULT 'archived', "applicantName" TEXT NOT NULL DEFAULT '', "applicantNik" TEXT NOT NULL DEFAULT '', "rtRw" TEXT NOT NULL DEFAULT '', "verifiedBy" TEXT, version TEXT NOT NULL DEFAULT 'v1.0', description TEXT NOT NULL DEFAULT '', "ocrConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0, tags TEXT[] NOT NULL DEFAULT ARRAY[]::text[], "ocrSnippet" TEXT, "ocrFullText" TEXT, "storageLocation" TEXT NOT NULL DEFAULT '', "deletedAt" TIMESTAMP, "deletedBy" TEXT, "deleteReason" TEXT NOT NULL DEFAULT '', embedding vector(2048), "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "deletedBy" TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "deleteReason" TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "classificationCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT;
CREATE INDEX IF NOT EXISTS documents_category_idx ON documents (category);
CREATE INDEX IF NOT EXISTS documents_year_idx ON documents (year);
CREATE INDEX IF NOT EXISTS documents_status_idx ON documents (status);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO settings (key, value) VALUES
('ai_suggest_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

-- Development bootstrap accounts; change these credentials through the database before production use.
INSERT INTO users (name,identifier,password_hash,role) VALUES
('Administrator','admin',encode(digest('admin123','sha256'),'hex'),'admin'),
('Staff ASN','staff',encode(digest('staff123','sha256'),'hex'),'asn')
ON CONFLICT (identifier) DO NOTHING;
