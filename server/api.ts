import type { IncomingMessage, ServerResponse } from "node:http"
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  decoy,
  hashPassword,
  hashToken,
  newSessionToken,
  rateLimiter,
  readCookie,
  setSessionCookie,
  verifyPassword,
} from "./auth.ts"
import { SCHEMA, connect, type Sql } from "./db.ts"
import { PLATFORM_NAMES, checkSocial } from "../src/socials.ts"

// Profile photos arrive as downscaled JPEG data URLs.
const MAX_BODY_BYTES = 3 * 1024 * 1024
const MAX_PHOTO_CHARS = 2 * 1024 * 1024
const GENDERS = ["Women", "Men", "Non-binary"]
const ONLINE_MS = 5 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const DISCOVER_LIMIT = 100
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Handler = (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void

type Social = { name: string; handle: string }
type Prompt = { q: string; a: string }
type ProfileRow = {
  account_id: string
  name: string
  age: number
  gender: string
  city: string
  pronouns: string
  bio: string
  photo: string
  core_values: string[]
  socials: Social[]
  prompts: Prompt[]
  lat: number | null
  lng: number | null
  updated_at: string
  last_active_at?: string
  likes_you?: boolean
}

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.statusCode = status
  res.setHeader("Cache-Control", "no-store")
  if (body === undefined) return res.end()
  res.setHeader("Content-Type", "application/json")
  res.end(JSON.stringify(body))
}

function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  // A JSON content type can't be sent cross-site without a CORS preflight,
  // which this server never grants, so this also blocks CSRF.
  if (!req.headers["content-type"]?.includes("application/json"))
    return Promise.reject(new HttpError(415, "Send JSON."))
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, "That's too large to upload."))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => {
      try {
        const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed))
          throw new Error()
        resolve(parsed as Record<string, unknown>)
      } catch {
        reject(new HttpError(400, "Request body must be a JSON object."))
      }
    })
    req.on("error", reject)
  })
}

function text(value: unknown, max: number, field: string) {
  if (value === undefined || value === null) return ""
  if (typeof value !== "string") throw new HttpError(400, `${field} must be text.`)
  const trimmed = value.trim()
  if (trimmed.length > max) throw new HttpError(400, `${field} is too long.`)
  return trimmed
}

function clientIp(req: IncomingMessage) {
  const forwarded = req.headers["x-forwarded-for"]
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim()
  return req.socket.remoteAddress ?? "unknown"
}

function validProfile(body: Record<string, unknown>) {
  const name = text(body.name, 40, "Name")
  if (!name) throw new HttpError(400, "Add your name.")
  const age = body.age
  if (typeof age !== "number" || !Number.isInteger(age) || age < 18 || age > 99)
    throw new HttpError(400, "Enter an age between 18 and 99.")
  if (typeof body.gender !== "string" || !GENDERS.includes(body.gender))
    throw new HttpError(400, "Choose how you identify.")
  const photo = typeof body.photo === "string" ? body.photo : ""
  if (photo && (!/^data:image\/(jpeg|png|webp);base64,/.test(photo) || photo.length > MAX_PHOTO_CHARS))
    throw new HttpError(400, "That photo can't be used. Try a different one.")
  if (!Array.isArray(body.values) || body.values.length === 0 || body.values.length > 12)
    throw new HttpError(400, "Choose at least one value.")
  const values = body.values.map((value) => text(value, 30, "Value")).filter(Boolean)
  const socials: Social[] = []
  for (const item of Array.isArray(body.socials) ? body.socials.slice(0, 20) : []) {
    const social = (item ?? {}) as Record<string, unknown>
    const name = text(social.name, 20, "Account")
    if (!PLATFORM_NAMES.includes(name)) throw new HttpError(400, `${name || "That"} isn't a supported account.`)
    const check = checkSocial(name, text(social.handle, 300, `${name} link`))
    if (!check.ok) throw new HttpError(400, check.error)
    if (check.handle && !socials.some((existing) => existing.name === name))
      socials.push({ name, handle: check.handle })
  }
  const prompts: Prompt[] = (Array.isArray(body.prompts) ? body.prompts : [])
    .slice(0, 5)
    .map((item) => {
      const prompt = (item ?? {}) as Record<string, unknown>
      return { q: text(prompt.q, 100, "Prompt"), a: text(prompt.a, 200, "Answer") }
    })
    .filter((prompt) => prompt.q)
  return {
    name,
    age,
    gender: body.gender,
    city: text(body.city, 60, "City"),
    pronouns: text(body.pronouns, 30, "Pronouns"),
    bio: text(body.bio, 280, "Bio"),
    photo,
    values,
    socials,
    prompts,
  }
}

