# Product Requirements Document: E-Arsip Kelurahan Duren Tiga

**Version:** 1.0  
**Last Updated:** 2026-11-15  
**Status:** Draft for Review

---

## 1. Executive Summary

E-Arsip Kelurahan Duren Tiga is a digital archive management system for Kelurahan Duren Tiga's administrative documents. The system digitizes paper records through mobile scanning, uses AI to extract metadata and enable semantic search, and maintains a complete audit trail of all document operations. It augments the existing physical filing system by making documents searchable and accessible to authorized staff while preserving references to physical storage locations.

**Key Value Propositions:**
- **Instant retrieval**: Find documents in seconds via semantic search instead of manual filing cabinet searches
- **Reduced manual entry**: AI suggests metadata from OCR text, staff only review and confirm
- **Audit compliance**: Complete tamper-proof log of all document access and modifications
- **Mobile scanning**: Turn any staff phone into a document scanner via QR-code pairing

---

## 2. User Personas

### 2.1 ASN Staff (Primary User)
Civil servants handling day-to-day document operations.

**Responsibilities:**
- Upload and archive incoming documents
- Search for documents to fulfill citizen requests
- Request deletion of duplicate/incorrect documents

**Access Level:**
- Can upload documents, search all documents, request deletions, edit own profile
- Cannot approve deletions, manage users, manage categories, view audit logs, or edit archived metadata

**Technical Proficiency:** Basic computer literacy; comfortable with mobile phones

**Daily Usage:** 10-50 document uploads/searches per day depending on citizen traffic

---

### 2.2 Admin (System Manager)
IT-savvy staff managing system configuration and handling edge cases.

**Responsibilities:**
- All ASN Staff operations (admins also process documents when needed)
- Approve/reject deletion requests
- Manage user accounts (create, deactivate, reset passwords)
- Configure categories and classification codes
- View and export audit logs
- Edit metadata on archived documents (error correction)

**Access Level:** Full system access (superuser)

**Technical Proficiency:** Intermediate to advanced

**Daily Usage:** Administrative tasks as needed; document operations when staffing requires

---

## 3. Core Features

### 3.1 Document Upload Wizard (5-Step Archival Process)

**Purpose:** Guide staff through digitizing and cataloging a document with AI assistance.

#### Step 1: File Selection
- **Input Methods:**
  - Desktop: File picker (PDF, DOCX, XLSX, PNG, JPG, WEBP)
  - Mobile: QR code scan → camera capture on staff phone
- **File Constraints:**
  - Max size: 50MB per file
  - Single file only (multi-file documents must be merged into one PDF beforehand)
- **Thumbnail Generation:** Create first-page preview (400px width JPEG) during upload
- **Output:** Create `DocumentUploadJob` with status "processing_ocr"

#### Step 2: OCR Processing → Manual Review
- **Automatic Phase:**
  - Route file to Python OCR microservice
  - For PDFs: Extract text with PyMuPDF, use PaddleOCR on scanned pages
  - For images: PaddleOCR directly (Indonesian language model)
  - For Office docs: python-docx / openpyxl text extraction
  - Store result in `DocumentUploadJob.extractedText` with confidence scores
  
- **Manual Review Phase (OCR Review Step):**
  - **Trigger:** Always show review UI (staff can skip if confidence is universally >0.9)
  - **UI Layout:** Side-by-side view
    - Left: Document image/first page preview
    - Right: Editable textarea with OCR text
    - Low-confidence words (<0.7) highlighted in yellow
  - **Actions:**
    - Staff edit typos/missing text
    - Click "Confirm OCR" → save edited text to `extractedText`, proceed to Step 3
    - Click "OCR Failed / Skip" → only if OCR is completely unusable
  
- **OCR Failure Handling:**
  - If OCR crashes or returns empty text:
    - Show warning: "OCR failed. Documents require text for semantic search. Please type the document content manually or upload a clearer image."
    - Block upload unless staff manually enters document content into a text field
  
- **Output:** Update job with `extractedText` (reviewed/edited OCR) and status "processing_ai"

#### Step 3: AI Metadata Suggestion
- **Process:**
  - Send `extractedText` to OpenRouter LLM (NVIDIA Nemotron Ultra)
  - Prompt: "Extract from this document: title, documentNumber, category, classificationCode, date, applicantName (if any), applicantNik (if any), rtRw (if any), description, tags[]"
  - Store suggestions in `DocumentUploadJob.suggestedMetadata` as JSON
  
- **Timeout Handling:** 30-second timeout; if LLM doesn't respond, show "AI suggestion unavailable, please enter metadata manually" and skip to Step 4 with empty suggestions
  
- **Output:** Update job with `suggestedMetadata` and status "awaiting_metadata_review"

#### Step 4: Metadata Review & Editing
- **UI:** Form pre-filled with AI suggestions, all fields editable
- **Fields:**
  - **Required:** title, category, classificationCode, year, date
  - **Optional:** documentNumber, applicantName, applicantNik, rtRw, storageLocation, description, tags
  
