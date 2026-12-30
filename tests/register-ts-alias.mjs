import { registerHooks } from "node:module"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

registerHooks({
  resolve(specifier, context, nextResolve) {
    let candidate = null

    if (specifier.startsWith("@/")) {
      candidate = path.join(rootDir, specifier.slice(2))
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("/node_modules/") &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL))
      candidate = path.resolve(parentDir, specifier)
    }

    if (candidate) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(candidate + ext)) {
          return nextResolve(pathToFileURL(candidate + ext).href, context)
        }
      }
      for (const idx of ["index.ts", "index.tsx", "index.js"]) {
        if (existsSync(path.join(candidate, idx))) {
          return nextResolve(pathToFileURL(path.join(candidate, idx)).href, context)
        }
      }
    }

    return nextResolve(specifier, context)
  },
})
