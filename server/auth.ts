import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"

export const SESSION_COOKIE = "ds_session"
export const SESSION_DAYS = 30

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 }

function scrypt(password: string, salt: Buffer, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT.keylen, options, (error, key) =>
      error ? reject(error) : resolve(key),
    )
  })
}

/** Stored as `scrypt$N$r$p$salt$hash`, so the cost can be raised later. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const { N, r, p } = SCRYPT
  const key = await scrypt(password, salt, { N, r, p })
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$")
}

export async function verifyPassword(password: string, stored: string) {
  const [kind, N, r, p, salt, hash] = stored.split("$")
  if (kind !== "scrypt" || !salt || !hash) return false
  const expected = Buffer.from(hash, "base64")
  const key = await scrypt(password, Buffer.from(salt, "base64"), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  })
  return key.length === expected.length && timingSafeEqual(key, expected)
}

// A real hash to compare against when the email is unknown, so a failed
// sign-in takes the same time whether or not the account exists.
let decoyHash: Promise<string> | null = null
export function decoy() {
  decoyHash ??= hashPassword(randomBytes(12).toString("hex"))
  return decoyHash
}

export function newSessionToken() {
  return randomBytes(32).toString("base64url")
}

/** Only a hash of the token is stored, so a database leak can't sign anyone in. */
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function readCookie(req: IncomingMessage, name: string) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=")
    if (key === name) return decodeURIComponent(rest.join("="))
  }
  return null
}

function isHttps(req: IncomingMessage) {
  const forwarded = req.headers["x-forwarded-proto"]
  return (
    (req.socket as { encrypted?: boolean }).encrypted === true ||
    (typeof forwarded === "string" && forwarded.split(",")[0].trim() === "https")
  )
}

export function setSessionCookie(
  req: IncomingMessage,
  res: ServerResponse,
  token: string | null,
) {
  const parts = [
    `${SESSION_COOKIE}=${token ?? ""}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${token ? SESSION_DAYS * 24 * 60 * 60 : 0}`,
  ]
  if (isHttps(req)) parts.push("Secure")
  res.setHeader("Set-Cookie", parts.join("; "))
}

/** Allows `limit` attempts per key in each window; counts live in memory. */
export function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return (key: string) => {
    const now = Date.now()
    const entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      if (hits.size > 10_000) hits.clear()
      hits.set(key, { count: 1, resetAt: now + windowMs })
      return true
    }
    entry.count += 1
    return entry.count <= limit
  }
}