- **Validation:**
  - Year: Integer 1900-2099, defaults to `date.getFullYear()` but editable
  - Date: ISO date format, must be in the past or today
  - Tags: Autocomplete from existing tags in DB, allow freeform new tags
  - Storage Location: Freeform text (e.g., "Lemari 3, Laci 2, Folder 12")
  
- **Autocomplete Helpers:**
  - Tags: Query `Document.tags` (flattened, distinct) as user types
  - Document Number: Suggest recent format patterns (e.g., "001/SK/2024")
  
- **Output:** Save to `DocumentUploadJob.finalMetadata` and status "pending_confirmation"

#### Step 5: Confirmation
- **UI:** Read-only summary of all metadata + document thumbnail
- **Actions:**
  - "Archive Document" → proceed to archival
  - "Go Back" → return to Step 4 for edits
  
- **Archival Process:**
  1. Generate embedding from `extractedText` via OpenRouter Embeddings API (2048-dim vector)
  2. Move file from `uploads/temp/` to `storage/documents/<year>/`
  3. Create `Document` record with all metadata + embedding
  4. Mark `DocumentUploadJob` as status "completed"
  5. Log to `AuditLog` (action: "document_upload", userId, documentId)
  6. Show success message with document ID
  
- **Error Handling:** If embedding generation fails, retry once; if still fails, save document without embedding and flag for manual re-indexing (admin task)

#### Session Persistence
- If staff's session expires mid-wizard, they can resume after re-login
- On login, check for incomplete `DocumentUploadJob` (status not "completed" or "failed") < 24 hours old
- Show banner: "You have an incomplete upload. [Resume] [Discard]"
- Jobs older than 24 hours are auto-marked "expired" by nightly cleanup

---

### 3.2 Semantic Search

**Purpose:** Find documents by meaning, not just keywords.

#### Search Interface (`/search`)
- **Query Input:** Single text field (e.g., "surat izin usaha 2024")
- **Filters (Optional):**
  - Category: Multi-select dropdown
  - Year: Range slider (min year in DB to current year)
  - Similarity Threshold: Slider 0.5-1.0 (default: 0.7)
  
- **Search Button:** "Search Archive"

#### Search Process
1. Generate embedding for query text (same model as document embeddings)
2. Pre-filter: Apply category/year filters to narrow search space (performance optimization)
3. Vector similarity: Cosine distance on `Document.embedding` using pgvector
4. Filter: Only return results above similarity threshold
5. Rank: Order by similarity score (descending)
6. Limit: Return top 50 results

#### Search Results
- **Card Layout:** Grid of document cards, each showing:
  - Thumbnail image
  - Title
  - Document Number
  - Category / Classification Code
  - Year & Date
  - Similarity score (percentage, e.g., "89% match")
  - OCR snippet (first 200 chars)
  
- **Actions per Card:**
  - Click card → navigate to `/documents/[id]` (detail view)
  
#### Detail View (`/documents/[id]`)
- **Layout:**
  - Left: Full metadata (read-only for ASN Staff, editable for Admins)
  - Right: Document preview (image embed or PDF viewer)
  
- **Actions:**
  - "Download" → serve file from `fileUrl`
  - "Request Deletion" (ASN only) → open deletion request modal
  - "Edit Metadata" (Admin only) → switch to edit mode
  
- **Metadata Display:**
  - All fields from `Document` table
  - Upload history: uploadedBy (username), createdAt, version
  - Physical reference: storageLocation (if not null)
  - OCR quality: ocrConfidence score
  
#### Audit Logging
- Log every search query (userId, query text, filters, result count, timestamp)
- Log every document view (userId, documentId, timestamp)

#### Performance Requirements
- Search response time: <2 seconds for datasets up to 50k documents
- Optimization: pgvector HNSW index on `Document.embedding`
- Pre-filtering reduces vector search space from 50k to ~2-5k documents

---

### 3.3 Document Deletion Workflow

**Purpose:** Controlled removal of documents with admin oversight.

#### Requesting Deletion (ASN Staff)
1. Navigate to document detail page
2. Click "Request Deletion"
3. Modal appears with:
   - **Reason Dropdown:** (required)
     - Duplicate document
     - Incorrect upload (wrong file/metadata)
     - Retention period expired
     - Damaged physical original
     - Legal/court request
   - **Justification Field:** (required, min 20 chars, freeform text explaining the reason)
   
4. Click "Submit Request" → create `DocumentDeletionRequest` record
   - Link to documentId, requesterId (current user)
   - Status: "pending"
   - Log to AuditLog
   
5. Show success: "Deletion request submitted. An admin will review it."

#### Reviewing Requests (Admin)
1. Navigate to `/admin/deletion-requests`
2. See list of pending requests with:
   - Document title + thumbnail
   - Requested by (username)
   - Reason + justification
   - Request date
   