function milesBetween(a: ProfileRow, b: ProfileRow) {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return null
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return Math.max(1, Math.round(3958.8 * 2 * Math.asin(Math.sqrt(h))))
}

function joinList(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  return `${items.slice(0, -1).join(", ")} & ${items[items.length - 1]}`
}

// Only accounts that still pass validation are ever shown.
function validSocials(socials: Social[]) {
  return socials.filter((social) => {
    const check = checkSocial(social.name, social.handle)
    return check.ok && check.handle === social.handle && social.handle !== ""
  })
}

/** What someone else sees of a profile, scored against the viewer's. */
function toPerson(row: ProfileRow, me: ProfileRow) {
  row = { ...row, socials: validSocials(row.socials) }
  me = { ...me, socials: validSocials(me.socials) }
  const sharedValues = row.core_values.filter((value) => me.core_values.includes(value))
  const mySocials = me.socials.map((social) => social.name)
  const sharedSocials = row.socials
    .map((social) => social.name)
    .filter((name) => mySocials.includes(name))
  const sameCity =
    row.city !== "" && row.city.toLowerCase() === me.city.toLowerCase()
  const miles = milesBetween(me, row)
  const answered = row.prompts.filter((prompt) => prompt.a)

  const match = Math.min(
    99,
    62 +
      Math.min(sharedValues.length, 4) * 7 +
      Math.min(sharedSocials.length, 3) * 3 +
      (sameCity || (miles !== null && miles <= 10) ? 5 : 0) +
      (row.bio ? 2 : 0) +
      (answered.length > 0 ? 2 : 0),
  )

  const reasons: [string, string][] = []
  if (sharedValues.length > 0)
    reasons.push(["You both value", sharedValues.slice(0, 3).join(" + ")])
  else if (row.core_values.length > 0)
    reasons.push(["What grounds them", row.core_values.slice(0, 3).join(" + ")])
  if (sharedSocials.length > 0)
    reasons.push(["You're both on", joinList(sharedSocials)])
  else if (row.socials.length > 0)
    reasons.push(["Life beyond this app", joinList(row.socials.map((s) => s.name))])
  if (sameCity) reasons.push(["Close to home", `You're both in ${row.city}`])
  else if (miles !== null) reasons.push(["Nearby", `${miles} mi from you`])
  else if (answered[0]) reasons.push(["Ask them about", answered[0].q.replace(/…$/, "")])

  const lastActive = row.last_active_at ? Date.parse(row.last_active_at) : 0
  return {
    id: row.account_id,
    name: row.name,
    age: row.age,
    gender: row.gender,
    city: row.city,
    miles,
    match,
    image: row.photo ? `photos/${row.account_id}?v=${Date.parse(row.updated_at)}` : "",
    bio: row.bio,
    values: row.core_values,
    socials: row.socials,
    prompts: answered.map((prompt) => `${prompt.q} ${prompt.a}`),
    reasons,
    opener: "",
    voiceSeconds: 0,
    verified: false,
    online: Date.now() - lastActive < ONLINE_MS,
    activeToday: Date.now() - lastActive < DAY_MS,
    likesYou: row.likes_you === true,
  }
}

/** The signed-in person's own profile, in the shape the editor uses. */
function toOwnProfile(row: ProfileRow) {
  return {
    name: row.name,
    age: row.age,
    gender: row.gender,
    city: row.city,
    pronouns: row.pronouns,
    bio: row.bio,
    photo: row.photo,
    values: row.core_values,
    socials: PLATFORM_NAMES.map((name) => {
      const handle = validSocials(row.socials).find((social) => social.name === name)?.handle ?? ""
      return { name, handle, connected: handle !== "" }
    }),
    prompts: row.prompts,
    hasLocation: row.lat !== null && row.lng !== null,
  }
}

