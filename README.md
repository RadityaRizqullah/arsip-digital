# Arsip Digital

Document archive with OCR, semantic search, AI field suggestions and phone scanning.
Built with Next.js 16, PostgreSQL (pgvector) and a Python OCR service (PaddleOCR).

> **Privacy:** for full privacy, use a local LLM and the local embedding model. Otherwise document text is sent to the AI provider you configure.

## Quick start

### 1. Install these once

| Tool | Windows | macOS / Linux |
|---|---|---|
| [Git](https://git-scm.com/downloads) | `winget install --id=Git.Git -e` | see link |
| [Node.js](https://nodejs.org) 20.12 or newer (LTS recommended) | `winget install --id=OpenJS.NodeJS.LTS -e` | see link |
| [uv](https://docs.astral.sh/uv/getting-started/installation/) | `winget install --id=astral-sh.uv -e` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | `winget install --id=Docker.DockerDesktop -e` | see link |

You do **not** need to install Python (uv does it), pnpm or PostgreSQL. Already have PostgreSQL? You can [use it instead of Docker](#use-your-own-postgresql).

Open a **new** terminal after installing, and open Docker Desktop so that it is running.

### 2. Download the project

```sh
git clone https://github.com/RadityaRizqullah/arsip-digital.git
cd arsip-digital
```

### 3. Start it

- **Windows:** double-click `start.bat`
- **Any system:** run

  ```sh
  npm run app
  ```

The first start downloads several gigabytes and can take a while. Later starts skip what is already installed.

When the terminal shows `Ready`, open **http://localhost:3000** and sign in:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Staff (ASN) | `asn` | `asn123` |

Change these passwords before anyone else can reach the app.

**To stop:** press `Ctrl+C`. **To start again:** repeat step 3. **To update:** run `git pull`, then repeat step 3.

## What the start command does

`start.bat` and `npm run app` both run [`scripts/start.mjs`](scripts/start.mjs), which:

1. creates `.env` from `.env.example` if you have none
2. installs the frontend packages (pnpm) and Python packages (uv, into `python/.venv`)
3. starts the PostgreSQL container if you use the default database
4. applies database migrations, and creates the two accounts above if there are no users yet
5. runs the frontend and the OCR service together in one terminal

| Service | Address |
|---|---|
| App | http://localhost:3000 |
| OCR service | http://localhost:8765 |
| PostgreSQL (Docker) | `localhost:5433` |

The database container keeps running after you stop the app. Stop it with `docker compose stop`; your data is kept.

## Configuration

Settings live in `.env`. Restart the app after changing it. Every option is explained in [`.env.example`](.env.example); these are the ones you are most likely to need.

### AI features

The app runs without API keys, but AI suggestions and online semantic search need them. Get a key from [OpenRouter](https://openrouter.ai/keys) and set:

```env
AI_API_KEY="sk-or-v1-..."
OPENROUTER_API_KEY="sk-or-v1-..."
```

An admin can also choose the AI provider, or install a local embedding model, on the app's admin settings page.

### Use your own PostgreSQL

You need PostgreSQL 14+ with the [pgvector](https://github.com/pgvector/pgvector#installation) extension installed. Create `.env` by copying `.env.example`, then set your connection before starting:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/arsip_digital"
```

Docker is then not needed.

### CPU or GPU for OCR

An NVIDIA GPU is used automatically when one is found. If the GPU version fails, or its download is too slow, set `OCR_DEVICE="cpu"` in `.env` and start again.

### Scan with a phone

The phone and computer must be on the same Wi-Fi. Find your computer's IP address (`ipconfig` on Windows, `ip addr` on Linux, `ipconfig getifaddr en0` on macOS) and set:

```env
NEXT_PUBLIC_OCR_CAPTURE_HOST="http://192.168.1.10:8765"
```

Allow port `8765` through the firewall if asked.

## Troubleshooting

| Problem | Fix |
|---|---|
| `uv is not installed` right after installing it | Open a new terminal, or sign out and in again |
| The database container could not be started | Open Docker Desktop, wait until it is running, and try again |
| `PostgreSQL is not reachable` | Start your PostgreSQL server, or correct `DATABASE_URL` |
| `port 8765 is already in use` | The app is already running; close the other window |
| `Module not found` errors on Windows | The folder path is too long. Move the project somewhere short, such as `C:\projects\arsip-digital`, delete `node_modules`, and start again |
| The first OCR is slow | PaddleOCR downloads its models the first time it is used |
| OCR fails with a missing `libGL.so.1` on Linux | `sudo apt install libgl1 libglib2.0-0` |

## Development

```text
app/          pages and API routes (Next.js)
components/   UI components
lib/          server and shared code
prisma/       database schema, migrations and seed
python/       OCR, scanning and local embedding service
scripts/      start script
storage/      uploaded files and local models (not in Git)
tests/        frontend and API tests
docs/         requirements, security notes and decisions
```

| Task | Command |
|---|---|
| Run only the frontend | `npx pnpm@8.7.4 dev` |
| Run only the OCR service | `uv run --project python --no-sync python/ocr_service.py` |
| Run the tests | `npx pnpm@8.7.4 test` |
| Add a Python package | `uv add --project python --no-sync <package>` |
| Production build | `npx pnpm@8.7.4 build` |

Some tests use the database in `.env`, so do not run them against important data. Terms used in the code are defined in [`GLOSSARY.md`](GLOSSARY.md).
