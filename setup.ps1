Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Header([string]$msg) {
    Write-Host ""
    Write-Host "==============================================" -ForegroundColor Cyan
    Write-Host "  $msg" -ForegroundColor Cyan
    Write-Host "==============================================" -ForegroundColor Cyan
}

function Write-Step([string]$msg) {
    Write-Host ""
    Write-Host "> $msg" -ForegroundColor Yellow
}

function Write-OK([string]$msg) {
    Write-Host "  OK  $msg" -ForegroundColor Green
}

function Write-Warn([string]$msg) {
    Write-Host "  WARN  $msg" -ForegroundColor Magenta
}

function Write-Fail([string]$msg) {
    Write-Host "  FAIL  $msg" -ForegroundColor Red
}

$Root = $PSScriptRoot

# -- 1. Prerequisites ---------------------------------------------------------

Write-Header "Checking prerequisites"

Write-Step "Python 3.12"
$PythonExe = $null
try {
    $pyVer = & python --version 2>&1
    if ($pyVer -match "3\.12") {
        Write-OK "Found: $pyVer"
        $PythonExe = "python"
    }
} catch { }

if ($null -eq $PythonExe) {
    try {
        $pyVer = & py -3.12 --version 2>&1
        Write-OK "Found via py launcher: $pyVer"
        $PythonExe = "py312"
    } catch { }
}

if ($null -eq $PythonExe) {
    Write-Fail "Python 3.12 not found. Install from https://python.org/downloads and re-run."
    exit 1
}

Write-Step "Node.js"
try {
    $nodeVer = & node --version 2>&1
    Write-OK "Found: $nodeVer"
} catch {
    Write-Fail "Node.js not found. Install from https://nodejs.org and re-run."
    exit 1
}

Write-Step "npm"
try {
    $npmVer = & npm --version 2>&1
    Write-OK "Found: npm $npmVer"
} catch {
    Write-Fail "npm not found. Re-install Node.js."
    exit 1
}

# -- 2. pnpm ------------------------------------------------------------------

Write-Header "pnpm"

$pnpmFound = $false
try {
    $pnpmVer = & pnpm --version 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-OK "Already installed: pnpm $pnpmVer"
        $pnpmFound = $true
    }
} catch { }

if (-not $pnpmFound) {
    Write-Step "Installing pnpm via npm..."
    & npm install -g pnpm
    Write-OK "pnpm installed"
}

# -- 3. .env ------------------------------------------------------------------

Write-Header ".env configuration"

$envFile    = Join-Path $Root ".env"
$envExample = Join-Path $Root ".env.example"

if (Test-Path $envFile) {
    Write-OK ".env already exists - skipping copy (existing values preserved)"
} else {
    Copy-Item $envExample $envFile
    Write-OK "Copied .env.example -> .env"
    Write-Warn "Open .env and fill in DATABASE_URL and AI_API_KEY before first use."
}

# -- 4. PostgreSQL check ------------------------------------------------------

Write-Header "PostgreSQL check"

$dbUrl = ""
foreach ($line in (Get-Content $envFile)) {
    if ($line -match '^\s*DATABASE_URL\s*=\s*"?([^"#]+)"?\s*$') {
        $dbUrl = $Matches[1].Trim()
        break
    }
}

if ($dbUrl -eq "") {
    Write-Warn "DATABASE_URL not set in .env - skipping DB check."
} else {
    if ($dbUrl -match '@([^:/]+):(\d+)/') {
        $dbHost = $Matches[1]
        $dbPort = [int]$Matches[2]
        Write-Step "Connecting to ${dbHost}:${dbPort}..."
        try {
            $tcp = New-Object System.Net.Sockets.TcpClient
            $async = $tcp.BeginConnect($dbHost, $dbPort, $null, $null)
            $ok = $async.AsyncWaitHandle.WaitOne(3000)
            $tcp.Close()
            if ($ok) {
                Write-OK "PostgreSQL reachable at ${dbHost}:${dbPort}"
            } else {
                throw "timeout"
            }
        } catch {
            Write-Warn "Cannot reach PostgreSQL at ${dbHost}:${dbPort}."
            Write-Warn "Ensure PostgreSQL is running and DATABASE_URL in .env is correct."
            Write-Warn "Setup continues - prisma migrate may fail until DB is available."
        }
    } else {
        Write-Warn "Could not parse host/port from DATABASE_URL - skipping DB check."
    }
}

# -- 5. Node.js dependencies --------------------------------------------------

Write-Header "Node.js dependencies"

$nmDir = Join-Path $Root "node_modules"
if (Test-Path $nmDir) {
    Write-OK "node_modules exists - skipping pnpm install"
} else {
    Write-Step "Running pnpm install..."
    Push-Location $Root
    & pnpm install
    Pop-Location
    Write-OK "pnpm install done"
}

# -- 6. Prisma migrations & seed ----------------------------------------------

Write-Header "Database schema & initial seed"

Write-Step "Applying Prisma migrations to create tables (users, documents, etc.)..."
Push-Location $Root
$dbSetupOk = $false
try {
    & pnpm prisma migrate deploy
    if ($LASTEXITCODE -eq 0) {
        $dbSetupOk = $true
        Write-OK "Migrations applied successfully"
    }
} catch { }

