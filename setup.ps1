# =============================================================================
# Arsip Digital — One-command setup (Windows, PowerShell)
# =============================================================================
# Called by setup.bat. Do not run directly (needs the bat's PAUSE on exit).
# =============================================================================

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ── Helpers ──────────────────────────────────────────────────────────────────

function Write-Header([string]$msg) {
    Write-Host ""
    Write-Host "══════════════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "  $msg" -ForegroundColor Cyan
    Write-Host "══════════════════════════════════════════════" -ForegroundColor Cyan
}

function Write-Step([string]$msg) {
    Write-Host ""
    Write-Host "▶ $msg" -ForegroundColor Yellow
}

function Write-OK([string]$msg) {
    Write-Host "  ✔ $msg" -ForegroundColor Green
}

function Write-Warn([string]$msg) {
    Write-Host "  ⚠ $msg" -ForegroundColor Magenta
}

function Write-Fail([string]$msg) {
    Write-Host "  ✖ $msg" -ForegroundColor Red
}

$Root = $PSScriptRoot

# ── 1. Prerequisites check ───────────────────────────────────────────────────

Write-Header "Checking prerequisites"

# Python 3.12
Write-Step "Python 3.12"
try {
    $pyVer = & python --version 2>&1
    if ($pyVer -match "3\.12") {
        Write-OK "Found: $pyVer"
        $PythonExe = "python"
    } else {
        # Try py launcher for 3.12
        $pyVer = & py -3.12 --version 2>&1
        Write-OK "Found via py launcher: $pyVer"
        $PythonExe = "py -3.12"
    }
} catch {
    Write-Fail "Python 3.12 not found. Install from https://python.org/downloads and re-run."
    exit 1
}

# Node.js
Write-Step "Node.js"
try {
    $nodeVer = & node --version 2>&1
    Write-OK "Found: $nodeVer"
} catch {
    Write-Fail "Node.js not found. Install from https://nodejs.org and re-run."
    exit 1
}

# npm (for pnpm bootstrap)
Write-Step "npm"
try {
    $npmVer = & npm --version 2>&1
    Write-OK "Found: npm $npmVer"
} catch {
    Write-Fail "npm not found (should come with Node.js). Re-install Node.js."
    exit 1
}

# ── 2. pnpm ──────────────────────────────────────────────────────────────────

Write-Header "pnpm"

$pnpmFound = $false
try {
    $pnpmVer = & pnpm --version 2>&1
    Write-OK "Already installed: pnpm $pnpmVer"
    $pnpmFound = $true
} catch { }

if (-not $pnpmFound) {
    Write-Step "Installing pnpm via npm..."
    & npm install -g pnpm
    Write-OK "pnpm installed"
}

# ── 3. .env ───────────────────────────────────────────────────────────────────

Write-Header ".env configuration"

$envFile    = Join-Path $Root ".env"
$envExample = Join-Path $Root ".env.example"

if (Test-Path $envFile) {
    Write-OK ".env already exists — skipping copy (existing values preserved)"
} else {
    Copy-Item $envExample $envFile
    Write-OK "Copied .env.example → .env"
    Write-Warn "Open .env and fill in DATABASE_URL and AI_API_KEY before first use."
}

# ── 4. PostgreSQL connectivity check ─────────────────────────────────────────

Write-Header "PostgreSQL check"

# Parse DATABASE_URL from .env
$dbUrl = ""
foreach ($line in Get-Content $envFile) {
    if ($line -match '^\s*DATABASE_URL\s*=\s*"?([^"]+)"?') {
        $dbUrl = $Matches[1]
        break
    }
}

if ($dbUrl -eq "") {
    Write-Warn "DATABASE_URL not set in .env — skipping DB check."
} else {
    # Extract host:port
    if ($dbUrl -match '@([^:/]+):(\d+)/') {
        $dbHost = $Matches[1]
        $dbPort = [int]$Matches[2]
        Write-Step "Connecting to ${dbHost}:${dbPort}..."
        try {
            $tcp = New-Object System.Net.Sockets.TcpClient
            $result = $tcp.BeginConnect($dbHost, $dbPort, $null, $null)
            $connected = $result.AsyncWaitHandle.WaitOne(3000)
            $tcp.Close()
            if ($connected) {
                Write-OK "PostgreSQL reachable at ${dbHost}:${dbPort}"
            } else {
                throw "timeout"
            }
        } catch {
            Write-Warn "Cannot reach PostgreSQL at ${dbHost}:${dbPort}."
            Write-Warn "Make sure PostgreSQL is running and DATABASE_URL in .env is correct."
            Write-Warn "Setup will continue — Prisma migrate may fail until DB is available."
        }
    } else {
        Write-Warn "Could not parse host/port from DATABASE_URL — skipping DB check."
    }
}

# ── 5. Node.js dependencies ───────────────────────────────────────────────────

Write-Header "Node.js dependencies"

