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

**Verb.** The process of permanently storing a document in the system. Completes when staff confirm metadata in the Upload Wizard, at which point the Upload Job becomes a Document with status `"archived"`, searchable and immutable (except by Admin edit).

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

**Noun.** A formal request by ASN Staff to remove a document from the archive. Requires Admin approval. Includes a mandatory freeform reason. While the request is open the document is `"pending_deletion"`: hidden from the Archive and searches, but still visible to its owner and Admins.

*Once approved, the document becomes `"deleted"`: its files, OCR text, NIK and embedding are destroyed for good, and the bare record stays in the trash until an Admin runs Purge All, which removes the records of all `"deleted"` documents. The audit log keeps the proof of deletion. If the request is rejected, or the document is restored, it returns to `"active"`.*

---

## Document Owner

**Noun.** The user who archived the document, stored in `Document.uploadedById`. Only the owner or an Admin can file a Deletion Request. Empty for older documents whose uploader cannot be proven; for those only an Admin can.

*`Document.uploadedBy` is only the display name at upload time. Never use it to decide who owns a document.*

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

*Planned, not built yet: the wizard goes straight from OCR to AI metadata suggestion.*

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

## Storage Limit

**Noun.** The maximum space for files, set by an Admin in settings (default 10 GB). Documents, files pending deletion and unfinished Upload Jobs count; AI models do not. A file that would exceed the limit is refused for every user, Admins included. Files already uploaded can still be archived.

---

## Storage Location

**Noun.** Freeform text reference to where a physical document is stored (e.g., "Ruang Arsip, Rak 5, Kotak 23"). Stored in `Document.storageLocation`. Null for born-digital documents.

*Not validated or parsed – staff type whatever reference makes sense.*

---

## Upload Job

**Noun.** A record tracking the progress of a document through the Upload Wizard (`DocumentUploadJob` table). Persists across sessions, allowing staff to resume incomplete uploads after re-login. Jobs count as abandoned after 7 days without activity and are removed when an Admin runs the cleanup.

*The only memory of the wizard: uploaded file path, OCR text, AI-suggested metadata, the metadata draft typed by staff, current step, error messages.*

---

## Upload Wizard

**Noun.** The 5-step interface for archiving documents:
1. File selection/scan
2. OCR processing → manual OCR review
3. AI metadata suggestion
4. Metadata review/editing
5. Confirmation

*An incomplete wizard resumes by itself when staff open the upload page again. OCR never starts by itself: a file that was only uploaded waits in step 1 until staff click "Mulai Scanning OCR".*

---

## Verification

**Noun (legacy).** The `Document.verifiedBy` field exists in the schema but is not used in the current implementation. Originally intended for a two-stage approval workflow (upload → verify), but workflow was simplified to single-stage archival.

*Ignore this field; it may be removed in a future schema cleanup.*

---

## Version

**Noun.** A counter raised each time an Admin changes a document's metadata. Stored in `Document.version` as text: `"v1.0"` on creation, then `"v2.0"`, `"v3.0"`.

*File replacement is not supported – editing only changes metadata. To "update" a file, delete the old document and upload a new one.*
