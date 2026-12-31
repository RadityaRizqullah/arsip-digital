-- The previous migration also guessed owners from the display name, which does not
-- prove ownership. Keep only the owners proven by the Upload Job of the document;
-- for the others only an Admin can file a Deletion Request.
UPDATE "documents" d
SET "uploaded_by_id" = NULL
WHERE d."uploaded_by_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "document_upload_jobs" j
    WHERE j."final_metadata"->>'documentId' = d."id"
      AND j."user_id" = d."uploaded_by_id"
  );

-- Earlier versions destroyed only the files of an approved deletion.
UPDATE "documents"
SET "ocrFullText" = NULL,
    "ocrSnippet" = NULL,
    "applicantNik" = '',
    "embedding" = NULL,
    "embedding_skipped" = true
WHERE "deletion_status" = 'deleted';

-- The Upload Jobs of destroyed documents kept a copy of the text and metadata.
DELETE FROM "document_upload_jobs" j
WHERE j."status" = 'completed'
  AND j."final_metadata"->>'documentId' IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "documents" d
    WHERE d."id" = j."final_metadata"->>'documentId'
      AND d."deletion_status" <> 'deleted'
  );
