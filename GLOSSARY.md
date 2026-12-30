# Glossary

Domain terminology for E-Arsip Kelurahan Duren Tiga.

---

## Archive

**Noun.** The complete collection of digitized documents stored in the system. Encompasses both scanned physical documents and born-digital files.

*Not synonymous with "folder" or "storage location" – the Archive is the logical collection, not a filesystem path.*

---

## ASN Staff

**Noun.** Civil servants (Aparatur Sipil Negara) working at Kelurahan Duren Tiga who handle day-to-day document operations. ASN Staff can upload documents, search the archive, and request deletions, but cannot approve deletions or manage system configuration.

*Contrast with Admin, who has superuser privileges.*

---

## Admin

**Noun.** System administrators with full privileges. Admins can perform all ASN Staff operations plus: approve deletion requests, manage users, manage categories and classification codes, view audit logs, and edit document metadata post-archival.

*All admins are also ASN Staff in practice – they handle uploads when needed.*

---

## Applicant

**Noun.** A citizen who is the subject of a document (e.g., permit applicant, complaint submitter). Tracked via `applicantName`, `applicantNik` (national ID), and `rtRw` (neighborhood zone).

*Not all documents have applicants – internal administrative documents leave these fields blank.*

---

## Archive Year

**Noun.** The administrative year a document belongs to, stored in `Document.year`. Defaults to the document's issuance year (`date.getFullYear()`) but can be overridden by staff. Used for organizing storage folders and filtering searches.

*Distinct from the upload date (`createdAt`). Example: a document dated 2024-12-15 and uploaded on 2025-01-10 has `year: 2024`.*

---

## Archival

**Verb.** The process of permanently storing a document in the system. Completes when staff confirm metadata in Step 5 of the Upload Wizard, at which point the document becomes searchable and immutable (except by Admin edit).

*Use "archive" as the verb, not "upload" – uploading is just Step 1.*

---

## Born-Digital Document

**Noun.** A document that originates in digital format (never had a physical form). Examples: emails, digital reports, exported spreadsheets. These documents have `storageLocation: null` since there's no physical original to reference.

*Contrast with Scanned Document.*

---

## Category

**Noun.** A top-level classification for documents (e.g., "Surat Masuk", "Kepegawaian", "Keuangan"). Categories are flat (no hierarchy) and managed by Admins. Each category has a `code` and `name`.

*Categories scope Classification Codes – each category has its own set of codes.*

---

## Classification Code

**Noun.** A specific subtype within a Category (e.g., within "Kepegawaian", codes might be "Cuti", "Mutasi", "Gaji"). Managed by Admins in the Category configuration UI.

*Full reference format: `<category-code>/<classification-code>`.*

---

## Deletion Request

**Noun.** A formal request by ASN Staff to remove a document from the archive. Requires Admin approval. Includes a predefined reason (duplicate, incorrect upload, retention expired, damaged original, legal request) plus mandatory freeform justification.

*Once approved, the document is soft-deleted (`deletedAt` set, `deletionStatus: "approved"`) and excluded from searches.*

---

## Document Number

**Noun.** The official reference number from the physical document (e.g., "001/SK/2024"). Not unique in the database – multiple documents can share the same number (e.g., amendments to a letter).

*Not to be confused with the database `id` (UUID), which is globally unique.*

---

## Embedding

**Noun.** A numeric vector representation of a document's content stored using pgvector, with vector dimensions determined by the active embedding model (for example, 1024 dimensions for local `BAAI/bge-m3` or 2048 dimensions for NVIDIA Nemotron via OpenAI-compatible API). Used for semantic search.

*Embeddings are generated from the OCR text and metadata during archival. Switching to a model with a different dimension or vector space requires re-indexing existing documents.*

---

## Embedding Skipped

**Noun.** The state of a Document uploaded while Semantic Search was disabled. Marked by `Document.embeddingSkipped: true`. Such documents are invisible to Semantic Search until an admin triggers "Embed Now", which runs OCR on the stored file and generates the embedding.

---

## OCR (Optical Character Recognition)

**Noun/Verb.** The process of extracting text from scanned images or PDFs using PaddleOCR. The extracted text is stored in `ocrFullText` (complete extraction) and `ocrSnippet` (first 500 chars for preview).

*OCR confidence scores below 0.7 trigger manual review during upload.*

---

## OCR Review Step

**Noun.** Step 2.5 in the Upload Wizard, where staff verify and edit OCR-extracted text before AI metadata suggestion. Shows the document image side-by-side with editable text, highlighting low-confidence words.

*Can be skipped if OCR confidence is universally high (>0.9 across all text blocks).*

---

## Physical Archive

**Noun.** The tangible storage of paper documents in filing cabinets at Kelurahan Duren Tiga. The system augments this archive by digitizing documents, with `storageLocation` providing the physical reference (e.g., "Lemari 3, Laci 2").

*Hybrid archival model: most documents have both digital and physical forms.*

---

## Scanned Document

**Noun.** A document digitized from a physical original via the mobile camera or desktop scanner. Has a non-null `storageLocation` pointing to where the physical document is filed.

*Contrast with Born-Digital Document.*

---

## Semantic Search

**Noun.** AI-powered document search using vector similarity (cosine distance on embeddings). Finds documents by meaning rather than exact keyword match. Can be disabled system-wide by an Admin in settings; while disabled, searches cannot be performed, and documents uploaded during this period are excluded from search until re-indexed via "Embed Now".

*Pre-filtered by year/category for performance on 50k+ document datasets.*

---

## Storage Location

**Noun.** Freeform text reference to where a physical document is stored (e.g., "Ruang Arsip, Rak 5, Kotak 23"). Stored in `Document.storageLocation`. Null for born-digital documents.

*Not validated or parsed – staff type whatever reference makes sense.*

---

## Upload Job

**Noun.** A record tracking the progress of a document through the Upload Wizard (`DocumentUploadJob` table). Persists across sessions, allowing staff to resume incomplete uploads after re-login. Jobs expire after 24 hours.

*Stores intermediate state: uploaded file path, OCR text, AI-suggested metadata, current step, error messages.*

---

## Upload Wizard

**Noun.** The 5-step interface for archiving documents:
1. File selection/scan
2. OCR processing → manual OCR review
3. AI metadata suggestion
4. Metadata review/editing
5. Confirmation

*Staff can resume an incomplete wizard after re-login by clicking the "resume upload" banner.*

---

## Verification

**Noun (legacy).** The `Document.verifiedBy` field exists in the schema but is not used in the current implementation. Originally intended for a two-stage approval workflow (upload → verify), but workflow was simplified to single-stage archival.

*Ignore this field; it may be removed in a future schema cleanup.*

---

## Version

**Noun.** An integer counter incremented each time a document's metadata is edited by an Admin. Stored in `Document.version`. Starts at 1 on creation.

*File replacement is not supported – editing only changes metadata. To "update" a file, delete the old document and upload a new one.*
