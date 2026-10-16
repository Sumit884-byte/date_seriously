// Production server: serves the built app from dist/ and the API from Neon.
// Build first with `pnpm build`, then run `pnpm start`.
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { createServer } from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createApiHandler } from "./api.ts"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist")
const port = Number(process.env.PORT || 8080)
const api = createApiHandler(process.env.DATABASE_URL)

if (!process.env.DATABASE_URL)
  console.warn("DATABASE_URL is not set; the API will answer 503.")

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
}

async function fileFor(urlPath: string) {
  const resolved = path.resolve(root, `.${decodeURIComponent(urlPath)}`)
  if (!resolved.startsWith(root)) return null
  try {
    const info = await stat(resolved)
    if (info.isFile()) return resolved
  } catch {
    // Not a file; fall through to the app shell.
  }
  return null
}

createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Referrer-Policy", "same-origin")
  api(req, res, async () => {
    const urlPath = new URL(req.url ?? "/", "http://localhost").pathname
    const file = (await fileFor(urlPath)) ?? path.join(root, "index.html")
    const hashed = file.includes(`${path.sep}assets${path.sep}`)
    res.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream")
    res.setHeader("Cache-Control", hashed ? "public, max-age=31536000, immutable" : "no-cache")
    createReadStream(file)
      .on("error", () => {
        res.statusCode = 404
        res.end("Not found")
      })
      .pipe(res)
  })
}).listen(port, () => {
  console.log(`Date Seriously is running on http://localhost:${port}`)
})
