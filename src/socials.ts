// Social platforms people can show on their profile. Shared by the browser
// and the server, so a handle is checked the same way in both places.

type Platform = {
  name: string
  // Hosts a pasted link may use (without "www.").
  hosts: string[]
  // Example shown in the empty field.
  placeholder: string
  // A valid handle on this platform.
  handle: RegExp
  // Pulls the handle out of a link's path segments, or null if the link
  // isn't a profile.
  fromPath: (segments: string[]) => string | null
  // The public profile link, built only from a validated handle.
  url: (handle: string) => string
  // How the handle reads on a profile.
  display: (handle: string) => string
}

// Paths that look like a username but are site pages, not profiles.
const RESERVED = new Set([
  "about", "accounts", "explore", "home", "login", "logout", "search",
  "settings", "signup", "privacy", "terms", "help", "notifications",
  "messages", "share", "intent", "i", "p", "reel", "reels", "stories",
  "tv", "orgs", "features", "marketplace", "topics", "trending",
])

const first = (segments: string[]) => {
  const handle = segments[0]?.replace(/^@/, "")
  return handle && !RESERVED.has(handle.toLowerCase()) ? handle : null
}
const after = (prefix: string) => (segments: string[]) =>
  segments[0]?.toLowerCase() === prefix && segments[1] ? segments[1] : null
const at = (handle: string) => `@${handle}`

export const PLATFORMS: Platform[] = [
  {
    name: "Instagram",
    hosts: ["instagram.com"],
    placeholder: "@username or instagram.com/username",
    handle: /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/,
    fromPath: first,
    url: (h) => `https://www.instagram.com/${h}/`,
    display: at,
  },
  {
    name: "X",
    hosts: ["x.com", "twitter.com", "mobile.twitter.com"],
    placeholder: "@username or x.com/username",
    handle: /^[A-Za-z0-9_]{1,15}$/,
    fromPath: first,
    url: (h) => `https://x.com/${h}`,
    display: at,
  },
  {
    name: "LinkedIn",
    hosts: ["linkedin.com"],
    placeholder: "linkedin.com/in/your-name",
    handle: /^[A-Za-z0-9](?:[A-Za-z0-9-]{1,98}[A-Za-z0-9])?$/,
    fromPath: after("in"),
    url: (h) => `https://www.linkedin.com/in/${h}/`,
    display: (h) => `in/${h}`,
  },
  {
    name: "GitHub",
    hosts: ["github.com"],
    placeholder: "@username or github.com/username",
    handle: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/,
    fromPath: first,
    url: (h) => `https://github.com/${h}`,
    display: at,
  },
  {
    name: "DEV",
    hosts: ["dev.to"],
    placeholder: "@username or dev.to/username",
    handle: /^[A-Za-z0-9_]{2,30}$/,
    fromPath: first,
    url: (h) => `https://dev.to/${h}`,
    display: at,
  },
  {
    name: "Spotify",
    hosts: ["open.spotify.com", "spotify.com"],
    placeholder: "open.spotify.com/user/…",
    handle: /^[A-Za-z0-9._-]{1,64}$/,
    fromPath: after("user"),
    url: (h) => `https://open.spotify.com/user/${h}`,
    display: (h) => h,
  },
  {
    name: "Letterboxd",
    hosts: ["letterboxd.com", "boxd.it"],
    placeholder: "@username or letterboxd.com/username",
    handle: /^[A-Za-z0-9_]{2,15}$/,
    fromPath: first,
    url: (h) => `https://letterboxd.com/${h}/`,
    display: at,
  },
  {
    name: "Goodreads",
    hosts: ["goodreads.com"],
    placeholder: "goodreads.com/user/show/12345-name",
    handle: /^\d{1,12}(?:-[A-Za-z0-9-]{1,60})?$/,
    fromPath: (segments) =>
      segments[0] === "user" && segments[1] === "show" ? (segments[2] ?? null) : null,
    url: (h) => `https://www.goodreads.com/user/show/${h}`,
    display: (h) => h.replace(/^\d+-?/, "") || `#${h}`,
  },
]

const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a")

export const PLATFORM_NAMES = PLATFORMS.map((platform) => platform.name)

export function platform(name: string) {
  return PLATFORMS.find((item) => item.name === name)
}

export type SocialCheck =
  | { ok: true; handle: string }
  | { ok: false; error: string }

/**
 * Accepts a handle ("@name", "name") or a link to a profile on this platform
 * and returns the bare handle. Links to any other site are rejected.
 */
export function checkSocial(name: string, input: string): SocialCheck {
  const target = platform(name)
  if (!target) return { ok: false, error: `${name} isn't a supported account.` }
  const value = input.trim()
  if (!value) return { ok: true, handle: "" }

  let handle: string | null = value.replace(/^@/, "")
  // Handles never contain "/" or ":", so anything with them is a link.
  // A bare site name ("github.com") is treated as a link too.
  const knownHost = PLATFORMS.some((item) =>
    item.hosts.includes(value.toLowerCase().replace(/^www\./, "")),
  )
  const looksLikeLink = /[/:]/.test(value) || knownHost

  if (looksLikeLink) {
    let url: URL
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`)
    } catch {
      return { ok: false, error: `That isn't a valid ${name} link.` }
    }
    if (url.protocol !== "https:" && url.protocol !== "http:")
      return { ok: false, error: `That isn't a valid ${name} link.` }
    const host = url.hostname.toLowerCase().replace(/^www\./, "")
    if (!target.hosts.includes(host))
      return { ok: false, error: `Use ${article(name)} ${name} link (${target.hosts[0]}), not ${host}.` }
    let segments: string[]
    try {
      segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent)
    } catch {
      return { ok: false, error: `That isn't a valid ${name} link.` }
    }
    handle = target.fromPath(segments)
    if (!handle) return { ok: false, error: `That ${name} link isn't a profile.` }
  }

  if (!target.handle.test(handle))
    return {
      ok: false,
      error: `That isn't a valid ${name} ${looksLikeLink ? "profile link" : "username"}. Try ${target.placeholder}.`,
    }
  return { ok: true, handle }
}

export function socialUrl(name: string, handle: string) {
  const target = platform(name)
  return target && target.handle.test(handle) ? target.url(handle) : null
}

export function socialDisplay(name: string, handle: string) {
  return platform(name)?.display(handle) ?? handle
}
