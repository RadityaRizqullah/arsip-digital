# (USE LOCAL LLM AND EMBEDDING MODEL FOR FULL PRIVACY)

# Arsip Digital

Document management system with OCR, semantic search, AI field suggestions, and document scanning. Built with Next.js 16 + PostgreSQL + a Python OCR microservice (PaddleOCR).

---

## Prerequisites

Install these before running setup:

| Tool | Version | Notes |
|---|---|---|
| [Git](https://git-scm.com/) | any | Clone the repository |
| [Python](https://python.org/downloads) | **3.12** | Must be available on PATH |
| [Node.js](https://nodejs.org) | 18+ | Includes npm |
| [PostgreSQL](https://www.postgresql.org/download/) | 14+ | Requires the **pgvector** extension |
| NVIDIA GPU + CUDA | optional | PaddleOCR runs on CPU if unavailable |

> **pgvector setup**
>
> Before enabling the pgvector extension in PostgreSQL, follow the official installation instructions:
>
> **[pgvector – Official GitHub Repository](https://github.com/pgvector/pgvector)**
>
> Once pgvector is successfully installed and available in your PostgreSQL instance, execute the following SQL command in `psql`:
>
> ```sql
> CREATE EXTENSION IF NOT EXISTS vector;
> ```

`pnpm` is **automatically installed** by the setup process if it is missing.

---


## Quick Start (Windows)

```bat
git clone https://github.com/RadityaRizqullah/arsip-digital.git
cd arsip-digital
.\setup.bat
```

That's it. `setup.bat` will:

1. Check Python 3.12 and Node.js are present
2. Auto-install `pnpm` if missing
3. Copy `.env.example` → `.env` (skipped if `.env` already exists)
4. Install Node.js dependencies (`pnpm install`)
5. Run Prisma migrations and seed initial test accounts (`admin` and `asn`)
6. Create Python venv at `.venv-ocr/`
7. Install all Python dependencies (see below)
8. Detect NVIDIA GPU → install `paddlepaddle-gpu` or fall back to CPU `paddlepaddle`
9. Open two terminal windows: **OCR Backend** and **Next.js Frontend**

On re-run, existing installs are skipped — only missing pieces are added.

---

## Environment Variables

After first run, open `.env` and configure:

### Required

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:password@localhost:5432/arsip_digital` |
| `AI_API_KEY` | LLM provider API key (or set it in Settings → AI Suggest) | `sk-or-v1-...` |
| `OPENROUTER_API_KEY` | OpenRouter key for embeddings | `sk-or-v1-...` |

### Optional (defaults work locally)

| Variable | Default | Description |
|---|---|---|
| `AI_API_BASE_URL` | `https://openrouter.ai/api/v1` | OpenAI-compatible chat API base (overridden by Settings → AI Suggest) |
| `AI_LLM_MODEL` | `nvidia/nemotron-3-ultra-550b-a55b:free` | Chat model ID (overridden by Settings → AI Suggest) |
| `OPENROUTER_EMBEDDING_MODEL` | `nvidia/nemotron-3-embed-1b:free` | Embedding model for semantic search |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | App public URL |
| `OCR_SERVICE_URL` | `http://127.0.0.1:8765` | Internal URL Next.js uses to reach OCR service |
| `NEXT_PUBLIC_OCR_CAPTURE_HOST` | `http://localhost:8765` | URL phone browser uses for camera scan (set to LAN IP for mobile scanning) |
| `OCR_SERVICE_PORT` | `8765` | OCR service port |
| `OCR_SERVICE_HOST` | `0.0.0.0` | OCR service bind address |
| `OCR_LANG` | `id` | PaddleOCR language (`id` = Indonesian) |
| `OCR_MAX_PAGES` | `10` | Max PDF pages OCR'd per request |
| `ENFORCE_HTTPS_IN_APP` | `false` | Only enable when no upstream HTTPS proxy |

### Mobile scanning over LAN

To scan documents from a phone on the same Wi-Fi:

1. Find your PC's LAN IP: run `ipconfig`, look for IPv4 Address
2. Set in `.env`:
   ```env
   NEXT_PUBLIC_OCR_CAPTURE_HOST=http://192.168.1.X:8765
   ```
3. Allow port `8765` through Windows Firewall if prompted

---

## Database Setup & Initial Accounts (Admin & ASN)

When setting up a fresh clone, the database tables (`users`, `documents`, `sessions`, etc.) must be created before seeding test users.

### Automatic (Recommended)

After setting your `DATABASE_URL` in `.env`, simply re-run:
```bat
.\setup.bat
```
`setup.bat` will automatically apply the initial migrations (or push schema if needed), create all tables, and seed the default `admin` and `asn` test accounts.

### Manual Setup

If you prefer running terminal commands manually after configuring `.env`:

**Single command:**
```bat
pnpm db:setup
```

**Or step-by-step:**
```bat
# 1. Create tables in PostgreSQL
pnpm prisma migrate deploy

# (Alternative if migrate is desynced: pnpm prisma db push)

# 2. Seed initial admin and asn accounts
pnpm prisma db seed
```

### Default Test Credentials

| Role | Username / Identifier | Password | Access / Landing URL |
|---|---|---|---|
| **Admin** | `admin` | `admin123` | Full admin management (`/admin`) |
| **ASN** | `asn` | `asn123` | Staff document operations (`/`) |

> Note: To override default seed passwords, set `SEED_ADMIN_PASSWORD` and/or `SEED_ASN_PASSWORD` in `.env` before running the seed command.

---

## Python Dependencies

Installed automatically by `setup.bat` into `.venv-ocr/`:

| Package | Purpose |
|---|---|
| `PyMuPDF` | PDF text extraction + rendering |
| `python-docx` | DOCX text extraction |
| `openpyxl` | XLSX text extraction |
| `opencv-python-headless` | Document edge detection + perspective warp |
| `numpy` | Image array processing |
| `Pillow` | Image I/O |
| `paddleocr==3.7.0` | OCR engine |
| `paddlepaddle-gpu==3.0.0` | GPU inference (NVIDIA) |
| `paddlepaddle==3.0.0` | CPU inference fallback |

---

## Manual Start (after setup)

If you want to start servers manually without re-running full setup:

**OCR backend:**
```bat
.venv-ocr\Scripts\python.exe python\ocr_service.py
```

**Next.js frontend:**
```bat
pnpm dev
```

---

## Ports

| Service | URL |
|---|---|
| Next.js frontend | http://localhost:3000 |
| Python OCR service | http://127.0.0.1:8765 |
| PostgreSQL | localhost:5432 |

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui
- **Backend**: Next.js API routes, Prisma ORM, PostgreSQL + pgvector
- **OCR**: Python `http.server` microservice, PaddleOCR 3.7.0
- **AI**: OpenAI-compatible API (OpenRouter default)
- **Package manager**: pnpm
