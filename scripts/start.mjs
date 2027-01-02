// Installs, configures and runs the whole app: `npm run app` (or double-click start.bat).
// Safe to re-run: every step is skipped or is a no-op when already done.
// Uses only Node built-ins because it runs before node_modules exists.
import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import net from "node:net"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseEnv } from "node:util"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const isWindows = process.platform === "win32"
process.chdir(root)

const step = (msg) => console.log(`\n\x1b[36m> ${msg}\x1b[0m`)

function fail(msg) {
  console.error(`\n\x1b[31mSetup stopped: ${msg}\x1b[0m\n`)
  process.exit(1)
}

const works = (cmd, args) => spawnSync(cmd, args, { stdio: "ignore" }).status === 0

function run(cmd, args, hint) {
  if (spawnSync(cmd, args, { stdio: "inherit" }).status !== 0) fail(hint)
}

function portOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 3000 })
    const done = (open) => {
      socket.destroy()
      resolve(open)
    }
    socket.once("connect", () => done(true))
    socket.once("error", () => done(false))
    socket.once("timeout", () => done(false))
  })
}

// 1. Tools and .env
if (!works("uv", ["--version"])) {
  fail(
    "uv is not installed. Install it, then open a NEW terminal and try again:\n" +
      (isWindows ? "  winget install --id=astral-sh.uv -e" : "  curl -LsSf https://astral.sh/uv/install.sh | sh")
  )
}

if (!fs.existsSync(".env")) {
  step("Creating .env from .env.example")
  fs.copyFileSync(".env.example", ".env")
}
const env = { ...parseEnv(fs.readFileSync(".env", "utf8")), ...process.env }
const defaultDatabaseUrl = parseEnv(fs.readFileSync(".env.example", "utf8")).DATABASE_URL

const ocrPort = Number(env.OCR_SERVICE_PORT || 8765)
if (await portOpen("127.0.0.1", ocrPort)) {
  fail(`port ${ocrPort} is already in use. Is the app already running in another window?`)
}

let db
try {
  db = new URL(env.DATABASE_URL)
} catch {
  fail("DATABASE_URL in .env is missing or invalid. See .env.example for the format.")
}

const device = env.OCR_DEVICE || "auto"
if (!["auto", "cpu", "gpu"].includes(device)) fail('OCR_DEVICE in .env must be "auto", "cpu" or "gpu".')

// 2. Dependencies
step("Installing frontend dependencies")
const { packageManager } = JSON.parse(fs.readFileSync("package.json", "utf8"))
// npx is a .cmd file on Windows, which Node can only start through a shell.
const pnpm = spawnSync(`npx --yes ${packageManager} install --frozen-lockfile`, { stdio: "inherit", shell: true })
if (pnpm.status !== 0) fail("frontend dependencies could not be installed (see the error above).")

const useGpu = device === "gpu" || (device === "auto" && process.platform !== "darwin" && works("nvidia-smi", []))
// Paddle's GPU server stalls often, and uv restarts a timed-out download from zero (default: 30 s).
process.env.UV_HTTP_TIMEOUT ??= "300"
step(`Installing Python dependencies (${useGpu ? "NVIDIA GPU" : "CPU"}; the first run downloads a lot)`)
run(
  "uv",
  ["sync", "--project", "python", "--locked", "--extra", useGpu ? "gpu" : "cpu"],
  "Python dependencies could not be installed (see the error above)." +
    (useGpu ? '\nIf the GPU build is the problem, set OCR_DEVICE="cpu" in .env and try again.' : "")
)

// 3. Database
step("Preparing the database")
const dbHost = db.hostname.replace(/^\[|\]$/g, "")
const dbPort = Number(db.port || 5432)
if (!(await portOpen(dbHost, dbPort))) {
  if (env.DATABASE_URL !== defaultDatabaseUrl) {
    fail(`PostgreSQL is not reachable at ${dbHost}:${dbPort}. Start it, or fix DATABASE_URL in .env.`)
  }
  run(
    "docker",
    ["compose", "up", "-d", "--wait"],
    "the database container could not be started. Install and open Docker Desktop, wait until it says it is\n" +
      "running, then try again. To use your own PostgreSQL instead, set DATABASE_URL in .env."
  )
}
run(
  process.execPath,
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  "database migrations failed. Check DATABASE_URL in .env, and that the server has the pgvector extension."
)
run(process.execPath, ["prisma/seed.mjs", "--if-empty"], "the first accounts could not be created.")

// 4. Run both servers in this terminal; when one stops, stop the other.
step("Starting Arsip Digital: open http://localhost:3000 (press Ctrl+C to stop)")
const servers = [
  spawn("uv", ["run", "--project", "python", "--no-sync", "python/ocr_service.py"], { stdio: "inherit", env }),
  spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev"], { stdio: "inherit" }),
]

let stopping = false
function stopAll(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const { pid, exitCode } of servers) {
    if (exitCode !== null) continue
    // Windows does not pass signals on to grandchildren, so end the whole tree.
    if (isWindows) spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" })
    else process.kill(pid, "SIGTERM")
  }
}
for (const server of servers) server.on("exit", (code) => stopAll(code ?? 0))
process.on("SIGINT", () => stopAll(0))
process.on("SIGTERM", () => stopAll(0))