if (-not $dbSetupOk) {
    Write-Step "Falling back to prisma db push to sync schema..."
    try {
        & pnpm prisma db push --skip-generate
        if ($LASTEXITCODE -eq 0) {
            $dbSetupOk = $true
            Write-OK "Database schema synchronized via prisma db push"
        }
    } catch { }
}

if ($dbSetupOk) {
    Write-Step "Seeding initial users (admin & asn)..."
    try {
        & pnpm prisma db seed
        if ($LASTEXITCODE -eq 0) {
            Write-OK "Initial users seeded (admin & asn)"
        } else {
            Write-Warn "prisma db seed failed - retry manually: pnpm prisma db seed"
        }
    } catch {
        Write-Warn "prisma db seed failed - check DATABASE_URL and retry:"
        Write-Warn "  pnpm prisma db seed"
    }
} else {
    Write-Warn "Database migration/push failed - ensure PostgreSQL is running and DATABASE_URL in .env is correct."
    Write-Warn "Once .env is set, run 'pnpm db:setup' or re-run setup.bat"
}
Pop-Location

# -- 7. Python venv -----------------------------------------------------------

Write-Header "Python virtual environment (.venv-ocr)"

$venvDir    = Join-Path $Root ".venv-ocr"
$venvPython = Join-Path $venvDir "Scripts\python.exe"
$venvPip    = Join-Path $venvDir "Scripts\pip.exe"

if (Test-Path $venvPython) {
    Write-OK ".venv-ocr already exists - skipping creation"
} else {
    Write-Step "Creating .venv-ocr..."
    if ($PythonExe -eq "py312") {
        & py -3.12 -m venv $venvDir
    } else {
        & python -m venv $venvDir
    }
    Write-OK ".venv-ocr created"
}

# -- 8. Python dependencies ---------------------------------------------------

Write-Header "Python dependencies"

$reqFile = Join-Path $Root "python\requirements.txt"

Write-Step "Upgrading pip..."
& $venvPip install --upgrade pip --quiet

Write-Step "Installing requirements.txt..."
& $venvPip install -r $reqFile
Write-OK "requirements.txt installed"

Write-Step "Installing paddleocr==3.7.0..."
& $venvPip install paddleocr==3.7.0
Write-OK "paddleocr installed"

# -- 9. PaddlePaddle (GPU or CPU) ---------------------------------------------

Write-Header "PaddlePaddle"

$paddleInstalled = $false
try {
    $chk = & $venvPip show paddlepaddle-gpu 2>&1
    if ($chk -match "Name:") { $paddleInstalled = $true }
} catch { }
if (-not $paddleInstalled) {
    try {
        $chk = & $venvPip show paddlepaddle 2>&1
        if ($chk -match "Name:") { $paddleInstalled = $true }
    } catch { }
}

if ($paddleInstalled) {
    Write-OK "PaddlePaddle already installed - skipping"
} else {
    $hasGpu = $false
    try {
        & nvidia-smi | Out-Null
        if ($LASTEXITCODE -eq 0) { $hasGpu = $true }
    } catch { }

    if ($hasGpu) {
        Write-Step "NVIDIA GPU detected - installing paddlepaddle-gpu==3.0.0..."
        & $venvPip install paddlepaddle-gpu==3.0.0 -f https://www.paddlepaddle.org.cn/whl/windows/mkl/avx/stable.html
        Write-OK "paddlepaddle-gpu installed"
    } else {
        Write-Warn "No NVIDIA GPU detected (nvidia-smi not found or failed)."
        Write-Step "Installing CPU-only paddlepaddle==3.0.0..."
        & $venvPip install paddlepaddle==3.0.0
        Write-OK "paddlepaddle (CPU) installed"
    }
}

# -- 10. Storage dirs ---------------------------------------------------------

Write-Header "Storage directories"

foreach ($dir in @("storage\documents", "storage\temp", "storage\trash", "storage\models")) {
    $full = Join-Path $Root $dir
    if (-not (Test-Path $full)) {
        New-Item -ItemType Directory -Path $full -Force | Out-Null
        Write-OK "Created $dir"
    } else {
        Write-OK "$dir exists"
    }
}

# -- 11. Launch servers -------------------------------------------------------

Write-Header "Starting servers"

Write-Step "Opening OCR backend window..."
Start-Process cmd -ArgumentList "/k", "title OCR Backend && cd /d `"$Root`" && `"$venvPython`" python\ocr_service.py"

Start-Sleep -Seconds 2

Write-Step "Opening Next.js frontend window..."
Start-Process cmd -ArgumentList "/k", "title Next.js Frontend && cd /d `"$Root`" && pnpm dev"

Write-Host ""
Write-Host "==============================================" -ForegroundColor Green
Write-Host "  Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "  OCR Backend  ->  http://127.0.0.1:8765" -ForegroundColor Green
Write-Host "  Frontend     ->  http://localhost:3000" -ForegroundColor Green
Write-Host ""
Write-Host "  Test accounts (once seeded):" -ForegroundColor Cyan
Write-Host "    Admin : identifier = admin | password = admin123" -ForegroundColor Cyan
Write-Host "    ASN   : identifier = asn   | password = asn123" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Green
Write-Host ""