3. Click request → modal with full document details + request info
4. Actions:
   - **Approve:** 
     - Soft-delete document (set `deletedAt`, `deletedBy`, `deleteReason`, `deletionStatus: "approved"`)
     - Null out file paths (`fileUrl`, `thumbnailUrl`, `storagePath` → null)
     - Keep record in DB for audit (don't physically delete row)
     - Update request status to "approved", set `reviewedBy`, `reviewedAt`
     - Log to AuditLog (action: "document_deletion_approved")
     - Show admin: "Document deleted. Physical document in <storageLocation> must be disposed of manually."
   
   - **Reject:**
     - Update request status to "rejected", add admin comment (freeform)
     - Document remains active
     - Log to AuditLog (action: "document_deletion_rejected")

#### Soft-Deleted Document Behavior
- Excluded from all searches
- Not visible in `/documents` browse list
- Detail page shows "This document has been deleted" banner
- Admins can view deleted documents at `/admin/deleted-documents` (read-only, for audit purposes)
- Physical file remains in `storage/documents/<year>/` (manual cleanup is admin's responsibility; not automated to prevent accidental data loss)

---

### 3.4 Mobile Camera Scanning

**Purpose:** Let staff scan documents using their phone camera without installing an app.

#### Setup (One-Time per Session)
1. ASN Staff on desktop goes to `/upload` (Step 1)
2. Click "Scan with Phone Camera"
3. Desktop shows:
   - QR code
   - Instructions: "Scan this code with your phone camera"
   - Text below: "Your phone must be on the same Wi-Fi as this computer"
   
4. QR code contains URL: `https://<lan-ip>:3000/scan/<session-id>`

#### Phone Scanning Flow
1. Staff scans QR with phone camera → opens URL in mobile browser
2. Phone page requests camera permission
3. Show camera viewfinder with:
   - Capture button
   - Auto-crop guidelines (future enhancement: auto-detect document edges)
   
4. Staff positions document, clicks "Capture"
5. Image uploads to OCR microservice endpoint: `/scan/upload/<session-id>`
6. Server stores image in memory (10-minute expiration per session)

#### Desktop Polling & Processing
1. Desktop polls `/api/scan/session/<session-id>` every 2 seconds
2. When image arrives:
   - Show preview: "Image received from phone. Process this image?"
   - Actions: "Use This Image" | "Retake"
   
3. On "Use This Image":
   - Trigger OCR processing: `/scan/process/<session-id>` (crops, enhances, OCR)
   - Desktop receives processed file bytes + OCR text
   - Wizard proceeds to Step 2 (OCR Review)

#### Limitations & Workarounds
- **Same Wi-Fi required:** LAN IP is not routable outside the office network
  - Workaround for remote staff: Use ngrok tunnel (manual setup, not documented in UI)
  
- **HTTPS required for camera access:** Mobile browsers block camera on HTTP
  - Production deployment must use SSL certificate
  - Development: Accept self-signed cert warning
  
- **Session expiration:** Scan sessions expire after 10 minutes of inactivity
  - Staff must rescan QR if it expires

#### Image Enhancement (Automatic)
- Adaptive thresholding (convert to black/white for better OCR)
- Noise reduction (Gaussian blur → bilateral filter)
- Deskew (detect text orientation, rotate if needed)
- Configurable: Can disable aggressive enhancement if it damages text

---

### 3.5 Admin Portal

**Purpose:** System management and oversight for admins.

#### User Management (`/admin/users`)
- **List View:** Table of all users (admins + ASN staff)
  - Columns: Username, Full Name, NIP, Role, Department, Status (active/inactive), Last Login
  
- **Actions:**
  - **Create User:** Form with fields (username, password, role, NIP, email, phone, department)
  - **Edit User:** Update profile, change role, reset password
  - **Deactivate User:** Set `active: false` (blocks login, preserves audit trail)
  - Never delete users (audit compliance)

#### Category Management (`/admin/categories`)
- **List View:** Table of categories with code, name, description
  - Each row expandable to show classification codes
  
- **Actions:**
  - **Add Category:** Form with code (unique), name, description
  - **Edit Category:** Auto-migrates all documents using it (updates `Document.category`)
  - **Delete Category:** Blocked if any document references it (show count + error)
  - **Add Classification Code:** Under a category, add code + name
  - **Edit Classification Code:** Auto-migrates documents
  - **Delete Code:** Blocked if documents reference it

#### Deletion Request Approval (`/admin/deletion-requests`)
- See §3.3 Reviewing Requests (Admin)

#### Audit Log Viewer (`/admin/audit-logs`)
- **List View:** Paginated table (50 logs per page, reverse chronological)
  - Columns: Timestamp, User, Role, Action, Target Resource, Status, IP Address
  
- **Filters:**
  - Date range picker
  - User dropdown (all users)
  - Action type dropdown (upload, search, view, edit, delete, login, etc.)
  - Status: success | failure
  
- **Actions:**
  - **View Details:** Expand row to show full `details` JSON
  - **Export:** Download filtered logs as CSV (all pages, not just current)
  
- **Read-Only:** No edit or delete (except automated 1-year purge)

#### System Statistics Dashboard (`/admin`)
- **Metrics Cards:**
  - Total documents
  - Documents uploaded this month
  - Active users
  - Pending deletion requests
  - Storage used (GB)
  
- **Charts:**
  - Documents per month (bar chart, last 12 months)
  - Documents per category (pie chart)
  - Search activity (line chart, last 30 days)

---

## 4. Non-Functional Requirements

### 4.1 Performance
- **Search Response Time:** <2 seconds for 50k documents (with pgvector HNSW index + pre-filtering)
- **Upload Processing Time:** 
  - OCR: <10 seconds per document (single-page image)
  - AI Metadata Suggestion: <5 seconds
  - Total wizard time: <2 minutes (excluding staff review time)
  
- **Concurrent Users:** Support 20 simultaneous active users without degradation
- **Database Growth:** Plan for 50k documents over 5 years (~10k/year)

### 4.2 Security
- **Authentication:** Cookie-based sessions (`earsip_session`) with SHA256 password hashing
- **Session Timeout:** 8 hours of inactivity (configurable in `Setting` table)
- **Password Policy:** Min 8 characters, enforce on user creation (no complexity requirements for v1)
- **Role-Based Access Control:** Middleware enforces ASN vs Admin permissions on all routes
- **Audit Logging:** Exhaustive logging (see §4.6)
- **File Upload Security:** Validate file extensions, reject executable formats (.exe, .sh, .bat)
- **API Protection:** CSRF tokens on all POST/PUT/DELETE endpoints (Next.js built-in)

### 4.3 Reliability
- **Uptime Target:** 99% (acceptable for internal office system; ~7 hours downtime/month)
- **Backup Strategy:**
  - Database: Daily PostgreSQL dump to `storage/backups/` (retained 30 days)
  - Files: Weekly rsync of `storage/documents/` to external drive (manual, admin responsibility)
  
- **Disaster Recovery:**
  - RTO (Recovery Time Objective): 4 hours (restore from previous day's backup)
  - RPO (Recovery Point Objective): 24 hours (max data loss = one day of uploads)

### 4.4 Scalability
- **Vertical Scaling:** Single-server deployment, scale up CPU/RAM as needed
- **Database:** PostgreSQL with pgvector; tune `work_mem` and `shared_buffers` for vector search performance
- **File Storage:** Local filesystem; monitor disk usage, expand when >80% full
- **No Horizontal Scaling:** Not required for 50k documents / 20 users

### 4.5 Usability
- **Language:** Indonesian (UI text, error messages, documentation)
- **Responsive Design:** Desktop-first (1920x1080), functional on tablets (768px), mobile optimized for scan workflow only
- **Accessibility:** Basic WCAG 2.1 Level A compliance (keyboard navigation, alt text on images, semantic HTML)
- **Help Text:** Contextual tooltips on complex fields (e.g., "Storage Location: Where is the physical document filed? Example: Lemari 3, Laci 2")

### 4.6 Audit Compliance
- **Logged Actions:**
  - User: Login, logout, password change, profile edit
  - Document: Upload, view, edit metadata, download, deletion request, deletion approval
  - Search: Every query (text + filters + result count)
  - Admin: User creation/deactivation, category changes, audit log export
  
- **Log Fields:** userId, userName, role, ipAddress, actionType, actionName, targetResource (documentId/userId/etc), details (JSON), status (success/failure), timestamp
- **Retention:** 1 year in database, then auto-purged to monthly JSON files in `storage/audit-archive/<YYYY-MM>.json`
- **Purge Schedule:** Nightly cron job at 00:00 server time
- **Tamper Resistance:** `AuditLog` table has no update/delete operations (only INSERT), except automated purge

### 4.7 Data Integrity
- **Database Constraints:**
  - `User.identifier` (username): unique, not null
  - `Document.id`: UUID primary key
  - No unique constraint on `documentNumber` (duplicates allowed)
  
- **Soft Deletes:** `Document.deletedAt` marks deleted documents; never physically delete rows (audit trail)
- **User Deactivation:** Set `User.active: false`; never delete users (preserves audit trail)
- **Foreign Key Cascades:**
  - `Session.userId` → CASCADE on user delete (sessions expire when user deactivated)
  - `Document.uploadedBy` → no cascade (nullify on user delete? Or block delete? → **Decision: Block delete, users can only be deactivated**)

---

## 5. Technical Architecture

### 5.1 Technology Stack

**Frontend:**
- Next.js 16.0.10 (App Router, React 19.2.0)
- TypeScript 5
- Tailwind CSS 4.1.9 + Radix UI + shadcn/ui components
- React Hook Form + Zod validation
- next-themes (light/dark mode)

**Backend:**
- Next.js API Routes (Node.js runtime)
- PostgreSQL 15+ with pgvector extension
- Prisma 6.19.1 (ORM)
- Cookie-based session auth (SHA256 password hashing)

**AI Services:**
- LLM: OpenRouter API → NVIDIA Nemotron Ultra 550B (metadata extraction)
- Embeddings: OpenRouter Embeddings API → NVIDIA Nemotron Embed 1B (2048-dim vectors)
- Future: Provider-agnostic abstraction layer (post-launch)

**OCR Microservice:**
- Python 3.11+
- Flask HTTP server (port 8765)
- PaddleOCR (Indonesian language model)
- PyMuPDF (PDF text extraction)
- python-docx, openpyxl (Office file extraction)
- Pillow, OpenCV (image preprocessing)

**File Storage:**
- Local filesystem: `storage/documents/<year>/`
- Thumbnails: `storage/documents/<year>/thumb_<filename>.jpg`
- Temporary uploads: `uploads/temp/`

**Deployment:**
- Single-server deployment (Ubuntu 22.04 LTS recommended)
- PM2 for process management (Next.js dev server + Python OCR service)
- Nginx reverse proxy (SSL termination, serves on port 443)
- PostgreSQL on same server (or separate DB server if scaling needed)

### 5.2 Database Schema (Key Tables)

**User**
```prisma
id, identifier (username), passwordHash, role (admin|pegawai), 
nip, fullName, email, phone, department, active, lastLogin, 
createdAt, updatedAt
```

**Document**
```prisma
id (UUID), title, documentNumber, category, classificationCode, 
year, date, fileType, fileSize, fileUrl, storagePath, thumbnailUrl, thumbnailPath,
ocrFullText, ocrSnippet, ocrConfidence, ocrEngine, embedding (vector 2048),
applicantName, applicantNik, rtRw, storageLocation, description, tags[],
uploadedBy (FK User), verifiedBy (unused), version, status, deletionStatus,
deletedAt, deletedBy, deleteReason,
createdAt, updatedAt
```

**DocumentUploadJob**
```prisma
id (UUID), status, currentStep, progress, 
filePath, extractedText, suggestedMetadata (JSON), finalMetadata (JSON),
errorMessage, expiresAt, createdAt, updatedAt
```

**Category & CategoryClassificationCode**
```prisma
Category: id, code (unique), name, description
CategoryClassificationCode: id, categoryId (FK), code, name
```

**DocumentDeletionRequest**
```prisma
id (UUID), documentId (FK), requesterId (FK User), 
reason (enum), justification, status (pending|approved|rejected),
reviewedBy (FK User), reviewedAt, adminComment,
createdAt, updatedAt
```

**AuditLog**
```prisma
id (UUID), userId, userName, role, ipAddress, 
actionType, actionName, targetResource, details (JSON), status,
createdAt (timestamp, indexed)
```

**Session**
```prisma
id, userId (FK User), token (unique, indexed), expiresAt, createdAt
```

**Setting**
```prisma
key (unique), value (JSON)
```

### 5.3 API Endpoints (Key Routes)

**Authentication:**
- `POST /api/auth/login` → create session, set cookie
- `POST /api/auth/logout` → invalidate session
- `GET /api/auth/me` → current user info

**Documents:**
- `POST /api/upload-jobs` → create upload job, return jobId
- `GET /api/upload-jobs/[id]` → poll job status
- `PATCH /api/upload-jobs/[id]/ocr-review` → save reviewed OCR text
- `POST /api/upload-jobs/[id]/confirm` → complete archival (create Document)
- `GET /api/documents` → list/search documents (with filters)
- `GET /api/documents/[id]` → document details
- `PATCH /api/documents/[id]` → edit metadata (admin only)
- `GET /api/files/[filename]` → serve file from storage

**Search:**
- `POST /api/search` → semantic search (body: { query, category?, year?, threshold? })

**Deletion:**
- `POST /api/deletion-requests` → create deletion request
- `GET /api/admin/deletion-requests` → list pending (admin)
- `PATCH /api/admin/deletion-requests/[id]/approve` → approve (admin)
- `PATCH /api/admin/deletion-requests/[id]/reject` → reject (admin)

**Admin:**
- `GET /api/admin/users` → list users
- `POST /api/admin/users` → create user
- `PATCH /api/admin/users/[id]` → edit/deactivate user
- `GET /api/admin/categories` → list categories + codes
- `POST /api/admin/categories` → create category
- `PATCH /api/admin/categories/[id]` → edit category (auto-migrate docs)
- `DELETE /api/admin/categories/[id]` → delete if no docs reference it
- `GET /api/admin/audit-logs` → list/filter logs
- `GET /api/admin/audit-logs/export` → download CSV

**OCR Microservice:**
- `POST http://localhost:8765/extract` → extract text from file
- `POST http://localhost:8765/thumbnail` → generate thumbnail
- `POST http://localhost:8765/scan/session` → create scan session
- `GET http://localhost:8765/scan/session/[id]` → poll scan status
- `POST http://localhost:8765/scan/upload/[id]` → phone uploads image
- `POST http://localhost:8765/scan/process/[id]` → crop + OCR image

### 5.4 External Dependencies

**Required Services:**
- OpenRouter API (AI_API_KEY environment variable)
  - Endpoint: `https://openrouter.ai/api/v1`
  - Models: `nvidia/nemotron-3-ultra-550b-a55b:free` (LLM), `nvidia/nemotron-3-embed-1b:free` (embeddings)
  
**Optional Services:**
- QR Code Generation API (for mobile scan feature; currently using external API, consider self-hosted library)

**Python Dependencies:** See `python/requirements.txt`
- PaddleOCR, PaddlePaddle, PyMuPDF, python-docx, openpyxl, Pillow, OpenCV, Flask

---

## 6. Data Flow Diagrams

### 6.1 Upload Wizard Flow

```
[Staff] → Select File → [Next.js Upload API]
                              ↓
                    Create DocumentUploadJob
                              ↓
                    [Python OCR Service] → Extract Text
                              ↓
           Update Job: extractedText, status="awaiting_review"
                              ↓
        [Staff] → Review/Edit OCR Text → Confirm
                              ↓
           Update Job: extractedText (edited), status="processing_ai"
                              ↓
             [OpenRouter LLM] → Suggest Metadata
                              ↓
           Update Job: suggestedMetadata, status="awaiting_metadata_review"
                              ↓
        [Staff] → Review/Edit Metadata → Confirm
                              ↓
           Update Job: finalMetadata, status="pending_confirmation"
                              ↓
        [Staff] → Click "Archive Document"
                              ↓
    [OpenRouter Embeddings] → Generate Vector (2048-dim)
                              ↓
          Move File: uploads/temp/ → storage/documents/<year>/
                              ↓
             Create Document Record in PostgreSQL
                              ↓
          Update Job: status="completed"
                              ↓
                  Log to AuditLog
                              ↓
               Show Success Message
```

### 6.2 Semantic Search Flow

```
[Staff] → Enter Query + Filters → [Next.js Search API]
                                         ↓
                      [OpenRouter Embeddings] → Generate Query Vector
                                         ↓
                      [PostgreSQL + pgvector]
                        - Pre-filter by category/year (WHERE clause)
                        - Vector similarity (cosine distance on embedding)
                        - Filter by threshold
                        - Order by similarity DESC
                        - LIMIT 50
                                         ↓
                      Return Matched Documents
                                         ↓
                         Log to AuditLog
                                         ↓
              [Next.js] → Render Search Results UI
                                         ↓
             [Staff] → Click Document → Detail View
                                         ↓
                         Log to AuditLog (document_view)
```

### 6.3 Deletion Workflow Flow

```
[ASN Staff] → Request Deletion → [Next.js API]
                                      ↓
                      Create DocumentDeletionRequest (status="pending")
                                      ↓
                         Log to AuditLog
                                      ↓
                   Notify Admin (via UI badge)
                                      ↓
[Admin] → View Request → Review Details → Approve/Reject
                                      ↓
                         ┌─────────────────┐
                         ↓                 ↓
                    Approve              Reject
                         ↓                 ↓
          Soft-delete Document      Update Request
          (set deletedAt,            (status="rejected",
           deletionStatus="approved", adminComment)
           null file paths)              ↓
                  ↓               Log to AuditLog
          Update Request               ↓
          (status="approved")    Notify Requester
                  ↓
          Log to AuditLog
                  ↓
          Notify Requester
```

---

## 7. MVP Scope (Version 1.0)

**In Scope:**
- ✅ Upload Wizard (5 steps) with OCR Review Step
- ✅ PaddleOCR integration (Indonesian)
- ✅ AI metadata suggestion (OpenRouter/Nemotron)
- ✅ Semantic search with vector similarity
- ✅ Document detail view & download
- ✅ Mobile camera scanning (QR code + LAN)
- ✅ Admin portal (users, categories, deletion approval, audit logs)
- ✅ Audit logging (1-year retention, auto-purge)
- ✅ Thumbnail generation (first-page preview)
- ✅ Year-based file storage organization
- ✅ Session persistence for incomplete uploads (24-hour expiration)

**Out of Scope (Future Enhancements):**
- ❌ Document attachments (multi-file documents)
- ❌ Document versioning (file replacement)
- ❌ Advanced duplicate detection (AI-based similarity during upload)
- ❌ Bulk operations (bulk download, bulk reclassification)
- ❌ Export search results to CSV
- ❌ Department-level access control (all documents visible to all ASN)
- ❌ Category hierarchy (flat list only for v1)
- ❌ Provider-agnostic AI abstraction (hardcoded OpenRouter for v1)
- ❌ Auto-crop document edges in mobile scan (manual positioning only)
- ❌ Email notifications (deletion request approved/rejected)
- ❌ Advanced reporting (custom charts, trend analysis)
- ❌ Public citizen portal (all users are internal staff)

**Known Issues (To Fix Before Launch):**
1. Hydration bug on Upload Wizard page refresh (see `docs/todo.md`)
2. OCR/AI processing state recovery on wizard refresh
3. Classification code editing broken on `/admin/categories`
4. Camera auto-crop feature needed

---

## 8. Success Metrics

### 8.1 Adoption Metrics
- **User Adoption Rate:** 80% of ASN staff actively using the system within 3 months of launch
- **Daily Active Users:** Average 10+ ASN staff per day
- **Documents Uploaded:** 500+ documents in first month, 2000+/year target

### 8.2 Efficiency Metrics
- **Search Time Reduction:** Average document retrieval time <30 seconds (vs. 10+ minutes with manual filing cabinet search)
- **Metadata Entry Time:** Average 2 minutes per document (with AI assistance vs. 5+ minutes manual entry)
- **OCR Accuracy:** 85%+ of documents require minimal (<5 edits) OCR corrections

### 8.3 System Health Metrics
- **Uptime:** 99%+ (7 hours downtime/month max)
- **Search Performance:** 95% of searches return in <2 seconds
- **Error Rate:** <1% of uploads fail (OCR/AI errors)

### 8.4 Audit Compliance Metrics
- **Audit Log Completeness:** 100% of document operations logged
- **Deletion Approval Time:** Average <24 hours from request to admin decision
- **Backup Success Rate:** 100% of daily database backups completed

---

## 9. Risks & Mitigations

### 9.1 Technical Risks

**Risk: OpenRouter API Downtime**
- **Impact:** Cannot generate embeddings or metadata suggestions
- **Mitigation:** 
  - Retry logic with exponential backoff (3 attempts)
  - Fallback: Allow staff to manually enter metadata and save document without embedding
  - Long-term: Implement local LLM option (Ollama) as fallback

**Risk: OCR Quality Poor for Handwritten Documents**
- **Impact:** Staff waste time correcting OCR errors
- **Mitigation:**
  - Manual OCR Review Step catches errors before archival
  - Staff can skip OCR and manually type content
  - Future: Train custom PaddleOCR model on Indonesian handwriting

**Risk: pgvector Performance Degrades at Scale**
- **Impact:** Search becomes slow (>5 seconds)
- **Mitigation:**
  - Pre-filtering by year/category reduces search space
  - HNSW index on `Document.embedding` (already planned)
  - Monitor query times, tune PostgreSQL parameters (`work_mem`, `shared_buffers`)

### 9.2 Operational Risks

**Risk: Staff Resistance to New System**
- **Impact:** Low adoption, continued reliance on paper filing
- **Mitigation:**
  - Hands-on training sessions (2 hours per staff member)
  - Quick-reference guide (printed, Indonesian)
  - Designate "super users" (early adopters) to assist peers
  - Gradual rollout: Pilot with one department, expand after feedback

**Risk: Data Loss (File Corruption, Accidental Deletion)**
- **Impact:** Irretrievable loss of archived documents
- **Mitigation:**
  - Daily database backups (30-day retention)
  - Weekly file storage backups (external drive, admin responsibility)
  - Soft-delete on documents (physical files remain on disk)
  - Admin approval required for deletions (prevents accidental removal)

**Risk: Network Outage (Office Wi-Fi Down)**
- **Impact:** Mobile scanning doesn't work (QR code + LAN dependency)
- **Mitigation:**
  - Staff can upload files via desktop if Wi-Fi is down
  - Document in training: "Mobile scanning requires Wi-Fi"
  - Future: Offline-first PWA (staff can scan, uploads queue until online)

### 9.3 Security Risks

**Risk: Unauthorized Access to Sensitive Documents**
- **Impact:** Breach of citizen privacy (e.g., NIK exposure)
- **Mitigation:**
  - Strong password policy (min 8 chars, enforced on user creation)
  - Session timeout after 8 hours inactivity
  - Audit logging tracks all document access (deter misuse)
  - Future: Category-based ACL for sensitive documents

**Risk: Session Hijacking (Cookie Theft)**
- **Impact:** Attacker gains access as legitimate user
- **Mitigation:**
  - HTTPS only (secure cookie flag)
  - HttpOnly cookie (prevents JavaScript access)
  - Session expiration (8 hours)
  - IP address logged in audit (detect anomalies)

---

## 10. Future Roadmap (Post-v1)

### Phase 2 (Q1 2027)
- Document attachments (multi-file support)
- Advanced duplicate detection (AI similarity check during upload)
- Email notifications (deletion requests, admin alerts)
- Auto-crop document edges in mobile scan

### Phase 3 (Q2 2027)
- Provider-agnostic AI abstraction (support OpenAI, Anthropic, local models)
- Department-level access control (restrict document visibility by department)
- Bulk operations (download multiple documents as ZIP)
- Export search results to CSV

### Phase 4 (Q3 2027)
- Category hierarchy (nested categories)
- Document versioning (file replacement with history)
- Advanced reporting dashboard (custom charts, trend analysis)
- Public citizen portal (read-only access to certain documents)

### Phase 5 (Q4 2027)
- Offline-first PWA (mobile app for scanning, uploads queue until online)
- Integration with e-government systems (SIAK, SIPD)
- Blockchain audit trail (immutable log verification)

---

## 11. Glossary

See `GLOSSARY.md` for complete domain terminology.

**Key Terms:**
- **ASN Staff:** Civil servants who upload/search documents (standard users)
- **Admin:** Superusers who manage system configuration and approve deletions
- **Archive Year:** The administrative year a document belongs to (`Document.year`)
- **Archival:** The process of permanently storing a document (completing Upload Wizard)
- **Born-Digital Document:** A document that never had a physical form (no `storageLocation`)
- **Embedding:** 2048-dimensional vector for semantic search (stored in `Document.embedding`)
- **OCR Review Step:** Manual verification/editing of OCR text before AI metadata suggestion
- **Scanned Document:** A digitized physical document (has non-null `storageLocation`)
- **Semantic Search:** AI-powered search using vector similarity (meaning-based, not keyword-based)
- **Storage Location:** Freeform text reference to physical filing location (e.g., "Lemari 3, Laci 2")
- **Upload Job:** A record tracking wizard progress (`DocumentUploadJob` table)

---

## 12. Appendices

### Appendix A: Environment Variables

**Next.js (.env):**
```
DATABASE_URL="postgresql://user:pass@localhost:5432/arsip_digital"
AI_API_KEY="sk-or-v1-..."
AI_API_BASE_URL="https://openrouter.ai/api/v1"
OCR_SERVICE_URL="http://localhost:8765"
SESSION_SECRET="<random-64-char-hex>"
```

**Python OCR Service:**
```
OCR_SERVICE_PORT=8765
OCR_LANG="id"
OCR_MAX_PAGES=10
```

### Appendix B: File Storage Structure

```
storage/
├── documents/
│   ├── 2024/
│   │   ├── <uuid>.pdf
│   │   ├── thumb_<uuid>.jpg
│   │   └── ...
│   ├── 2025/
│   │   └── ...
│   └── ...
├── audit-archive/
│   ├── 2025-11.json
│   ├── 2025-12.json
│   └── ...
└── backups/
    ├── arsip_digital_2026-11-14.sql
    ├── arsip_digital_2026-11-15.sql
    └── ...
```

### Appendix C: Deletion Reason Enum

```typescript
enum DeletionReason {
  DUPLICATE = "duplicate",
  INCORRECT_UPLOAD = "incorrect_upload",
  RETENTION_EXPIRED = "retention_expired",
  DAMAGED_ORIGINAL = "damaged_original",
  LEGAL_REQUEST = "legal_request"
}
```

### Appendix D: Audit Action Types

```typescript
enum AuditActionType {
  // Auth
  LOGIN = "auth_login",
  LOGOUT = "auth_logout",
  PASSWORD_CHANGE = "auth_password_change",
  
  // Documents
  DOCUMENT_UPLOAD = "document_upload",
  DOCUMENT_VIEW = "document_view",
  DOCUMENT_DOWNLOAD = "document_download",
  DOCUMENT_EDIT = "document_edit_metadata",
  DOCUMENT_DELETION_REQUEST = "document_deletion_request",
  DOCUMENT_DELETION_APPROVED = "document_deletion_approved",
  DOCUMENT_DELETION_REJECTED = "document_deletion_rejected",
  
  // Search
  SEARCH_QUERY = "search_query",
  
  // Admin
  USER_CREATE = "admin_user_create",
  USER_EDIT = "admin_user_edit",
  USER_DEACTIVATE = "admin_user_deactivate",
  CATEGORY_CREATE = "admin_category_create",
  CATEGORY_EDIT = "admin_category_edit",
  CATEGORY_DELETE = "admin_category_delete",
  AUDIT_LOG_EXPORT = "admin_audit_log_export"
}
```

---

**Document History:**
- 2026-11-15: v1.0 Initial draft (grilling session with user)

**Approvals:**
- [ ] Kelurahan Duren Tiga Head
- [ ] IT Coordinator
- [ ] ASN Staff Representative (user testing)

**Next Steps:**
1. Technical review with development team
2. Cost estimate for OpenRouter API usage (based on 10k uploads/year)
3. Pilot deployment plan (1 department, 2-week trial)
4. Training material creation (user guide, video tutorials)