function toMessage(row: Record<string, unknown>, me: string) {
  return {
    id: String(row.id),
    from: row.sender_id === me ? "me" : "them",
    text: row.body as string,
    at: Date.parse(row.created_at as string),
  }
}

/** Serves `/api/*` from Neon. */
export function createApiHandler(databaseUrl: string | undefined): Handler {
  const db = connect(databaseUrl)
  const signInLimit = rateLimiter(10, 15 * 60 * 1000)
  const signUpLimit = rateLimiter(5, 60 * 60 * 1000)
  const messageLimit = rateLimiter(60, 60 * 1000)

  async function startSession(sql: Sql, req: IncomingMessage, res: ServerResponse, accountId: string) {
    const token = newSessionToken()
    await sql.query(
      `insert into ${SCHEMA}.sessions (token_hash, account_id, expires_at)
       values ($1, $2, now() + make_interval(days => $3))`,
      [hashToken(token), accountId, SESSION_DAYS],
    )
    setSessionCookie(req, res, token)
  }

  async function currentAccount(sql: Sql, req: IncomingMessage) {
    const token = readCookie(req, SESSION_COOKIE)
    if (!token) return null
    const [row] = await sql.query(
      `select a.id, a.email from ${SCHEMA}.sessions s
       join ${SCHEMA}.accounts a on a.id = s.account_id
       where s.token_hash = $1 and s.expires_at > now()`,
      [hashToken(token)],
    )
    if (!row) return null
    // Presence for "Active now"; written at most once a minute, in the
    // background so the request doesn't wait on it.
    sql
      .query(
        `update ${SCHEMA}.accounts set last_active_at = now()
         where id = $1 and last_active_at < now() - interval '1 minute'`,
        [row.id],
      )
      .catch((error) => console.error("[api] presence", error))
    return { id: row.id as string, email: row.email as string }
  }

  async function loadProfile(sql: Sql, id: string) {
    const [row] = await sql.query(
      `select * from ${SCHEMA}.profiles where account_id = $1`,
      [id],
    )
    return (row as ProfileRow | undefined) ?? null
  }

  async function requireProfile(sql: Sql, id: string) {
    const profile = await loadProfile(sql, id)
    if (!profile) throw new HttpError(409, "Finish your profile first.")
    return profile
  }

  async function isMatch(sql: Sql, me: string, other: string) {
    const [row] = await sql.query(
      `select 1 from ${SCHEMA}.likes a join ${SCHEMA}.likes b
         on b.from_id = a.to_id and b.to_id = a.from_id
       where a.from_id = $1 and a.to_id = $2`,
      [me, other],
    )
    return Boolean(row)
  }

  const MATCHED = `select mine.to_id as id, greatest(mine.created_at, theirs.created_at) as matched_at
    from ${SCHEMA}.likes mine
    join ${SCHEMA}.likes theirs on theirs.from_id = mine.to_id and theirs.to_id = mine.from_id
    where mine.from_id = $1`

  async function inbox(sql: Sql, accountId: string) {
    // Three independent reads, sent together to save round trips.
    const [me, matches, messages] = await Promise.all([
      requireProfile(sql, accountId),
      sql.query(
        `with matched as (${MATCHED})
         select p.*, a.last_active_at, matched.matched_at from matched
         join ${SCHEMA}.profiles p on p.account_id = matched.id
         join ${SCHEMA}.accounts a on a.id = matched.id
         order by matched.matched_at desc`,
        [accountId],
      ),
      sql.query(
        `with matched as (${MATCHED})
         select m.* from ${SCHEMA}.messages m
         where (m.sender_id = $1 and m.recipient_id in (select id from matched))
            or (m.recipient_id = $1 and m.sender_id in (select id from matched))
         order by m.created_at, m.id`,
        [accountId],
      ),
    ])
    const rows = matches as (ProfileRow & { matched_at: string })[]
    const threads: Record<string, { messages: unknown[]; unread: number; online: boolean }> = {}
    for (const row of rows) {
      const person = toPerson(row, me)
      threads[row.account_id] = { messages: [], unread: 0, online: person.online }
    }
    for (const message of messages) {
      const other = message.sender_id === me.account_id ? message.recipient_id : message.sender_id
      const thread = threads[other as string]
      if (!thread) continue
      thread.messages.push(toMessage(message, me.account_id))
      if (message.recipient_id === me.account_id && message.read_at === null) thread.unread += 1
    }
    return {
      people: rows.map((row) => ({ ...toPerson(row, me), matchedAt: Date.parse(row.matched_at) })),
      threads,
    }
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://localhost")
    const path = url.pathname.replace(/^\/api/, "")
    const method = req.method ?? "GET"
    const route = `${method} ${path}`

    // Other sites can send a plain form POST with the cookie attached, but not
    // a JSON one, so every POST must be JSON. PUT and DELETE always need CORS.
    if (method === "POST" && !req.headers["content-type"]?.includes("application/json"))
      throw new HttpError(415, "Send JSON.")

    if (!db) {
      if (path === "/health") return send(res, 503, { ok: false, database: "not configured" })
      throw new HttpError(503, "DATABASE_URL is not set on the server.")
    }
    const { sql } = db
    await db.ensureSchema()

    if (route === "GET /health") {
      const [row] = await sql`select now() as now`
      return send(res, 200, { ok: true, database: "neon", now: row.now })
    }

    // ---- Accounts -------------------------------------------------------
    if (route === "POST /auth/signup" || route === "POST /auth/login") {
      const body = await readJson(req)
      const email = text(body.email, 254, "Email").toLowerCase()
      const password = typeof body.password === "string" ? body.password : ""
      if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email address.")

      if (route === "POST /auth/signup") {
        if (!signUpLimit(clientIp(req)))
          throw new HttpError(429, "Too many new accounts from here. Try again later.")
        if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for your password.")
        if (password.length > 200) throw new HttpError(400, "That password is too long.")
        const [created] = await sql.query(
          `insert into ${SCHEMA}.accounts (email, password_hash) values ($1, $2)
           on conflict (email) do nothing returning id`,
          [email, await hashPassword(password)],
        )
        if (!created) throw new HttpError(409, "An account with that email already exists. Sign in instead.")
        await startSession(sql, req, res, created.id)
        return send(res, 201, { account: { id: created.id, email }, profile: null, preferences: null })
      }

      if (!signInLimit(`${clientIp(req)}|${email}`))
        throw new HttpError(429, "Too many attempts. Wait a few minutes and try again.")
      const [account] = await sql.query(
        `select id, password_hash from ${SCHEMA}.accounts where email = $1`,
        [email],
      )
      const ok = await verifyPassword(password, account?.password_hash ?? (await decoy()))
      if (!account || !ok) throw new HttpError(401, "That email and password don't match.")
      await startSession(sql, req, res, account.id)
      return send(res, 200, await mePayload(sql, { id: account.id, email }))
    }

    if (route === "POST /auth/logout") {
      const token = readCookie(req, SESSION_COOKIE)
      if (token)
        await sql.query(`delete from ${SCHEMA}.sessions where token_hash = $1`, [hashToken(token)])
      setSessionCookie(req, res, null)
      return send(res, 204)
    }

    const account = await currentAccount(sql, req)
    if (!account) throw new HttpError(401, "Please sign in.")
    const me = account.id

    if (route === "GET /me") return send(res, 200, await mePayload(sql, account))

    if (route === "DELETE /me") {
      await sql.query(`delete from ${SCHEMA}.accounts where id = $1`, [me])
      setSessionCookie(req, res, null)
      return send(res, 204)
    }

    if (route === "PUT /me/profile") {
      const profile = validProfile(await readJson(req))
      await sql.query(
        `insert into ${SCHEMA}.profiles
           (account_id, name, age, gender, city, pronouns, bio, photo, core_values, socials, prompts)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb)
         on conflict (account_id) do update set
           name = excluded.name, age = excluded.age, gender = excluded.gender,
           city = excluded.city, pronouns = excluded.pronouns, bio = excluded.bio,
           photo = excluded.photo, core_values = excluded.core_values, socials = excluded.socials,
           prompts = excluded.prompts, updated_at = now()`,
        [
          me, profile.name, profile.age, profile.gender, profile.city, profile.pronouns,
          profile.bio, profile.photo, profile.values,
          JSON.stringify(profile.socials), JSON.stringify(profile.prompts),
        ],
      )
      return send(res, 200, { profile: toOwnProfile((await loadProfile(sql, me))!) })
    }

    if (route === "PUT /me/location") {
      const body = await readJson(req)
      const clear = body.lat === null && body.lng === null
      const lat = Number(body.lat)
      const lng = Number(body.lng)
      if (!clear && (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180))
        throw new HttpError(400, "That location isn't valid.")
      await requireProfile(sql, me)
      // Rounded to about a kilometre; exact coordinates are never stored.
      await sql.query(
        `update ${SCHEMA}.profiles set lat = $2, lng = $3 where account_id = $1`,
        [me, clear ? null : Math.round(lat * 100) / 100, clear ? null : Math.round(lng * 100) / 100],
      )
      return send(res, 204)
    }

    if (route === "PUT /me/preferences") {
      const body = await readJson(req)
      const lens = body.lens && typeof body.lens === "object" ? JSON.stringify(body.lens) : null
      const priorities = Array.isArray(body.priorities) ? JSON.stringify(body.priorities.slice(0, 8)) : null
      if ((lens?.length ?? 0) > 2000) throw new HttpError(400, "Preferences are too large.")
      await sql.query(
        `insert into ${SCHEMA}.preferences (account_id, lens, priorities, paused, tour_seen)
         values ($1, $2::jsonb, $3::jsonb, coalesce($4, false), coalesce($5, false))
         on conflict (account_id) do update set
           lens = coalesce(excluded.lens, ${SCHEMA}.preferences.lens),
           priorities = coalesce(excluded.priorities, ${SCHEMA}.preferences.priorities),
           paused = coalesce($4, ${SCHEMA}.preferences.paused),
           tour_seen = coalesce($5, ${SCHEMA}.preferences.tour_seen)`,
        [
          me, lens, priorities,
          typeof body.paused === "boolean" ? body.paused : null,
          typeof body.tourSeen === "boolean" ? body.tourSeen : null,
        ],
      )
      return send(res, 204)
    }

    // ---- Discovery ------------------------------------------------------
    if (route === "GET /discover") {
      const [mine, candidates, passed] = (await Promise.all([
        requireProfile(sql, me),
        sql.query(
        `select p.*, a.last_active_at,
           exists (select 1 from ${SCHEMA}.likes l where l.from_id = p.account_id and l.to_id = $1) as likes_you
         from ${SCHEMA}.profiles p
         join ${SCHEMA}.accounts a on a.id = p.account_id
         left join ${SCHEMA}.preferences pref on pref.account_id = p.account_id
         where p.account_id <> $1
           and coalesce(pref.paused, false) = false
           and not exists (select 1 from ${SCHEMA}.likes l where l.from_id = $1 and l.to_id = p.account_id)
           and not exists (select 1 from ${SCHEMA}.passes x where x.from_id = $1 and x.to_id = p.account_id)
         order by a.last_active_at desc
         limit $2`,
        [me, DISCOVER_LIMIT],
        ),
        sql.query(
        `select p.*, a.last_active_at from ${SCHEMA}.passes x
         join ${SCHEMA}.profiles p on p.account_id = x.to_id
         join ${SCHEMA}.accounts a on a.id = x.to_id
         where x.from_id = $1
           and not exists (select 1 from ${SCHEMA}.likes l where l.from_id = $1 and l.to_id = x.to_id)
         order by x.created_at desc`,
        [me],
        ),
      ])) as [ProfileRow, ProfileRow[], ProfileRow[]]
      const people = candidates.map((row) => toPerson(row, mine)).sort((a, b) => b.match - a.match)
      return send(res, 200, { people, passed: passed.map((row) => toPerson(row, mine)) })
    }

    const like = path.match(/^\/(likes|passes|messages)\/([^/]+)(\/read)?$/)
    if (like) {
      const [, kind, other, read] = like
      if (!ID.test(other) || other === me) throw new HttpError(400, "Unknown person.")

      if (kind === "likes" && method === "POST") {
        const [, [target]] = await Promise.all([
          requireProfile(sql, me),
          sql.query(`select 1 from ${SCHEMA}.profiles where account_id = $1`, [other]),
        ])
        if (!target) throw new HttpError(404, "That profile is no longer available.")
        await sql.transaction([
          sql.query(`delete from ${SCHEMA}.passes where from_id = $1 and to_id = $2`, [me, other]),
          sql.query(
            `insert into ${SCHEMA}.likes (from_id, to_id) values ($1, $2) on conflict do nothing`,
            [me, other],
          ),
        ])
        return send(res, 200, { matched: await isMatch(sql, me, other) })
      }

      // Removing a connection also keeps them out of Discover.
      if (kind === "likes" && method === "DELETE") {
        await sql.transaction([
          sql.query(`delete from ${SCHEMA}.likes where from_id = $1 and to_id = $2`, [me, other]),
          sql.query(
            `insert into ${SCHEMA}.passes (from_id, to_id) values ($1, $2) on conflict do nothing`,
            [me, other],
          ),
        ])
        return send(res, 204)
      }

      if (kind === "passes" && method === "POST") {
        await sql.query(
          `insert into ${SCHEMA}.passes (from_id, to_id) values ($1, $2) on conflict do nothing`,
          [me, other],
        )
        return send(res, 204)
      }

      if (kind === "passes" && method === "DELETE") {
        await sql.query(`delete from ${SCHEMA}.passes where from_id = $1 and to_id = $2`, [me, other])
        return send(res, 204)
      }

      if (kind === "messages" && method === "POST" && !read) {
        if (!messageLimit(me)) throw new HttpError(429, "You're sending messages too quickly.")
        const body = text((await readJson(req)).text, 1000, "Message")
        if (!body) throw new HttpError(400, "Write a message first.")
        // Inserts only between mutual connections, checked in the same query.
        const [row] = await sql.query(
          `insert into ${SCHEMA}.messages (sender_id, recipient_id, body)
           select $1, $2, $3
           where exists (
             select 1 from ${SCHEMA}.likes a join ${SCHEMA}.likes b
               on b.from_id = a.to_id and b.to_id = a.from_id
             where a.from_id = $1 and a.to_id = $2
           )
           returning *`,
          [me, other, body],
        )
        if (!row) throw new HttpError(403, "You can only message mutual connections.")
        return send(res, 201, { message: toMessage(row, me) })
      }

      if (kind === "messages" && method === "POST" && read) {
        await sql.query(
          `update ${SCHEMA}.messages set read_at = now()
           where recipient_id = $1 and sender_id = $2 and read_at is null`,
          [me, other],
        )
        return send(res, 204)
      }
    }

    if (route === "DELETE /passes") {
      await sql.query(`delete from ${SCHEMA}.passes where from_id = $1`, [me])
      return send(res, 204)
    }

    if (route === "GET /inbox") {
      return send(res, 200, await inbox(sql, me))
    }

    const photo = path.match(/^\/photos\/([^/]+)$/)
    if (photo && method === "GET") {
      if (!ID.test(photo[1])) throw new HttpError(404, "No photo.")
      const [row] = await sql.query(
        `select photo from ${SCHEMA}.profiles where account_id = $1`,
        [photo[1]],
      )
      const match = (row?.photo as string | undefined)?.match(/^data:(image\/[a-z]+);base64,(.+)$/)
      if (!match) throw new HttpError(404, "No photo.")
      res.statusCode = 200
      res.setHeader("Content-Type", match[1])
      // The URL carries a version, so a changed photo gets a new URL.
      res.setHeader("Cache-Control", "private, max-age=86400")
      return res.end(Buffer.from(match[2], "base64"))
    }

    throw new HttpError(404, "Not found.")
  }

  async function mePayload(sql: Sql, account: { id: string; email: string }) {
    const [profile, [prefs]] = await Promise.all([
      loadProfile(sql, account.id),
      sql.query(
        `select lens, priorities, paused, tour_seen from ${SCHEMA}.preferences where account_id = $1`,
        [account.id],
      ),
    ])
    return {
      account,
      profile: profile ? toOwnProfile(profile) : null,
      preferences: prefs
        ? { lens: prefs.lens, priorities: prefs.priorities, paused: prefs.paused, tourSeen: prefs.tour_seen }
        : null,
    }
  }

  return (req, res, next) => {
    if (!req.url?.startsWith("/api/")) return next()
    handle(req, res).catch((error: unknown) => {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message })
      console.error("[api]", error)
      send(res, 500, { error: "Something went wrong on our side. Try again." })
    })
  }
}