$nmDir = Join-Path $Root "node_modules"
if (Test-Path $nmDir) {
    Write-OK "node_modules exists — skipping pnpm install"
} else {
    Write-Step "Running pnpm install..."
    Push-Location $Root
    & pnpm install
    Pop-Location
    Write-OK "pnpm install done"
}

# ── 6. Prisma migrate deploy ──────────────────────────────────────────────────

Write-Header "Prisma migrations"

Write-Step "Running prisma migrate deploy..."
Push-Location $Root
try {
    & pnpm prisma migrate deploy
    Write-OK "Migrations applied"
} catch {
    Write-Warn "prisma migrate deploy failed — check DATABASE_URL and retry manually:"
    Write-Warn "  pnpm prisma migrate deploy"
}
Pop-Location

# ── 7. Python virtual environment ─────────────────────────────────────────────

Write-Header "Python virtual environment (.venv-ocr)"

$venvDir    = Join-Path $Root ".venv-ocr"
$venvPython = Join-Path $venvDir "Scripts\python.exe"
$venvPip    = Join-Path $venvDir "Scripts\pip.exe"

if (Test-Path $venvPython) {
    Write-OK ".venv-ocr already exists — skipping creation"
} else {
    Write-Step "Creating .venv-ocr with $PythonExe..."
    if ($PythonExe -eq "py -3.12") {
        & py -3.12 -m venv $venvDir
    } else {
        & python -m venv $venvDir
    }
    Write-OK ".venv-ocr created"
}

# ── 8. Python dependencies ────────────────────────────────────────────────────

Write-Header "Python dependencies"

$reqFile = Join-Path $Root "python\requirements.txt"

Write-Step "Installing requirements.txt..."
& $venvPip install --upgrade pip --quiet
& $venvPip install -r $reqFile
Write-OK "requirements.txt installed"

# paddleocr
Write-Step "Installing paddleocr==3.7.0..."
& $venvPip install paddleocr==3.7.0
Write-OK "paddleocr installed"

# PaddlePaddle — GPU or CPU
Write-Header "PaddlePaddle (GPU detection)"

$hasGpu = $false
try {
    $nvOut = & nvidia-smi 2>&1
    if ($LASTEXITCODE -eq 0) {
        $hasGpu = $true
    }
} catch { }

# Check if paddle already installed (skip reinstall on re-run)
$paddleInstalled = $false
try {
    $paddleVer = & $venvPip show paddlepaddle-gpu 2>&1
    if ($paddleVer -match "Name: paddlepaddle") { $paddleInstalled = $true }
} catch { }
if (-not $paddleInstalled) {
    try {
        $paddleVer = & $venvPip show paddlepaddle 2>&1
        if ($paddleVer -match "Name: paddlepaddle") { $paddleInstalled = $true }
    } catch { }
}

if ($paddleInstalled) {
    Write-OK "PaddlePaddle already installed — skipping"
} elseif ($hasGpu) {
    Write-Step "NVIDIA GPU detected — installing paddlepaddle-gpu==3.0.0..."
    & $venvPip install paddlepaddle-gpu==3.0.0 -f https://www.paddlepaddle.org.cn/whl/windows/mkl/avx/stable.html
    Write-OK "paddlepaddle-gpu installed"
} else {
    Write-Warn "No NVIDIA GPU detected (nvidia-smi not found or failed)."
    Write-Step "Installing CPU-only paddlepaddle==3.0.0..."
    & $venvPip install paddlepaddle==3.0.0
    Write-OK "paddlepaddle (CPU) installed"
}

# ── 9. storage/.gitkeep dirs ─────────────────────────────────────────────────

Write-Header "Storage directories"

foreach ($dir in @("storage\documents", "storage\temp", "storage\trash")) {
    $full = Join-Path $Root $dir
    if (-not (Test-Path $full)) {
        New-Item -ItemType Directory -Path $full -Force | Out-Null
        Write-OK "Created $dir"
    } else {
        Write-OK "$dir exists"
    }
}

# ── 10. Launch servers ────────────────────────────────────────────────────────

Write-Header "Starting servers"

Write-Step "Opening OCR backend window..."
Start-Process cmd -ArgumentList "/k", "title OCR Backend && cd /d `"$Root`" && `"$venvPython`" python\ocr_service.py"

Start-Sleep -Seconds 2

Write-Step "Opening Next.js frontend window..."
Start-Process cmd -ArgumentList "/k", "title Next.js Frontend && cd /d `"$Root`" && pnpm dev"

Write-Host ""
Write-Host "══════════════════════════════════════════════" -ForegroundColor Green
Write-Host "  Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "  OCR Backend  → http://127.0.0.1:8765" -ForegroundColor Green
Write-Host "  Frontend     → http://localhost:3000" -ForegroundColor Green
Write-Host "══════════════════════════════════════════════" -ForegroundColor Green
Write-Host ""
