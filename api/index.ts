// Vercel serverless entry: every /api/* request is rewritten here (see
// vercel.json) and handled by the same code as the local server.
import type { IncomingMessage, ServerResponse } from "node:http"
import { createApiHandler } from "../server/api.ts"

const handler = createApiHandler(process.env.DATABASE_URL)

export default function api(req: IncomingMessage, res: ServerResponse) {
  // The rewrite passes the original path as __path; restore it so routing
  // sees /api/<path> exactly as it does locally.
  const url = new URL(req.url ?? "/", "http://localhost")
  const original = url.searchParams.get("__path")
  if (original !== null) {
    url.searchParams.delete("__path")
    req.url = `/api/${original}${url.search}`
  }
  handler(req, res, () => {
    res.statusCode = 404
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify({ error: "Not found." }))
  })
}
