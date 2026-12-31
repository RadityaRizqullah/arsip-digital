-- Ownership by user id. "uploadedBy" stays as the display name.
ALTER TABLE "documents" ADD COLUMN "uploaded_by_id" TEXT;

-- Backfill from the upload job that produced the document (exact).
UPDATE "documents" d
SET "uploaded_by_id" = u."id"
FROM "document_upload_jobs" j
JOIN "users" u ON u."id" = j."user_id"
WHERE j."final_metadata"->>'documentId' = d."id";

-- Otherwise from the display name, only when exactly one user has that name.
UPDATE "documents" d
SET "uploaded_by_id" = u."id"
FROM "users" u
WHERE d."uploaded_by_id" IS NULL
  AND (
    d."uploadedBy" = u."id"
    OR (d."uploadedBy" = u."name" AND (SELECT COUNT(*) FROM "users" o WHERE o."name" = u."name") = 1)
  );

CREATE INDEX "documents_uploaded_by_id_idx" ON "documents"("uploaded_by_id");

ALTER TABLE "documents"
ADD CONSTRAINT "documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The Upload Wizard saved documents as 'active', which is not a document status.
UPDATE "documents" SET "status" = 'archived' WHERE "status" = 'active';

-- OCR confidence was dropped between the OCR step and the document.
ALTER TABLE "document_upload_jobs" ADD COLUMN "ocr_confidence" DOUBLE PRECISION NOT NULL DEFAULT 0;
