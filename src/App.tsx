import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import PresentationBoard from "./PresentationBoard"
import { ApiError, api, photoUrl } from "./api"
import {
  PLATFORM_NAMES,
  checkSocial,
  platform,
  socialDisplay,
  socialUrl,
} from "./socials"
import Tour, { type TourStep } from "./Tour"

type Page =
  | "discover"
  | "connections"
  | "messages"
  | "profile"
  | "preferences"
  | "onboarding"
type ViewMode = "app" | "board"
type Gender = "Women" | "Men" | "Non-binary"
type GenderChoice = Gender | "Everyone"
type ConnectionTab = "All" | "New" | "Talking"
type IconProps = {
  name: string
  className?: string
}
type Social = {
  name: string
  handle: string
}
type Person = {
  id: string
  name: string
  age: number
  gender: Gender
  city: string
  // Null when either person hasn't shared a location.
  miles: number | null
  match: number
  image: string
  bio: string
  values: string[]
  socials: Social[]
  prompts: string[]
  reasons: [string, string][]
  opener: string
  voiceSeconds: number
  verified: boolean
  online: boolean
  activeToday: boolean
  likesYou: boolean
}
type ChatMessage = {
  id: string
  from: "me" | "them"
  text: string
  at: number
}
type Thread = {
  messages: ChatMessage[]
  unread: number
  online: boolean
}
type ProfileSocial = {
  name: string
  handle: string
  connected: boolean
}
type ProfilePrompt = {
  q: string
  a: string
}
type Profile = {
  name: string
  age: number
  gender: Gender | ""
  city: string
  pronouns: string
  bio: string
  photo: string
  values: string[]
  socials: ProfileSocial[]
  prompts: ProfilePrompt[]
  hasLocation: boolean
}
type Lens = {
  genders: GenderChoice[]
  ageMin: number
  ageMax: number
  distance: number
  verifiedOnly: boolean
  socialOnly: boolean
}
type HiddenPerson = {
  person: Person
  reasons: string[]
}
type Account = { id: string; email: string }
type Coords = { lat: number; lng: number }
type MePayload = {
  account: Account
  profile: Profile | null
  preferences: {
    lens: Partial<Lens> | null
    priorities: string[] | null
    paused: boolean
    tourSeen: boolean
  } | null
}
type Session =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "offline"; message: string }
  | { status: "ready"; account: Account }
type Notice = {
  text: string
  actionLabel?: string
  onAction?: () => void
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const MIN_SOCIALS = 2
const MAX_PRIORITIES = 5
const ONBOARDING_STEPS = 4
const BOARD_HASH = "#board"
const ALL_GENDERS: Gender[] = ["Women", "Men", "Non-binary"]
// How someone identifies, stored with the same ids the lens filters on.
const IDENTITY_OPTIONS: { id: Gender; label: string }[] = [
  { id: "Women", label: "Woman" },
  { id: "Men", label: "Man" },
  { id: "Non-binary", label: "Non-binary" },
]
const MAX_DISTANCE = 100
const INBOX_POLL_MS = 4000
const DISCOVER_POLL_MS = 60_000
const CONNECTION_TABS: ConnectionTab[] = ["All", "New", "Talking"]
const VALUE_OPTIONS = [
  "Curiosity",
  "Kindness",
  "Ambition",
  "Community",
  "Adventure",
  "Stability",
  "Creativity",
  "Family",
]
const GENDER_OPTIONS: { id: GenderChoice; label: string }[] = [
  { id: "Women", label: "Women" },
  { id: "Men", label: "Men" },
  { id: "Non-binary", label: "Non-binary people" },
  { id: "Everyone", label: "Everyone" },
]
const PRIORITY_OPTIONS = [
  "Emotional availability",
  "Similar lifestyle",
  "Family goals",
  "Politics",
  "Creativity",
  "Faith",
  "Adventure",
  "Career rhythm",
]
const DATE_IDEAS = [
  { idea: "Coffee and a walk", when: "This weekend" },
  { idea: "Visit a small gallery", when: "Saturday afternoon" },
  { idea: "Drinks and live music", when: "Friday evening" },
]

// Everyone the app currently knows about (deck, passed, connections), filled
// from the API. App replaces it on every render before any page reads it.
let PEOPLE_BY_ID: Record<string, Person | undefined> = {}
const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to Date Seriously",
    body: "Fewer swipes, more context. Here is a one-minute look at how it works.",
  },
  {
    target: "[data-tour='intro']",
    title: "One introduction at a time",
    body: "Each day brings a short, curated deck. Take in the person before you decide anything.",
  },
  {
    target: "[data-tour='why']",
    title: "Why you might click",
    body: "Compatibility is explained in plain words: shared values, shared obsessions, and everyday fit.",
  },
  {
    target: "[data-tour='actions']",
    title: "Pass, read more, or be intrigued",
    body: "A pass can be undone. Being intrigued opens a conversation, and there is no countdown.",
  },
  {
    target: "[data-tour='nav-connections']",
    title: "Your connections",
    body: "Everyone you are intrigued by lands here, sorted into new and talking.",
  },
  {
    target: "[data-tour='nav-messages']",
    title: "Conversations",
    body: "Write when you have the space. You can suggest a low-pressure first date from any chat.",
  },
  {
    target: "[data-tour='preferences']",
    title: "Tune your lens",
    body: "Set who you'd like to meet, how far away, and what matters. You always see who was left out and why.",
  },
  {
    target: "[data-tour='nav-profile']",
    title: "Tell your story",
    body: "Add values, prompts, and the corners of the internet that feel like you. You can replay this tour from your profile.",
  },
]
const INITIAL_PRIORITIES = [
  "Emotional availability",
  "Similar lifestyle",
  "Family goals",
  "Creativity",
]
const INITIAL_LENS: Lens = {
  genders: ["Everyone"],
  ageMin: 18,
  ageMax: 70,
  distance: 50,
  verifiedOnly: false,
  socialOnly: false,
}

const SOCIAL_OPTIONS = PLATFORM_NAMES
const PROMPT_QUESTIONS = [
  "A relationship feels right when…",
  "A small thing I love…",
  "I'm currently learning…",
]
// Nothing is pre-filled: people build their own profile in onboarding.
const INITIAL_PROFILE: Profile = {
  name: "",
  age: 0,
  gender: "",
  city: "",
  pronouns: "",
  bio: "",
  photo: "",
  values: [],
  socials: SOCIAL_OPTIONS.map((name) => ({
    name,
    handle: "",
    connected: false,
  })),
  prompts: PROMPT_QUESTIONS.map((q) => ({ q, a: "" })),
  hasLocation: false,
}

function validAge(age: number) {
  return Number.isInteger(age) && age >= 18 && age <= 99
}

// An account counts as connected once it has a valid handle or link.
function withHandle(socials: ProfileSocial[], name: string, handle: string) {
  return socials.map((social) => {
    if (social.name !== name) return social
    const check = checkSocial(name, handle)
    return { ...social, handle, connected: check.ok && check.handle !== "" }
  })
}

// The first account whose handle or link doesn't check out, if any.
function socialProblem(socials: ProfileSocial[]) {
  for (const social of socials) {
    const check = checkSocial(social.name, social.handle)
    if (!check.ok) return check.error
  }
  return null
}

function cleanProfile(profile: Profile): Profile {
  return {
    ...profile,
    name: profile.name.trim(),
    city: profile.city.trim(),
    pronouns: profile.pronouns.trim(),
    bio: profile.bio.trim(),
    // Links are reduced to the bare handle; the profile URL is rebuilt from it.
    socials: profile.socials.map((social) => {
      const check = checkSocial(social.name, social.handle)
      const handle = check.ok ? check.handle : social.handle.trim()
      return { ...social, handle, connected: check.ok && handle !== "" }
    }),
    prompts: profile.prompts.map((prompt) => ({
      ...prompt,
      a: prompt.a.trim(),
    })),
  }
}

// Stands in for a message until the server confirms it with a real id.
function tempMessageId() {
  return `pending-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

// Profiles from the server always list every prompt and social option.
function withDefaults(profile: Profile): Profile {
  return {
    ...INITIAL_PROFILE,
    ...profile,
    socials: SOCIAL_OPTIONS.map(
      (name) =>
        profile.socials.find((social) => social.name === name) ?? {
          name,
          handle: "",
          connected: false,
        },
    ),
    prompts: PROMPT_QUESTIONS.map(
      (q) => profile.prompts.find((prompt) => prompt.q === q) ?? { q, a: "" },
    ),
  }
}

function fromServer(person: Person): Person {
  return { ...person, image: photoUrl(person.image) }
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong."
}

// Location is rounded on the server; it is only used for distance.
function requestPosition() {
  return new Promise<Coords>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser can't share a location."))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => reject(new Error("Location permission was not given.")),
      { maximumAge: 10 * 60_000, timeout: 15_000 },
    )
  })
}

function personById(id: string) {
  return PEOPLE_BY_ID[id]
}

function profileDepth(profile: Profile) {
  const socials = profile.socials.filter((social) => social.connected).length
  const prompts = profile.prompts.filter((prompt) => prompt.a.trim()).length
  const values = Math.min(profile.values.length, 4)
  const bio = profile.bio.trim() ? 1 : 0
  const photo = profile.photo ? 1 : 0
  return Math.min(
    100,
    10 + photo * 10 + bio * 15 + values * 5 + socials * 6 + prompts * 7,
  )
}

function connectionStatus(thread: Thread | undefined) {
  if (!thread || !thread.messages.some((message) => message.from === "me"))
    return "new"
  return "talking"
}

function Icon({ name, className = "size-5" }: IconProps) {
  const paths: Record<string, ReactNode> = {
    discover: (
      <>
        <path d="M12 2 9.4 9.4 2 12l7.4 2.6L12 22l2.6-7.4L22 12l-7.4-2.6L12 2Z" />
        <circle cx="12" cy="12" r="2" />
      </>
    ),
    people: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    message: (
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z" />
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
        <path d="M1 14h6M9 8h6M17 16h6" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    play: <path d="m9 7 8 5-8 5V7Z" />,
    pause: (
      <>
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </>
    ),
    x: <path d="m7 7 10 10M17 7 7 17" />,
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    spark: (
      <path d="m12 3 1.4 4.2L18 9l-4.6 1.8L12 15l-1.4-4.2L6 9l4.6-1.8L12 3Z" />
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1 1" />
        <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1-1" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4 20-7Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
    back: <path d="m15 18-6-6 6-6" />,
    undo: (
      <>
        <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
        <path d="M8 5 4 9l4 4" />
      </>
    ),
    layout: (
      <>
        <rect x="3" y="4" width="7" height="16" rx="2" />
        <rect x="14" y="4" width="7" height="16" rx="2" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M10 11v6M14 11v6" />
        <path d="m6 7 1 13h10l1-13M9 7V4h6v3" />
      </>
    ),
    camera: (
      <>
        <path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      </>
    ),
  }
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function AppIcon({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      role="img"
      aria-label="Date Seriously"
    >
      <rect width="32" height="32" rx="9" fill="#F06744" />
      <path
        d="M8.2 9.2c0-1.1.9-2 2-2h2.1c2.6 0 4.7 2.1 4.7 4.7v1.4c0 2.7-2.2 4.9-4.9 4.9H8.2v-9Z"
        fill="#FFFDF8"
      />
      <path
        d="M23.8 22.8c0 1.1-.9 2-2 2h-2.1c-2.6 0-4.7-2.1-4.7-4.7v-1.4c0-2.7 2.2-4.9 4.9-4.9h3.9v9Z"
        fill="#201E1A"
      />
      <path
        d="M16 13.3c-1.4-2-4.8-1.1-4.8 1.4 0 2.2 2.5 4 4.8 5.7 2.3-1.7 4.8-3.5 4.8-5.7 0-2.5-3.4-3.4-4.8-1.4Z"
        fill="#F8C8B9"
      />
    </svg>
  )
}

const BTN =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
const BTN_PRIMARY = `${BTN} bg-[#f06744] text-white shadow-[0_8px_20px_rgba(240,103,68,0.25)] hover:bg-[#e2582f]`
const BTN_DARK = `${BTN} bg-[#201e1a] text-white hover:bg-[#3a362f]`
const BTN_GHOST = `${BTN} border border-[#d4d0c6] bg-white text-[#201e1a] hover:border-[#9d9890]`
const CARD = "rounded-[24px] border border-[#dcd8ce] bg-[#fffdf8]"
const INPUT =
  "w-full rounded-xl border border-[#dcd8ce] bg-white px-3 py-2.5 text-base outline-none transition placeholder:text-[#a8a399] sm:text-sm focus:border-[#f06744] focus:ring-2 focus:ring-[#f06744]/20"
const WAVE = [
  38, 62, 90, 54, 76, 100, 44, 84, 70, 30, 82, 58, 40, 68, 92, 50, 64, 80, 46,
  72, 96, 56, 36, 66, 88, 48, 60, 34,
]

function lastOf<T>(items: T[]): T | undefined {
  return items[items.length - 1]
}

function joinList(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

function formatAgo(at: number, now: number) {
  const diff = Math.max(0, now - at)
  if (diff < MINUTE) return "Now"
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`
  if (diff < 24 * HOUR) return `${Math.floor(diff / HOUR)}h`
  if (diff < 48 * HOUR) return "Yesterday"
  return new Date(at).toLocaleDateString([], { month: "short", day: "numeric" })
}

function formatClock(at: number) {
  return new Date(at).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })
}

function formatDuration(seconds: number) {
  return `0:${String(Math.floor(seconds)).padStart(2, "0")}`
}

function lastActivity(thread: Thread | undefined) {
  return thread ? (lastOf(thread.messages)?.at ?? 0) : 0
}

function matchTier(match: number) {
  if (match >= 90)
    return {
      title: "Rare compatibility",
      copy: "You align where it matters.",
      badge: "Top match",
    }
  if (match >= 85)
    return {
      title: "Strong compatibility",
      copy: "Plenty of common ground to start from.",
      badge: null,
    }
  return {
    title: "Promising compatibility",
    copy: "Enough overlap to be worth a conversation.",
    badge: null,
  }
}

function conversationStarters(person: Person) {
  const value = person.values[0]
  const starters = ["What does a good weekend look like for you?"]
  if (value)
    starters.unshift(
      `What does ${value.toLowerCase()} look like in your everyday life?`,
    )
  return starters
}

function depthTips(profile: Profile) {
  const tips: string[] = []
  if (!profile.photo) tips.push("Add a photo")
  if (!profile.bio.trim()) tips.push("Write a short bio")
  if (profile.values.length < 4)
    tips.push(
      `Add ${plural(4 - profile.values.length, "more value", "more values")}`,
    )
  const offline = profile.socials.find((social) => !social.connected)
  if (offline) tips.push(`Add your ${offline.name}`)
  const blank = profile.prompts.filter((prompt) => !prompt.a.trim()).length
  if (blank) tips.push(`Answer ${plural(blank, "more prompt", "more prompts")}`)
  return tips
}

function normalizeGenders(list: GenderChoice[]): GenderChoice[] {
  const picked = ALL_GENDERS.filter((gender) => list.includes(gender))
  if (
    list.includes("Everyone") ||
    picked.length === 0 ||
    picked.length === ALL_GENDERS.length
  )
    return ["Everyone"]
  return picked
}

function lensGaps(person: Person, lens: Lens) {
  const gaps: string[] = []
  if (!lens.genders.includes("Everyone") && !lens.genders.includes(person.gender))
    gaps.push("outside who you'd like to meet")
  if (person.age < lens.ageMin || person.age > lens.ageMax)
    gaps.push(`age ${person.age}`)
  if (person.miles !== null && person.miles > lens.distance)
    gaps.push(`${person.miles} mi away`)
  if (lens.socialOnly && person.socials.length < MIN_SOCIALS)
    gaps.push(`fewer than ${MIN_SOCIALS} connected accounts`)
  return gaps
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener("change", notify)
      return () => list.removeEventListener("change", notify)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <AppIcon />
      <span className="font-serif text-[22px] font-semibold tracking-[-0.04em] max-[359px]:hidden sm:text-[25px]">
        date seriously
      </span>
    </div>
  )
}

function Photo({
  src,
  name,
  decorative = false,
  className = "",
}: {
  src: string
  name: string
  decorative?: boolean
  className?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!src || failedSrc === src) {
    return (
      <span
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : name}
        aria-hidden={decorative || undefined}
        className={`grid place-items-center bg-[#e4dccf] font-serif font-semibold text-[#8a8377] [container-type:size] ${className}`}
      >
        <span className="text-[42cqmin] leading-none">{name.charAt(0)}</span>
      </span>
    )
  }
  return (
    <img
      src={src}
      alt={decorative ? "" : name}
      onError={() => setFailedSrc(src)}
      className={`object-cover ${className}`}
    />
  )
}

function Pill({
  children,
  active = false,
  onClick,
}: {
  children: ReactNode
  active?: boolean
  onClick?: () => void
}) {
  const className = `rounded-full border px-4 py-2 text-sm font-semibold transition ${
    active
      ? "border-[#201e1a] bg-[#201e1a] text-white"
      : `border-[#dcd8ce] bg-white text-[#625e57] ${
          onClick ? "hover:border-[#9d9890] hover:text-[#201e1a]" : ""
        }`
  }`
  if (!onClick) return <span className={className}>{children}</span>
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={className}
    >
      {children}
    </button>
  )
}

function Toggle({
  on,
  setOn,
  label,
}: {
  on: boolean
  setOn: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      onClick={() => setOn(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
        on ? "bg-[#f06744]" : "bg-[#d5d1c8]"
      }`}
      aria-checked={on}
      aria-label={label}
    >
      <span
        className={`absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform ${
          on ? "translate-x-5" : ""
        }`}
      />
    </button>
  )
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8d887f]">
      {children}
    </p>
  )
}

function PageTitle({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string
  title: string
  copy?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f06744]">
          <span className="h-px w-6 bg-current" />
          {eyebrow}
        </div>
        <h1 className="font-serif text-[32px] leading-[1.1] tracking-[-0.035em] sm:text-[36px] md:text-[46px]">
          {title}
        </h1>
        {copy && (
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#77736b]">
            {copy}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

function Modal({
  close,
  title,
  children,
}: {
  close: () => void
  title: string
  children: ReactNode
}) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    panel.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close()
        return
      }
      if (event.key !== "Tab" || !panel.current) return
      const focusable = panel.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href], input, textarea, select",
      )
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [close])

  return (
    <div
      className="fixed inset-0 z-50 grid animate-fade place-items-end bg-[#201e1a]/55 backdrop-blur-sm sm:place-items-center sm:p-4"
      onMouseDown={close}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="scroll-soft max-h-[88dvh] w-full animate-sheet overflow-y-auto rounded-t-[28px] bg-[#fffdf8] p-6 shadow-2xl outline-none sm:max-w-lg sm:rounded-[28px] sm:p-7"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-serif text-[26px] leading-tight sm:text-3xl">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-[#dcd8ce] transition hover:border-[#9d9890]"
          >
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Header({
  page,
  setPage,
  unread,
  profile,
  onBoard,
}: {
  page: Page
  setPage: (page: Page) => void
  unread: number
  profile: Profile
  onBoard: () => void
}) {
  const nav: [Page, string, string][] = [
    ["discover", "discover", "Discover"],
    ["connections", "people", "Connections"],
    ["messages", "message", "Messages"],
  ]
  return (
    <header className="fixed inset-x-0 top-0 z-40 h-[74px] border-b border-[#ddd9cf] bg-[#f5f3ed]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-5 lg:px-10">
        <button
          type="button"
          onClick={() => setPage("discover")}
          aria-label="Go to Discover"
          className="rounded-xl"
        >
          <Brand />
        </button>
        <nav
          className="hidden items-center gap-1 rounded-full border border-[#ddd9cf] bg-white/70 p-1 md:flex"
          aria-label="Primary"
        >
          {nav.map(([id, icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPage(id)}
              aria-current={page === id ? "page" : undefined}
              data-tour={`nav-${id}`}
              className={`relative flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition lg:px-4 ${
                page === id
                  ? "bg-[#201e1a] text-white"
                  : "text-[#77736b] hover:bg-[#f2efe8] hover:text-[#201e1a]"
              }`}
            >
              <Icon name={icon} className="hidden size-4 lg:block" />
              {label}
              {id === "messages" && unread > 0 && (
                <span
                  className="grid min-w-5 place-items-center rounded-full bg-[#f06744] px-1.5 text-[10px] font-bold leading-5 text-white"
                  aria-label={`${unread} unread`}
                >
                  {unread}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBoard}
            aria-label="Open the design board"
            title="Design board"
            className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-full border border-[#d8d4ca] bg-white text-sm font-semibold text-[#625e57] transition hover:border-[#9d9890] hover:text-[#201e1a] xl:px-4"
          >
            <Icon name="layout" className="size-4" />
            <span className="hidden xl:inline">Design board</span>
          </button>
          <button
            type="button"
            onClick={() => setPage("preferences")}
            aria-current={page === "preferences" ? "page" : undefined}
            aria-label="Preferences"
            data-tour="preferences"
            className={`flex h-10 min-w-10 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition sm:px-4 md:px-0 lg:px-4 ${
              page === "preferences"
                ? "border-[#201e1a] bg-[#201e1a] text-white"
                : "border-[#d8d4ca] bg-white hover:border-[#9d9890]"
            }`}
          >
            <Icon name="sliders" className="size-4" />
            <span className="hidden sm:inline md:hidden lg:inline">Preferences</span>
          </button>
          <button
            type="button"
            onClick={() => setPage("profile")}
            aria-current={page === "profile" ? "page" : undefined}
            aria-label="Your profile"
            data-tour="nav-profile"
            className={`size-10 shrink-0 overflow-hidden rounded-full ring-offset-2 ring-offset-[#f5f3ed] transition ${
              page === "profile"
                ? "ring-2 ring-[#f06744]"
                : "hover:ring-2 hover:ring-[#d5d1c8]"
            }`}
          >
            <Photo
              src={profile.photo}
              name={profile.name || "You"}
              decorative
              className="size-full"
            />
          </button>
        </div>
      </div>
    </header>
  )
}

function MobileNav({
  page,
  setPage,
  unread,
}: {
  page: Page
  setPage: (page: Page) => void
  unread: number
}) {
  const items: [Page, string, string][] = [
    ["discover", "discover", "Discover"],
    ["connections", "people", "People"],
    ["messages", "message", "Messages"],
    ["profile", "user", "Profile"],
  ]
  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-40 flex gap-1 rounded-[22px] border border-[#d8d4ca] bg-[#fffdf8]/95 p-1.5 shadow-xl backdrop-blur md:hidden"
      aria-label="Mobile"
    >
      {items.map(([id, icon, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => setPage(id)}
          aria-current={page === id ? "page" : undefined}
          data-tour={`nav-${id}`}
          className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[10px] font-bold transition ${
            page === id ? "bg-[#201e1a] text-white" : "text-[#77736b]"
          }`}
        >
          <span className="relative">
            <Icon name={icon} />
            {id === "messages" && unread > 0 && (
              <span
                className="absolute -right-2 -top-1.5 grid min-w-4 place-items-center rounded-full bg-[#f06744] px-1 text-[9px] leading-4 text-white"
                aria-label={`${unread} unread`}
              >
                {unread}
              </span>
            )}
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}

function MatchRing({ value }: { value: number }) {
  const radius = 28
  const circumference = 2 * Math.PI * radius
  return (
    <div
      className="relative grid size-16 shrink-0 place-items-center"
      role="img"
      aria-label={`${value}% match`}
    >
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#f3e3da"
          strokeWidth="4"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#f06744"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
        />
      </svg>
      <span className="font-serif text-xl font-bold">
        {value}
        <small className="text-[10px]">%</small>
      </span>
    </div>
  )
}

function VoiceNote({ name, seconds }: { name: string; seconds: number }) {
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(
      () => setElapsed((current) => current + 0.25),
      250,
    )
    return () => window.clearInterval(id)
  }, [playing])

  useEffect(() => {
    if (elapsed < seconds) return
    setPlaying(false)
    setElapsed(0)
  }, [elapsed, seconds])

  const started = playing || elapsed > 0
  const played = Math.ceil((elapsed / seconds) * WAVE.length)

  return (
    <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#eee9fc] p-3">
      <button
        type="button"
        onClick={() => setPlaying((value) => !value)}
        aria-label={
          playing ? `Pause ${name}'s voice note` : `Play ${name}'s voice note`
        }
        className="grid size-11 shrink-0 place-items-center rounded-full bg-[#7356bd] text-white transition hover:bg-[#5f44a6] active:scale-95"
      >
        <Icon name={playing ? "pause" : "play"} className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <b className="truncate text-xs">A voice note from {name}</b>
          <small className="shrink-0 font-semibold tabular-nums text-[#7356bd]">
            {started
              ? `${formatDuration(elapsed)} / ${formatDuration(seconds)}`
              : formatDuration(seconds)}
          </small>
        </div>
        <div
          className="mt-2 flex h-5 items-center justify-between"
          aria-hidden="true"
        >
          {WAVE.map((height, index) => (
            <span
              key={index}
              className={`w-[3px] shrink-0 rounded-full transition-colors ${
                index < played ? "bg-[#7356bd]" : "bg-[#7356bd]/30"
              }`}
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function DiscoverPage({
  person,
  paused,
  hidden,
  queueEmpty,
  passedCount,
  fitCount,
  myValues,
  onPass,
  onLike,
  onOpenStory,
  onPeek,
  onResume,
  onWiden,
  onConnections,
  onReviewPassed,
  onPreferences,
}: {
  person: Person | null
  paused: boolean
  hidden: HiddenPerson[]
  queueEmpty: boolean
  passedCount: number
  fitCount: number
  myValues: string[]
  onPass: (id: string) => void
  onLike: (id: string) => void
  onOpenStory: (id: string) => void
  onPeek: (person: Person, social: Social) => void
  onResume: () => void
  onWiden: () => void
  onConnections: () => void
  onReviewPassed: () => void
  onPreferences: () => void
}) {
  const [leaving, setLeaving] = useState<"pass" | "like" | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  useEffect(() => {
    setLeaving(null)
  }, [person?.id])

  const copy = paused
    ? "Discovery is paused. Your connections stay right where you left them."
    : queueEmpty
      ? "You're caught up. New members show up here as they join."
      : person
        ? `${plural(fitCount, "person fits", "people fit")} your lens today.`
        : "Nobody left in today's deck fits this lens."

  function act(kind: "pass" | "like") {
    if (!person || leaving) return
    const id = person.id
    setLeaving(kind)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setLeaving(null)
      if (kind === "pass") onPass(id)
      else onLike(id)
    }, 280)
  }

  const tier = person ? matchTier(person.match) : null
  const shared = person
    ? person.values.filter((value) => myValues.includes(value))
    : []

  return (
    <>
      <PageTitle
        eyebrow="Today's introductions"
        title="Meet the person, not the profile picture."
        copy={copy}
      />
      {paused && (
        <section
          className={`grid min-h-[420px] place-items-center p-8 text-center ${CARD}`}
        >
          <div>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#fff0e8] text-[#f06744]">
              <Icon name="pause" className="size-6" />
            </span>
            <h2 className="mt-5 font-serif text-4xl">Discovery is paused</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#77736b]">
              Your profile is hidden. Messages you already started are still
              open.
            </p>
            <button
              type="button"
              onClick={onResume}
              className={`mt-6 h-12 px-6 ${BTN_PRIMARY}`}
            >
              Resume discovery
            </button>
          </div>
        </section>
      )}
      {!paused && person && tier && (
        <article
          key={person.id}
          className={`grid animate-rise grid-cols-1 overflow-hidden rounded-[26px] border border-[#dcd8ce] bg-[#fffdf8] shadow-[0_20px_60px_rgba(52,45,35,0.08)] transition duration-300 lg:min-h-[630px] lg:grid-cols-[0.82fr_1.18fr] ${
            leaving === "pass" ? "-translate-x-8 -rotate-1 opacity-0" : ""
          } ${leaving === "like" ? "translate-x-8 rotate-1 opacity-0" : ""}`}
        >
          <div
            className="relative min-h-[360px] overflow-hidden bg-[#d8d1c6] sm:min-h-[420px]"
            data-tour="intro"
          >
            <Photo
              src={person.image}
              name={person.name}
              className="absolute inset-0 size-full object-[50%_22%]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/70" />
            <div className="absolute inset-x-5 top-5 flex items-center justify-between gap-2">
              {person.likesYou ? (
                <span className="flex items-center gap-2 rounded-full bg-[#f06744] px-3 py-2 text-xs font-bold text-white">
                  <Icon name="heart" className="size-3.5" />
                  Intrigued by you
                </span>
              ) : person.activeToday ? (
                <span className="flex items-center gap-2 rounded-full bg-[#fffdf8]/90 px-3 py-2 text-xs font-bold backdrop-blur">
                  <i className="size-2 rounded-full bg-[#4d9e78]" />
                  {person.online ? "Active now" : "Active today"}
                </span>
              ) : (
                <span />
              )}
              <span className="rounded-full bg-[#201e1a]/55 px-3 py-2 text-xs font-bold text-white backdrop-blur">
                1 of {fitCount}
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-7">
              <h2 className="flex items-center gap-2.5 font-serif text-4xl sm:text-5xl">
                {person.name}, {person.age}
                {person.verified && (
                  <span
                    className="grid size-6 place-items-center rounded-full bg-[#4d9e78] text-white"
                    title="Verified"
                  >
                    <Icon name="check" className="size-3.5" />
                    <span className="sr-only">Verified</span>
                  </span>
                )}
              </h2>
              {(person.city || person.miles !== null) && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
                  <Icon name="pin" className="size-4" />
                  {[
                    person.city,
                    person.miles !== null && `${person.miles} mi away`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col p-5 sm:p-6 md:p-9">
            <div className="mb-7 flex items-center justify-between gap-3 border-b border-[#e5e1d7] pb-6">
              <div className="flex items-center gap-4">
                <MatchRing value={person.match} />
                <div>
                  <h3 className="font-serif text-xl font-semibold">
                    {tier.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#77736b]">{tier.copy}</p>
                </div>
              </div>
              {tier.badge && (
                <span className="hidden shrink-0 rounded-full bg-[#fff0e8] px-3 py-1.5 text-xs font-bold text-[#c64e31] sm:block">
                  {tier.badge}
                </span>
              )}
            </div>
            <div className="grid flex-1 grid-cols-1 gap-8 xl:grid-cols-2">
              <div>
                <Label>In their own words</Label>
                {person.bio ? (
                  <p className="font-serif text-[22px] leading-snug sm:text-2xl">
                    “{person.bio}”
                  </p>
                ) : (
                  <p className="text-sm text-[#8d887f]">
                    {person.name} hasn't written a bio yet. Their values and
                    answers say the rest.
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  {person.values.map((value) =>
                    shared.includes(value) ? (
                      <span
                        key={value}
                        className="flex items-center gap-1.5 rounded-full border border-[#cfc3f3] bg-[#eee9fc] px-3 py-1.5 text-xs font-bold text-[#5b41a3]"
                      >
                        <Icon name="check" className="size-3" />
                        {value}
                      </span>
                    ) : (
                      <span
                        key={value}
                        className="rounded-full border border-[#dcd8ce] px-3 py-1.5 text-xs font-semibold"
                      >
                        {value}
                      </span>
                    ),
                  )}
                </div>
                {shared.length > 0 && (
                  <p className="mt-2.5 text-xs text-[#77736b]">
                    {plural(shared.length, "value", "values")} you also chose
                    for yourself.
                  </p>
                )}
                {person.voiceSeconds > 0 && (
                  <VoiceNote name={person.name} seconds={person.voiceSeconds} />
                )}
              </div>
              <div className="border-t border-[#e5e1d7] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <div data-tour="why">
                  <Label>Why you might click</Label>
                  {person.reasons.map(([label, value]) => (
                    <div key={value} className="mb-4 flex gap-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#dff0e5] text-[#347356]">
                        <Icon name="check" className="size-3.5" />
                      </span>
                      <div>
                        <p className="text-xs text-[#8d887f]">{label}</p>
                        <b className="text-sm">{value}</b>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 border-t border-[#e5e1d7] pt-5">
                  <div className="flex items-start justify-between gap-3">
                    <Label>Life beyond this app</Label>
                    {person.verified && (
                      <small className="flex items-center gap-1 text-[11px] font-bold text-[#347356]">
                        <Icon name="shield" className="size-3.5" />
                        Verified
                      </small>
                    )}
                  </div>
                  {person.socials.length === 0 && (
                    <p className="text-xs text-[#8d887f]">
                      No accounts shared yet.
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {person.socials.map((social) => (
                      <button
                        key={social.name}
                        type="button"
                        onClick={() => onPeek(person, social)}
                        className="rounded-xl border border-[#e1ddd4] bg-white p-2.5 text-left text-xs font-bold transition hover:-translate-y-0.5 hover:border-[#c9c4b9] hover:shadow-md"
                      >
                        {social.name}
                        <span className="mt-1 block truncate text-[10px] font-normal text-[#8d887f]">
                          {socialDisplay(social.name, social.handle)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div
              className="mt-7 flex gap-2.5 border-t border-[#e5e1d7] pt-6 sm:gap-3"
              data-tour="actions"
            >
              <button
                type="button"
                onClick={() => act("pass")}
                aria-label={`Pass on ${person.name}`}
                disabled={!!leaving}
                className={`size-12 shrink-0 border border-[#d4d0c6] bg-white text-[#625e57] hover:border-[#b7462d] hover:text-[#b7462d] ${BTN}`}
              >
                <Icon name="x" />
              </button>
              <button
                type="button"
                onClick={() => onOpenStory(person.id)}
                className={`h-12 flex-1 px-3 ${BTN_GHOST}`}
              >
                <span className="sm:hidden">Full story</span>
                <span className="hidden sm:inline">See full story</span>
              </button>
              <button
                type="button"
                onClick={() => act("like")}
                disabled={!!leaving}
                className={`h-12 flex-1 px-3 ${BTN_PRIMARY}`}
              >
                <Icon name="heart" className="size-4" />
                {"I'm intrigued"}
              </button>
            </div>
          </div>
        </article>
      )}
      {!paused && !person && (
        <section className={`animate-rise p-7 sm:p-10 ${CARD}`}>
          <span
            className={`grid size-14 place-items-center rounded-full ${
              queueEmpty
                ? "bg-[#dff0e5] text-[#347356]"
                : "bg-[#eee9fc] text-[#7356bd]"
            }`}
          >
            <Icon name={queueEmpty ? "check" : "sliders"} className="size-6" />
          </span>
          <h2 className="mt-5 font-serif text-4xl">
            {queueEmpty ? "You're caught up" : "No one fits this lens"}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#77736b]">
            {queueEmpty
              ? "You've seen everyone who's here right now. New people appear on their own, so check back soon."
              : `${plural(hidden.length, "person is", "people are")} still waiting, just outside your current settings.`}
          </p>
          {!queueEmpty && (
            <ul className="mt-5 max-w-xl space-y-2">
              {hidden.map(({ person: hiddenPerson, reasons }) => (
                <li
                  key={hiddenPerson.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#e1ddd4] bg-white px-4 py-3 text-sm"
                >
                  <Photo
                    src={hiddenPerson.image}
                    name={hiddenPerson.name}
                    decorative
                    className="size-9 shrink-0 rounded-full"
                  />
                  <span className="min-w-0">
                    <b>{hiddenPerson.name}</b>
                    <span className="block text-xs text-[#77736b]">
                      {reasons.join(" · ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {!queueEmpty && (
              <button
                type="button"
                onClick={onWiden}
                className={`h-12 px-5 ${BTN_PRIMARY}`}
              >
                Widen this lens
              </button>
            )}
            <button
              type="button"
              onClick={onConnections}
              className={`h-12 px-5 ${BTN_DARK}`}
            >
              See connections
            </button>
            {passedCount > 0 && (
              <button
                type="button"
                onClick={onReviewPassed}
                className={`h-12 px-5 ${BTN_GHOST}`}
              >
                <Icon name="undo" className="size-4" />
                Revisit {plural(passedCount, "person", "people")} you passed
              </button>
            )}
            <button
              type="button"
              onClick={onPreferences}
              className={`h-12 px-5 ${BTN_GHOST}`}
            >
              Edit preferences
            </button>
          </div>
        </section>
      )}
      {!paused && person && hidden.length > 0 && (
        <p className="mt-4 text-sm text-[#77736b]">
          {plural(hidden.length, "person is", "people are")} outside this lens.{" "}
          <button
            type="button"
            onClick={onPreferences}
            className="-my-2 inline-block py-2 font-bold text-[#c64e31] underline-offset-4 hover:underline"
          >
            Adjust preferences
          </button>
        </p>
      )}
    </>
  )
}

function ConnectionsPage({
  ids,
  threads,
  setPage,
  onOpenStory,
  onOpenThread,
  onRemove,
}: {
  ids: string[]
  threads: Record<string, Thread>
  setPage: (page: Page) => void
  onOpenStory: (id: string) => void
  onOpenThread: (id: string) => void
  onRemove: (id: string) => void
}) {
  const [tab, setTab] = useState<ConnectionTab>("All")
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const people = ids.flatMap((id) => {
    const person = personById(id)
    return person ? [person] : []
  })
  const inTab = (person: Person, name: ConnectionTab) =>
    name === "All" ||
    connectionStatus(threads[person.id]) === name.toLowerCase()
  const visible = people.filter((person) => inTab(person, tab))

  useEffect(() => {
    if (!menuFor) return
    const close = () => setMenuFor(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    window.addEventListener("click", close)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("click", close)
      window.removeEventListener("keydown", onKey)
    }
  }, [menuFor])

  return (
    <>
      <PageTitle
        eyebrow="Your people"
        title="Connections with potential."
        copy="These are mutual connections. Take your time—good conversations don't need a countdown."
        action={
          <div className="flex gap-2">
            {CONNECTION_TABS.map((item) => (
              <Pill
                key={item}
                active={tab === item}
                onClick={() => setTab(item)}
              >
                {item}
                <span className="ml-1.5 opacity-60">
                  {people.filter((person) => inTab(person, item)).length}
                </span>
              </Pill>
            ))}
          </div>
        }
      />
      {visible.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-[#d4d0c6] bg-[#fffdf8] p-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#f2efe8] text-[#8d887f]">
            <Icon name="people" className="size-6" />
          </span>
          <h2 className="mt-4 font-serif text-3xl">
            {tab === "All"
              ? "No connections yet"
              : tab === "New"
                ? "No new connections"
                : "No conversations going yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#77736b]">
            {tab === "Talking"
              ? "A connection moves here once you write to them."
              : "When you're both intrigued by each other, they land here. New stays new until you write to them."}
          </p>
          {tab === "All" || people.length === 0 ? (
            <button
              type="button"
              onClick={() => setPage("discover")}
              className={`mt-5 h-12 px-5 ${BTN_DARK}`}
            >
              Discover someone
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTab("All")}
              className={`mt-5 h-12 px-5 ${BTN_GHOST}`}
            >
              Show all connections
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((person) => {
            const thread = threads[person.id]
            const status = connectionStatus(thread)
            const last = thread ? lastOf(thread.messages) : undefined
            const unread = thread?.unread ?? 0
            return (
              <article
                key={person.id}
                className={`group flex flex-col transition hover:shadow-[0_16px_40px_rgba(52,45,35,0.08)] ${CARD}`}
              >
                <div className="relative h-60 overflow-hidden rounded-t-[23px] bg-[#d8d1c6]">
                  <Photo
                    src={person.image}
                    name={person.name}
                    className="size-full object-[50%_22%] transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-[#fffdf8]/90 px-3 py-1.5 text-xs font-bold backdrop-blur">
                    {person.match}% match
                  </span>
                  {unread > 0 && (
                    <span className="absolute right-4 top-4 rounded-full bg-[#f06744] px-3 py-1.5 text-xs font-bold text-white">
                      {plural(unread, "new message", "new messages")}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-3xl">
                        {person.name}, {person.age}
                      </h2>
                      <p className="mt-1.5 flex items-center gap-2 text-xs text-[#77736b]">
                        {person.city}
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            status === "talking"
                              ? "bg-[#dff0e5] text-[#347356]"
                              : "bg-[#eee9fc] text-[#5b41a3]"
                          }`}
                        >
                          {status === "talking" ? "Talking" : "New"}
                        </span>
                      </p>
                    </div>
                    <div className="relative">
                      <button
                        type="button"
                        aria-label={`More actions for ${person.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menuFor === person.id}
                        onClick={(event) => {
                          event.stopPropagation()
                          setMenuFor(menuFor === person.id ? null : person.id)
                        }}
                        className="grid size-9 place-items-center rounded-full text-[#77736b] transition hover:bg-[#f2efe8] hover:text-[#201e1a]"
                      >
                        <Icon name="more" />
                      </button>
                      {menuFor === person.id && (
                        <div
                          role="menu"
                          className="absolute right-0 top-full z-10 mt-1 w-56 animate-fade rounded-2xl border border-[#dcd8ce] bg-white p-1.5 shadow-xl"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => onOpenStory(person.id)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-[#f5f3ed]"
                          >
                            <Icon name="user" className="size-4" />
                            View full story
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => onRemove(person.id)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#b7462d] transition hover:bg-[#fff0e8]"
                          >
                            <Icon name="trash" className="size-4" />
                            Remove connection
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-2 flex-1 text-sm leading-relaxed text-[#625e57]">
                    {last ? (
                      <>
                        {last.from === "me" && (
                          <span className="font-semibold text-[#8d887f]">
                            You:{" "}
                          </span>
                        )}
                        {last.text}
                      </>
                    ) : (
                      person.bio
                    )}
                  </p>
                  <div className="mt-5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenThread(person.id)}
                      className={`h-11 flex-1 ${BTN_DARK}`}
                    >
                      <Icon name="message" className="size-4" />
                      {status === "talking" ? "Continue chat" : "Say hello"}
                    </button>
                    <button
                      type="button"
                      aria-label={`View ${person.name}'s story`}
                      onClick={() => onOpenStory(person.id)}
                      className={`size-11 shrink-0 ${BTN_GHOST}`}
                    >
                      <Icon name="user" className="size-4" />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <div className="mt-8 rounded-[24px] bg-[#eee9fc] p-6 text-center">
        <Icon name="spark" className="mx-auto size-6 text-[#7356bd]" />
        <h3 className="mt-2 font-serif text-2xl">Quality over quantity</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#625e57]">
          We keep your connection circle intentional, so you have space to see
          where each conversation goes.
        </p>
      </div>
    </>
  )
}

function MessagesPage({
  ids,
  threads,
  activeId,
  threadOpen,
  onSelect,
  onBack,
  onSend,
  onRead,
  onOpenStory,
  onDiscover,
}: {
  ids: string[]
  threads: Record<string, Thread>
  activeId: string | null
  threadOpen: boolean
  onSelect: (id: string) => void
  onBack: () => void
  onSend: (id: string, text: string) => void
  onRead: (id: string) => void
  onOpenStory: (id: string) => void
  onDiscover: () => void
}) {
  const [query, setQuery] = useState("")
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [dateOpen, setDateOpen] = useState(false)
  const now = useNow()
  const wide = useMediaQuery("(min-width: 768px)")
  const scroller = useRef<HTMLDivElement>(null)
  const needle = query.trim().toLowerCase()
  const results = ids
    .flatMap((id) => {
      const person = personById(id)
      const thread = threads[id]
      return person && thread ? [{ person, thread }] : []
    })
    .filter(
      ({ person, thread }) =>
        !needle ||
        person.name.toLowerCase().includes(needle) ||
        thread.messages.some((message) =>
          message.text.toLowerCase().includes(needle),
        ),
    )
    .sort((a, b) => lastActivity(b.thread) - lastActivity(a.thread))
  const current =
    results.find((item) => item.person.id === activeId) ?? results[0] ?? null
  const shownId = current?.person.id ?? null
  const messageCount = current?.thread.messages.length ?? 0
  // Below md the list and the thread are separate panes.
  const paneThread = threadOpen && current !== null
  const threadVisible = wide || paneThread

  const shownUnread = current?.thread.unread ?? 0
  useEffect(() => {
    if (shownId && threadVisible && shownUnread > 0) onRead(shownId)
  }, [shownId, threadVisible, messageCount, shownUnread, onRead])

  useEffect(() => {
    const node = scroller.current
    if (node) node.scrollTop = node.scrollHeight
  }, [shownId, messageCount, threadVisible])

  const draft = shownId ? (drafts[shownId] ?? "") : ""
  const setDraft = (id: string, text: string) =>
    setDrafts((prev) => ({ ...prev, [id]: text }))
  const send = () => {
    if (!shownId || !draft.trim()) return
    onSend(shownId, draft)
    setDraft(shownId, "")
  }
  const closeDate = useCallback(() => setDateOpen(false), [])

  return (
    <>
      <div className={paneThread ? "hidden md:block" : ""}>
        <PageTitle
          eyebrow="Conversations"
          title="See where it goes."
          copy={
            ids.length === 0
              ? "When someone is intrigued by you too, your conversation starts here."
              : undefined
          }
        />
      </div>
      <div
        className={`grid min-h-[440px] grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-[26px] border border-[#dcd8ce] bg-[#fffdf8] shadow-[0_20px_60px_rgba(52,45,35,0.06)] md:h-[min(720px,calc(100dvh-260px))] md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)] ${
          paneThread ? "h-[calc(100dvh-216px)]" : "h-[calc(100dvh-312px)]"
        }`}
      >
        <aside
          className={`scroll-soft min-h-0 overflow-y-auto border-[#e1ddd4] md:block md:border-r ${
            paneThread ? "hidden" : ""
          }`}
        >
          <div className="sticky top-0 z-10 border-b border-[#e1ddd4] bg-[#fffdf8] p-4">
            <div className="flex items-center gap-2 rounded-full border border-transparent bg-[#f2efe8] px-4 py-2.5 text-[#77736b] transition focus-within:border-[#f06744] focus-within:bg-white">
              <Icon name="search" className="size-4 shrink-0" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full min-w-0 bg-transparent text-base text-[#201e1a] outline-none placeholder:text-[#9a958c] sm:text-sm"
                placeholder="Search conversations"
                aria-label="Search conversations"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="grid size-5 shrink-0 place-items-center rounded-full hover:text-[#201e1a]"
                >
                  <Icon name="x" className="size-3.5" />
                </button>
              )}
            </div>
          </div>
          {results.length === 0 && (
            <p className="p-5 text-sm leading-relaxed text-[#77736b]">
              {needle
                ? `No conversations match “${query.trim()}”.`
                : "No conversations yet."}
            </p>
          )}
          {results.map(({ person, thread }) => {
            const last = lastOf(thread.messages)
            const hit = needle
              ? thread.messages.find((message) =>
                  message.text.toLowerCase().includes(needle),
                )
              : undefined
            const preview = hit ?? last
            const selected = shownId === person.id
            return (
              <button
                key={person.id}
                type="button"
                onClick={() => onSelect(person.id)}
                aria-current={selected ? "true" : undefined}
                className={`flex w-full items-center gap-3 border-b border-[#ece8df] p-4 text-left transition ${
                  selected
                    ? "md:bg-[#eee9fc]"
                    : "hover:bg-[#f8f6f1]"
                }`}
              >
                <div className="relative shrink-0">
                  <Photo
                    src={person.image}
                    name={person.name}
                    decorative
                    className="size-12 rounded-full"
                  />
                  {thread.online && (
                    <i className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-white bg-[#4d9e78]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <b className="text-sm">{person.name}</b>
                    <small className="shrink-0 text-[#8d887f]">
                      {last ? formatAgo(last.at, now) : ""}
                    </small>
                  </div>
                  <p
                    className={`mt-1 truncate text-xs ${
                      thread.unread > 0
                        ? "font-semibold text-[#201e1a]"
                        : "text-[#77736b]"
                    }`}
                  >
                    {preview?.from === "me" && "You: "}
                    {preview?.text}
                  </p>
                </div>
                {thread.unread > 0 && (
                  <span
                    className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f06744] text-[10px] font-bold text-white"
                    aria-label={`${thread.unread} unread`}
                  >
                    {thread.unread}
                  </span>
                )}
              </button>
            )
          })}
        </aside>
        <section
          className={`min-h-0 min-w-0 flex-col md:flex ${
            paneThread ? "flex" : "hidden"
          }`}
        >
          {current ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[#e1ddd4] p-3 sm:p-4">
                <div className="flex min-w-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to conversations"
                    className="grid size-9 shrink-0 place-items-center rounded-full transition hover:bg-[#f2efe8] md:hidden"
                  >
                    <Icon name="back" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStory(current.person.id)}
                    aria-label={`View ${current.person.name}'s story`}
                    className="flex min-w-0 items-center gap-3 rounded-full py-1 pl-1 pr-3 text-left transition hover:bg-[#f2efe8]"
                  >
                    <Photo
                      src={current.person.image}
                      name={current.person.name}
                      decorative
                      className="size-10 shrink-0 rounded-full"
                    />
                    <span className="min-w-0">
                      <b className="block truncate">{current.person.name}</b>
                      <small
                        className={
                          current.thread.online
                            ? "text-[#347356]"
                            : "text-[#8d887f]"
                        }
                      >
                        {current.thread.online ? "Active now" : "Away"}
                      </small>
                    </span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setDateOpen(true)}
                  className={`h-10 shrink-0 px-3.5 text-xs! ${BTN_GHOST}`}
                >
                  <Icon name="calendar" className="size-4" />
                  Plan a date
                </button>
              </div>
              <div
                ref={scroller}
                className="scroll-soft flex-1 overflow-y-auto p-4 md:p-8"
              >
                <p className="mb-6 text-center text-[10px] font-bold uppercase tracking-widest text-[#9a958c]">
                  You connected
                </p>
                {current.thread.messages.map((message, index) => {
                  const next = current.thread.messages[index + 1]
                  const endOfRun = !next || next.from !== message.from
                  const mine = message.from === "me"
                  return (
                    <div
                      key={message.id}
                      className={`flex gap-2 ${mine ? "justify-end" : ""} ${
                        endOfRun ? "mb-5" : "mb-1.5"
                      }`}
                    >
                      {!mine && (
                        <Photo
                          src={current.person.image}
                          name={current.person.name}
                          decorative
                          className="mt-1 size-7 shrink-0 rounded-full"
                        />
                      )}
                      <div
                        className={`max-w-[80%] md:max-w-md ${
                          mine ? "text-right" : ""
                        }`}
                      >
                        <p
                          className={`inline-block break-words rounded-2xl px-4 py-3 text-left text-sm leading-relaxed ${
                            mine
                              ? "rounded-br-sm bg-[#201e1a] text-white"
                              : "rounded-bl-sm bg-[#eee9fc]"
                          }`}
                        >
                          {message.text}
                        </p>
                        {endOfRun && (
                          <small className="mt-1 block text-[10px] text-[#9a958c]">
                            {formatClock(message.at)}
                          </small>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="border-t border-[#e1ddd4] p-3 sm:p-4">
                {connectionStatus(current.thread) === "new" && !draft && (
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <small className="font-bold text-[#8d887f]">
                      Not sure how to start?
                    </small>
                    {conversationStarters(current.person).map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setDraft(current.person.id, starter)}
                        className="rounded-full border border-[#cfc3f3] bg-[#f6f3fe] px-3 py-1.5 text-left text-xs font-semibold text-[#5b41a3] transition hover:bg-[#eee9fc]"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    send()
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-[#d8d4ca] bg-white p-2 transition focus-within:border-[#f06744] focus-within:ring-2 focus-within:ring-[#f06744]/20"
                >
                  <input
                    value={draft}
                    onChange={(event) =>
                      setDraft(current.person.id, event.target.value)
                    }
                    maxLength={1000}
                    className="min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-[#9a958c] sm:text-sm"
                    placeholder={`Message ${current.person.name}...`}
                    aria-label={`Message ${current.person.name}`}
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f06744] text-white transition hover:bg-[#e2582f] disabled:opacity-40"
                  >
                    <Icon name="send" className="size-4" />
                  </button>
                </form>
                <p className="mt-2 text-center text-[10px] text-[#9a958c]">
                  Be curious, be kind, and never share financial information.
                </p>
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <div>
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#f2efe8] text-[#8d887f]">
                  <Icon name={needle ? "search" : "message"} className="size-6" />
                </span>
                <h2 className="mt-4 font-serif text-3xl">
                  {needle ? "No matches" : "Your inbox is quiet"}
                </h2>
                <p className="mt-2 text-sm text-[#77736b]">
                  {needle
                    ? "Try a name or a word from a message."
                    : "A conversation opens here once you're both intrigued."}
                </p>
                {!needle && (
                  <button
                    type="button"
                    onClick={onDiscover}
                    className={`mt-5 h-12 px-5 ${BTN_DARK}`}
                  >
                    Discover someone
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
      {dateOpen && current && (
        <Modal close={closeDate} title="Plan something easy">
          <p className="text-sm text-[#625e57]">
            Pick a low-pressure idea to send to {current.person.name}.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-3">
            {DATE_IDEAS.map((idea) => (
              <button
                key={idea.idea}
                type="button"
                onClick={() => {
                  onSend(
                    current.person.id,
                    `How about ${idea.idea.toLowerCase()}? I was thinking ${idea.when.toLowerCase()}.`,
                  )
                  setDateOpen(false)
                }}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#dcd8ce] bg-white p-4 text-left transition hover:border-[#f06744] hover:bg-[#fff8f4]"
              >
                <span>
                  <b className="block text-sm">{idea.idea}</b>
                  <small className="text-[#77736b]">{idea.when}</small>
                </span>
                <Icon name="arrow" className="size-4 shrink-0" />
              </button>
            ))}
          </div>
          <p className="mt-4 flex gap-2 rounded-xl bg-[#dff0e5] p-3 text-xs leading-relaxed text-[#2d6149]">
            <Icon name="shield" className="size-4 shrink-0" />
            Meet somewhere public the first time, and tell a friend your plan.
          </p>
        </Modal>
      )}
    </>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#8d887f]">
        {label}
      </span>
      {children}
    </label>
  )
}

function SocialField({
  social,
  onChange,
}: {
  social: ProfileSocial
  onChange: (handle: string) => void
}) {
  const errorId = useId()
  const check = checkSocial(social.name, social.handle)
  const error = check.ok ? null : check.error
  return (
    <div>
      <label
        className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition focus-within:ring-2 sm:p-4 ${
          error
            ? "border-[#df9c8b] focus-within:border-[#b7462d] focus-within:ring-[#b7462d]/15"
            : "border-[#dcd8ce] focus-within:border-[#f06744] focus-within:ring-[#f06744]/20"
        }`}
      >
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${
            social.connected
              ? "bg-[#dff0e5] text-[#347356]"
              : "bg-[#f0ede6] text-[#8d887f]"
          }`}
        >
          {social.name[0]}
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-sm">{social.name}</b>
          <input
            value={social.handle}
            onChange={(event) => onChange(event.target.value)}
            maxLength={300}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="url"
            placeholder={platform(social.name)?.placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="w-full bg-transparent text-base text-[#625e57] outline-none placeholder:text-[#a8a399] sm:text-xs"
          />
        </span>
        {social.connected && (
          <span className="shrink-0 rounded-full bg-[#dff0e5] px-2.5 py-1 text-[11px] font-bold text-[#347356]">
            Added
          </span>
        )}
      </label>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 px-1 text-xs font-semibold text-[#b7462d]">
          {error}
        </p>
      )}
    </div>
  )
}

// Downscale uploads so photos stay small to upload and quick to load.
function readPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 900 / Math.max(image.width, image.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext("2d")
      URL.revokeObjectURL(url)
      if (!context) {
        reject(new Error("Canvas is unavailable"))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL("image/jpeg", 0.86))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Unreadable image"))
    }
    image.src = url
  })
}

function ProfilePage({
  profile,
  onSave,
  onLocation,
  onPeek,
  onNotice,
  onTour,
  setPage,
}: {
  profile: Profile
  onSave: (profile: Profile) => Promise<boolean>
  onLocation: (share: boolean) => Promise<void>
  onPeek: (title: string, body: string, href?: string) => void
  onNotice: (text: string) => void
  onTour: () => void
  setPage: (page: Page) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const shown = editing ? draft : profile
  const depth = profileDepth(shown)
  const tips = depthTips(shown)
  const visiblePrompts = shown.prompts.filter(
    (prompt) => editing || prompt.a.trim(),
  )
  const problem = !draft.name.trim()
    ? "Add your name before saving."
    : !validAge(draft.age)
      ? "Enter an age between 18 and 99."
      : !draft.gender
        ? "Choose how you identify."
        : draft.values.length === 0
          ? "Keep at least one value."
          : socialProblem(draft.socials)

  function startEdit() {
    setDraft(profile)
    setSaved(false)
    setEditing(true)
  }

  async function save() {
    if (problem || saving) return
    setSaving(true)
    const ok = await onSave(cleanProfile(draft))
    setSaving(false)
    if (!ok) return
    setEditing(false)
    setSaved(true)
  }

  async function locate(share: boolean) {
    setLocating(true)
    await onLocation(share)
    setLocating(false)
  }

  function patch(changes: Partial<Profile>) {
    setDraft((current) => ({ ...current, ...changes }))
  }

  function toggleValue(value: string) {
    setDraft((current) => ({
      ...current,
      values: current.values.includes(value)
        ? current.values.filter((item) => item !== value)
        : [...current.values, value],
    }))
  }

  function setHandle(name: string, handle: string) {
    setDraft((current) => ({
      ...current,
      socials: withHandle(current.socials, name, handle),
    }))
  }

  return (
    <>
      <PageTitle
        eyebrow="Your profile"
        title="Show the texture of your life."
        copy={
          editing
            ? (problem ?? "Editing. Nothing changes until you save.")
            : saved
              ? "Saved. People will see this version of you."
              : "People with 3+ connected platforms start more meaningful conversations."
        }
        action={
          editing ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className={`h-12 px-5 ${BTN_GHOST}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!!problem || saving}
                className={`h-12 px-5 ${BTN_PRIMARY}`}
              >
                <Icon name="check" className="size-4" />
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={startEdit}
              className={`h-12 px-5 ${BTN_DARK}`}
            >
              <Icon name="edit" className="size-4" />
              Edit profile
            </button>
          )
        }
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
        <aside
          className={`p-5 sm:max-lg:grid sm:max-lg:grid-cols-[260px_minmax(0,1fr)] sm:max-lg:gap-6 lg:self-start ${CARD}`}
        >
          <div className="relative">
            <Photo
              src={shown.photo}
              name={shown.name || "You"}
              className="h-72 w-full rounded-2xl bg-[#d8d1c6] sm:max-lg:h-full sm:max-lg:min-h-72"
            />
            {editing && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`absolute bottom-3 right-3 h-9 px-3.5 text-xs! shadow ${BTN_GHOST}`}
                >
                  <Icon name="camera" className="size-4" />
                  Change photo
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const input = event.target
                    const file = input.files?.[0]
                    // Clear the input so picking the same file again still fires.
                    input.value = ""
                    if (!file) return
                    readPhoto(file)
                      .then((photo) => patch({ photo }))
                      .catch(() =>
                        onNotice("That file couldn't be read as an image."),
                      )
                  }}
                />
              </>
            )}
          </div>
          <div className="min-w-0">
            {editing ? (
              <div className="mt-5 space-y-3 sm:max-lg:mt-0">
                <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-3">
                  <Field label="Name">
                    <input
                      value={draft.name}
                      onChange={(event) => patch({ name: event.target.value })}
                      maxLength={40}
                      className={INPUT}
                    />
                  </Field>
                  <Field label="Age">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={18}
                      max={99}
                      value={draft.age || ""}
                      onChange={(event) =>
                        patch({ age: Number(event.target.value) })
                      }
                      className={INPUT}
                    />
                  </Field>
                </div>
                <Field label="I am">
                  <select
                    value={draft.gender}
                    onChange={(event) =>
                      patch({ gender: event.target.value as Gender })
                    }
                    className={INPUT}
                  >
                    <option value="" disabled>
                      Choose one
                    </option>
                    {IDENTITY_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="City">
                  <input
                    value={draft.city}
                    onChange={(event) => patch({ city: event.target.value })}
                    maxLength={60}
                    className={INPUT}
                  />
                </Field>
                <Field label="Pronouns">
                  <input
                    value={draft.pronouns}
                    onChange={(event) => patch({ pronouns: event.target.value })}
                    maxLength={30}
                    placeholder="Optional"
                    className={INPUT}
                  />
                </Field>
              </div>
            ) : (
              <>
                <h2 className="mt-5 font-serif text-3xl sm:max-lg:mt-0">
                  {shown.name}, {shown.age}
                </h2>
                <p className="mt-1 text-sm text-[#77736b]">
                  {[
                    IDENTITY_OPTIONS.find((option) => option.id === shown.gender)
                      ?.label,
                    shown.city,
                    shown.pronouns,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[#f2efe8] px-3 py-2.5 text-xs">
              <Icon name="pin" className="size-4 shrink-0 text-[#8d887f]" />
              <span className="flex-1 text-[#625e57]">
                {profile.hasLocation
                  ? "Approximate location shared for distance."
                  : "Location not shared. Distance filters skip you."}
              </span>
              <button
                type="button"
                disabled={locating}
                onClick={() => locate(true)}
                className="font-bold text-[#c64e31] underline-offset-4 hover:underline disabled:opacity-50"
              >
                {locating ? "Working…" : profile.hasLocation ? "Update" : "Share"}
              </button>
              {profile.hasLocation && !locating && (
                <button
                  type="button"
                  onClick={() => locate(false)}
                  className="font-bold text-[#77736b] underline-offset-4 hover:underline"
                >
                  Stop sharing
                </button>
              )}
            </div>
            <div className="mt-5 border-t border-[#e5e1d7] pt-5">
              <div className="mb-2 flex justify-between text-xs font-bold">
                <span>Profile depth</span>
                <span className="text-[#347356]">{depth}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-[#e7e3da]"
                role="progressbar"
                aria-label="Profile depth"
                aria-valuenow={depth}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[#4d9e78] transition-all duration-500"
                  style={{ width: `${depth}%` }}
                />
              </div>
              {tips.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-xs text-[#625e57]">
                  {tips.map((tip) => (
                    <li key={tip} className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-[#f06744]" />
                      {tip}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#347356]">
                  <Icon name="check" className="size-3.5" />
                  Your story is complete.
                </p>
              )}
              {!editing && (
                <div className="mt-3 flex flex-col items-start">
                  <button
                    type="button"
                    onClick={() => setPage("onboarding")}
                    className="flex items-center gap-1 py-2 text-xs font-bold text-[#c64e31] underline-offset-4 hover:underline"
                  >
                    {tips.length > 0 ? "Finish your story" : "Revisit your story"}
                    <Icon name="arrow" className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage("preferences")}
                    className="flex items-center gap-1 py-2 text-xs font-bold text-[#201e1a] underline-offset-4 hover:underline"
                  >
                    Tune introductions <Icon name="arrow" className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onTour}
                    className="flex items-center gap-1 py-2 text-xs font-bold text-[#201e1a] underline-offset-4 hover:underline"
                  >
                    Replay the tour <Icon name="arrow" className="size-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
        <div className="space-y-5">
          <section className={`p-6 ${CARD}`}>
            <Label>About me</Label>
            {editing ? (
              <textarea
                value={draft.bio}
                onChange={(event) => patch({ bio: event.target.value })}
                maxLength={280}
                placeholder="A few honest lines about how you spend your time."
                className={`min-h-28 resize-none rounded-2xl! p-4! font-serif text-xl! leading-snug ${INPUT}`}
                aria-label="About me"
              />
            ) : shown.bio ? (
              <p className="max-w-2xl font-serif text-2xl leading-snug">
                {shown.bio}
              </p>
            ) : (
              <p className="text-sm text-[#8d887f]">
                No bio yet. Edit your profile to add a few lines.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {(editing ? VALUE_OPTIONS : shown.values).map((value) => (
                <Pill
                  key={value}
                  active={shown.values.includes(value)}
                  onClick={editing ? () => toggleValue(value) : undefined}
                >
                  {value}
                </Pill>
              ))}
            </div>
          </section>
          <section className={`p-6 ${CARD}`}>
            <Label>My corners of the internet</Label>
            <h3 className="font-serif text-2xl">
              More context, fewer assumptions.
            </h3>
            {editing && (
              <p className="mt-1 text-xs text-[#77736b]">
                Paste a profile link or type a username to show an account.
                Clear it to hide it again.
              </p>
            )}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {draft.socials.map(
                (social) =>
                  editing && (
                    <SocialField
                      key={social.name}
                      social={social}
                      onChange={(handle) => setHandle(social.name, handle)}
                    />
                  ),
              )}
              {profile.socials.map((social) => (
                <button
                  key={social.name}
                  type="button"
                  hidden={editing}
                  onClick={() => {
                    onPeek(
                      social.connected
                        ? `${social.name} connected`
                        : `${social.name} is off`,
                      social.connected
                        ? `People can see ${socialDisplay(social.name, social.handle)} and open your ${social.name} profile. Nothing is posted to your account.`
                        : "Choose Edit profile, then paste your profile link or username when you want it visible.",
                      social.connected
                        ? (socialUrl(social.name, social.handle) ?? undefined)
                        : undefined,
                    )
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-[#e1ddd4] bg-white p-4 text-left transition hover:border-[#c9c4b9] [&[hidden]]:hidden"
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                      social.connected
                        ? "bg-[#dff0e5] text-[#347356]"
                        : "bg-[#f0ede6] text-[#8d887f]"
                    }`}
                  >
                    {social.name[0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm">{social.name}</b>
                    <p className="truncate text-xs text-[#77736b]">
                      {social.connected
                        ? socialDisplay(social.name, social.handle)
                        : "Not connected"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold ${
                      social.connected ? "text-[#347356]" : "text-[#c64e31]"
                    }`}
                  >
                    {social.connected ? "Connected" : "Off"}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex gap-2 rounded-xl bg-[#fff0e8] p-3 text-xs leading-relaxed text-[#8a442f]">
              <Icon name="shield" className="size-4 shrink-0" />
              You choose what people see. We never post to your accounts.
            </div>
          </section>
          {visiblePrompts.length > 0 ? (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {visiblePrompts.map((prompt) => (
                <div key={prompt.q} className={`p-6 ${CARD}`}>
                  <Label>{prompt.q}</Label>
                  {editing ? (
                    <textarea
                      value={prompt.a}
                      onChange={(event) => {
                        const value = event.target.value
                        setDraft((current) => ({
                          ...current,
                          prompts: current.prompts.map((item) =>
                            item.q === prompt.q ? { ...item, a: value } : item,
                          ),
                        }))
                      }}
                      maxLength={200}
                      placeholder="Write something only you would say..."
                      className={`min-h-24 resize-none rounded-2xl! font-serif text-lg! ${INPUT}`}
                      aria-label={prompt.q}
                    />
                  ) : (
                    <p className="font-serif text-xl leading-snug">
                      {prompt.a}
                    </p>
                  )}
                </div>
              ))}
            </section>
          ) : (
            <section className="rounded-[24px] border border-dashed border-[#d4d0c6] p-6 text-sm text-[#77736b]">
              No prompts answered yet. They give people something to ask about.
            </section>
          )}
        </div>
      </div>
    </>
  )
}

function Settings({
  title,
  copy,
  children,
}: {
  title: string
  copy?: string
  children: ReactNode
}) {
  return (
    <section className={`p-6 ${CARD}`}>
      <h2 className="font-serif text-2xl">{title}</h2>
      {copy && <p className="mt-1 text-sm text-[#77736b]">{copy}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

function SettingRow({
  title,
  copy,
  control,
}: {
  title: string
  copy: string
  control: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-[#e5e1d7] pt-5 first:border-0 first:pt-0">
      <div>
        <b className="text-sm">{title}</b>
        <p className="mt-1 text-xs leading-relaxed text-[#77736b]">{copy}</p>
      </div>
      {control}
    </div>
  )
}

function Range({
  label,
  value,
  min,
  max,
  valueNum,
  setValue,
}: {
  label: string
  value: string
  min: number
  max: number
  valueNum: number
  setValue: (n: number) => void
}) {
  return (
    <label className="block">
      <div className="mb-2 flex justify-between text-sm">
        <b>{label}</b>
        <span className="font-semibold tabular-nums text-[#c64e31]">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={valueNum}
        aria-valuetext={value}
        onChange={(event) => setValue(Number(event.target.value))}
        style={{
          backgroundSize: `${((valueNum - min) / (max - min)) * 100}% 100%`,
        }}
        className="range w-full"
      />
    </label>
  )
}

function PreferencesPage({
  lens,
  updateLens,
  priorities,
  setPriorities,
  paused,
  setPaused,
  fitCount,
  deckCount,
  onPreview,
  onSignOut,
  onDelete,
  onLimit,
}: {
  lens: Lens
  updateLens: (changes: Partial<Lens>) => void
  priorities: string[]
  setPriorities: (values: string[]) => void
  paused: boolean
  setPaused: (value: boolean) => void
  fitCount: number
  deckCount: number
  onPreview: () => void
  onSignOut: () => void
  onDelete: () => void
  onLimit: () => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  function toggleGender(id: GenderChoice) {
    if (id === "Everyone") {
      updateLens({ genders: ["Everyone"] })
      return
    }
    const picked = lens.genders.filter((item) => item !== "Everyone")
    updateLens({
      genders: normalizeGenders(
        picked.includes(id)
          ? picked.filter((item) => item !== id)
          : [...picked, id],
      ),
    })
  }

  function togglePriority(priority: string) {
    if (priorities.includes(priority)) {
      setPriorities(priorities.filter((item) => item !== priority))
      return
    }
    if (priorities.length >= MAX_PRIORITIES) {
      onLimit()
      return
    }
    setPriorities([...priorities, priority])
  }

  const who = lens.genders.includes("Everyone")
    ? "everyone"
    : joinList(
        GENDER_OPTIONS.filter((option) => lens.genders.includes(option.id)).map(
          (option) => option.label.toLowerCase(),
        ),
      )
  const focus = joinList(priorities.map((priority) => priority.toLowerCase()))

  return (
    <>
      <PageTitle
        eyebrow="Preferences"
        title="Tune your introductions."
        copy="These settings filter today's deck. Values still lead, and you can widen the lens any time."
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Settings
            title="Who you'd like to meet"
            copy="These details are private."
          >
            <div className="flex flex-wrap gap-2">
              {GENDER_OPTIONS.map((option) => (
                <Pill
                  key={option.id}
                  active={lens.genders.includes(option.id)}
                  onClick={() => toggleGender(option.id)}
                >
                  {option.label}
                </Pill>
              ))}
            </div>
            <Range
              label="Minimum age"
              value={`${lens.ageMin}`}
              min={18}
              max={70}
              valueNum={lens.ageMin}
              setValue={(value) =>
                updateLens({ ageMin: Math.min(value, lens.ageMax) })
              }
            />
            <Range
              label="Maximum age"
              value={`${lens.ageMax}`}
              min={18}
              max={70}
              valueNum={lens.ageMax}
              setValue={(value) =>
                updateLens({ ageMax: Math.max(value, lens.ageMin) })
              }
            />
            <Range
              label="Maximum distance"
              value={plural(lens.distance, "mile", "miles")}
              min={1}
              max={MAX_DISTANCE}
              valueNum={lens.distance}
              setValue={(value) => updateLens({ distance: value })}
            />
          </Settings>
          <Settings
            title="Compatibility priorities"
            copy={`Choose up to ${MAX_PRIORITIES}. ${priorities.length} of ${MAX_PRIORITIES} selected.`}
          >
            <div className="flex flex-wrap gap-2">
              {PRIORITY_OPTIONS.map((priority) => (
                <Pill
                  key={priority}
                  active={priorities.includes(priority)}
                  onClick={() => togglePriority(priority)}
                >
                  {priority}
                </Pill>
              ))}
            </div>
          </Settings>
          <Settings
            title="Trust & context"
            copy="Control the level of detail in recommendations."
          >
            <SettingRow
              title="Rich social profiles only"
              copy={`Only show people with ${MIN_SOCIALS} or more connected accounts.`}
              control={
                <Toggle
                  on={lens.socialOnly}
                  setOn={(value) => updateLens({ socialOnly: value })}
                  label="Rich social profiles only"
                />
              }
            />
          </Settings>
        </div>
        <aside className="space-y-5 lg:sticky lg:top-[98px] lg:self-start">
          <div className="rounded-[24px] bg-[#201e1a] p-6 text-white">
            <Icon name="spark" className="size-6 text-[#f8a58f]" />
            <h3 className="mt-4 font-serif text-2xl">Your current lens</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              You are looking for {who}, ages {lens.ageMin}–{lens.ageMax},
              within {plural(lens.distance, "mile", "miles")} (people who
              haven&apos;t shared a location are always included).{" "}
              {focus
                ? `Weighing ${focus}.`
                : "No priorities chosen yet, so values lead."}
            </p>
            <p className="mt-4 rounded-2xl bg-white/10 px-4 py-3 text-sm">
              <b className="font-serif text-xl">{fitCount}</b>
              <span className="text-white/70">
                {" "}
                of {deckCount} in today&apos;s deck{" "}
                {fitCount === 1 ? "fits" : "fit"}
              </span>
            </p>
            <button
              type="button"
              onClick={onPreview}
              className={`mt-4 h-12 w-full bg-white text-[#201e1a] hover:bg-[#f5f3ed] ${BTN}`}
            >
              Preview recommendations
              <Icon name="arrow" className="size-4" />
            </button>
          </div>
          <Settings title="Discovery status">
            <SettingRow
              title="Pause discovery"
              copy="Hide your profile without losing connections."
              control={
                <Toggle on={paused} setOn={setPaused} label="Pause discovery" />
              }
            />
          </Settings>
          <button
            type="button"
            onClick={onSignOut}
            className={`h-12 w-full border border-[#df9c8b] text-[#b7462d] hover:bg-[#fff0e8] ${BTN}`}
          >
            <Icon name="logout" className="size-4" />
            Sign out
          </button>
          <div className="text-center">
            <button
              type="button"
              onClick={() =>
                confirmDelete ? onDelete() : setConfirmDelete(true)
              }
              onBlur={() => setConfirmDelete(false)}
              className="py-2 text-xs font-bold text-[#8d887f] underline-offset-4 hover:text-[#b7462d] hover:underline"
            >
              {confirmDelete
                ? "Tap again to permanently delete your account"
                : "Delete account"}
            </button>
          </div>
        </aside>
      </div>
    </>
  )
}

function OnboardingPage({
  profile,
  finish,
}: {
  profile: Profile
  finish: (profile: Profile, coords: Coords | null) => Promise<string | null>
}) {
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState(profile)
  const [photoError, setPhotoError] = useState(false)
  const [coords, setCoords] = useState<Coords | null>(null)
  const [locationNote, setLocationNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const firstRun = !profile.name.trim()
  const basicsOk =
    draft.name.trim() !== "" && validAge(draft.age) && draft.gender !== ""
  const valuesOk = draft.values.length > 0
  const socialsOk = socialProblem(draft.socials) === null
  const canContinue =
    step === 1 ? basicsOk : step === 2 ? valuesOk : step === 3 ? socialsOk : true
  // Leaving early is only possible once there is a usable profile to save.
  const canExit =
    basicsOk && socialsOk && (valuesOk || profile.values.length > 0)

  // Pass a function when the change depends on what is already in the draft.
  function patch(
    changes: Partial<Profile> | ((current: Profile) => Partial<Profile>),
  ) {
    setDraft((current) => ({
      ...current,
      ...(typeof changes === "function" ? changes(current) : changes),
    }))
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setSaveError("")
    const error = await finish(
      cleanProfile({
        ...draft,
        values: valuesOk ? draft.values : profile.values,
      }),
      coords,
    )
    setSaving(false)
    if (error) setSaveError(error)
  }

  function locate() {
    setLocationNote("Asking your browser…")
    requestPosition()
      .then((position) => {
        setCoords(position)
        setLocationNote("Approximate location added.")
      })
      .catch((error: unknown) => setLocationNote(errorText(error)))
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex min-h-10 items-center justify-between">
        <Brand />
        {canExit && (
          <button
            type="button"
            onClick={save}
            className="rounded-full px-3 py-2 text-sm font-bold text-[#77736b] transition hover:text-[#201e1a]"
          >
            Save & exit
          </button>
        )}
      </div>
      <div className="mb-8">
        <div className="mb-3 flex justify-between text-xs font-bold tracking-wider">
          <span>BUILD YOUR PROFILE</span>
          <span>
            {step} of {ONBOARDING_STEPS}
          </span>
        </div>
        <div className="flex gap-1.5">
          {Array.from({ length: ONBOARDING_STEPS }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                index < step ? "bg-[#f06744]" : "bg-[#dedad1]"
              }`}
            />
          ))}
        </div>
      </div>
      <section className="rounded-[28px] border border-[#dcd8ce] bg-[#fffdf8] p-5 shadow-xl sm:p-7 md:p-10">
        <div key={step} className="animate-rise">
          {step === 1 && (
            <>
              <span className="grid size-12 place-items-center rounded-2xl bg-[#fff0e8] text-[#c64e31]">
                <Icon name="user" />
              </span>
              <h1 className="mt-5 font-serif text-4xl">
                {firstRun ? "Let's start with you." : "The basics."}
              </h1>
              <p className="mt-2 text-[#77736b]">
                Nothing is filled in for you. Share only what you want people to
                see.
              </p>
              <div className="mt-7 flex flex-col gap-5 sm:flex-row">
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label={draft.photo ? "Change photo" : "Add a photo"}
                    className="grid size-28 place-items-center overflow-hidden rounded-3xl border border-dashed border-[#c9c4b9] bg-[#f2efe8] text-[#8d887f] transition hover:border-[#f06744] hover:text-[#c64e31]"
                  >
                    {draft.photo ? (
                      <img
                        src={draft.photo}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="grid justify-items-center gap-1 text-[11px] font-bold">
                        <Icon name="camera" className="size-6" />
                        Add photo
                      </span>
                    )}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      const input = event.target
                      const file = input.files?.[0]
                      input.value = ""
                      if (!file) return
                      readPhoto(file)
                        .then((photo) => {
                          setPhotoError(false)
                          patch({ photo })
                        })
                        .catch(() => setPhotoError(true))
                    }}
                  />
                  <small className="mt-1.5 block text-[#8d887f]">
                    {photoError ? "Couldn't read that file" : "Optional"}
                  </small>
                </div>
                <div className="grid flex-1 grid-cols-[minmax(0,1fr)_84px] content-start gap-3">
                  <Field label="First name">
                    <input
                      value={draft.name}
                      onChange={(event) => patch({ name: event.target.value })}
                      maxLength={40}
                      autoComplete="given-name"
                      className={INPUT}
                    />
                  </Field>
                  <Field label="Age">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={18}
                      max={99}
                      value={draft.age || ""}
                      onChange={(event) =>
                        patch({ age: Number(event.target.value) })
                      }
                      className={INPUT}
                    />
                  </Field>
                  <div className="col-span-2">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#8d887f]">
                      I am
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {IDENTITY_OPTIONS.map((option) => (
                        <Pill
                          key={option.id}
                          active={draft.gender === option.id}
                          onClick={() => patch({ gender: option.id })}
                        >
                          {option.label}
                        </Pill>
                      ))}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <Field label="City">
                      <input
                        value={draft.city}
                        onChange={(event) =>
                          patch({ city: event.target.value })
                        }
                        maxLength={60}
                        placeholder="Optional"
                        className={INPUT}
                      />
                    </Field>
                  </div>
                  <div className="col-span-2">
                    <Field label="Pronouns">
                      <input
                        value={draft.pronouns}
                        onChange={(event) =>
                          patch({ pronouns: event.target.value })
                        }
                        maxLength={30}
                        placeholder="Optional"
                        className={INPUT}
                      />
                    </Field>
                  </div>
                  {!profile.hasLocation && (
                    <div className="col-span-2 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={locate}
                        className={`h-10 px-4 ${BTN_GHOST}`}
                      >
                        <Icon name="pin" className="size-4" />
                        {coords ? "Location added" : "Share approximate location"}
                      </button>
                      <small className="text-[#8d887f]">
                        {locationNote ||
                          "Optional. Used only to show distance, never your exact spot."}
                      </small>
                    </div>
                  )}
                </div>
              </div>
              {draft.age !== 0 && !validAge(draft.age) && (
                <p
                  role="alert"
                  className="mt-4 text-xs font-semibold text-[#b7462d]"
                >
                  You need to be between 18 and 99 to use Date Seriously.
                </p>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <span className="grid size-12 place-items-center rounded-2xl bg-[#eee9fc] text-[#7356bd]">
                <Icon name="heart" />
              </span>
              <h1 className="mt-5 font-serif text-4xl">What grounds you?</h1>
              <p className="mt-2 text-[#77736b]">
                Choose the values that shape how you move through life. Pick at
                least one.
              </p>
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {VALUE_OPTIONS.map((value) => {
                  const picked = draft.values.includes(value)
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={picked}
                      onClick={() =>
                        patch((current) => ({
                          values: current.values.includes(value)
                            ? current.values.filter((item) => item !== value)
                            : [...current.values, value],
                        }))
                      }
                      className={`relative rounded-2xl border p-4 text-sm font-bold transition ${
                        picked
                          ? "border-[#f06744] bg-[#fff0e8] text-[#b7462d]"
                          : "border-[#dcd8ce] bg-white hover:border-[#9d9890]"
                      }`}
                    >
                      {value}
                      {picked && (
                        <span className="absolute right-2 top-2 grid size-4 place-items-center rounded-full bg-[#f06744] text-white">
                          <Icon name="check" className="size-2.5" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <span className="grid size-12 place-items-center rounded-2xl bg-[#dff0e5] text-[#347356]">
                <Icon name="link" />
              </span>
              <h1 className="mt-5 font-serif text-4xl">
                Connect the real you.
              </h1>
              <p className="mt-2 text-[#77736b]">
                Paste a profile link or type your username for the accounts you
                are happy for people to see, or skip this for now. We never post
                to them.
              </p>
              <div className="mt-7 space-y-3">
                {draft.socials.map((social) => (
                  <SocialField
                    key={social.name}
                    social={social}
                    onChange={(handle) =>
                      patch((current) => ({
                        socials: withHandle(
                          current.socials,
                          social.name,
                          handle,
                        ),
                      }))
                    }
                  />
                ))}
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <span className="grid size-12 place-items-center rounded-2xl bg-[#fff0e8] text-[#c64e31]">
                <Icon name="message" />
              </span>
              <h1 className="mt-5 font-serif text-4xl">
                Give them something to ask about.
              </h1>
              <p className="mt-2 text-[#77736b]">
                Honest, specific answers make better conversation starters. You
                can leave any of these blank.
              </p>
              <div className="mt-7 space-y-4">
                {draft.prompts.map((prompt) => (
                  <label key={prompt.q} className="block">
                    <b className="mb-2 block text-xs uppercase tracking-wider text-[#77736b]">
                      {prompt.q}
                    </b>
                    <textarea
                      value={prompt.a}
                      onChange={(event) => {
                        const value = event.target.value
                        patch((current) => ({
                          prompts: current.prompts.map((item) =>
                            item.q === prompt.q ? { ...item, a: value } : item,
                          ),
                        }))
                      }}
                      maxLength={200}
                      className={`min-h-24 resize-none rounded-2xl! p-4! ${INPUT}`}
                      placeholder="Write something only you would say..."
                    />
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        {saveError && (
          <p role="alert" className="mt-6 text-sm font-semibold text-[#b7462d]">
            {saveError}
          </p>
        )}
        <div className="mt-8 flex items-center justify-between border-t border-[#e5e1d7] pt-6">
          <button
            type="button"
            onClick={() => setStep(Math.max(1, step - 1))}
            className={`h-12 px-5 hover:bg-[#f2efe8] ${BTN} ${
              step === 1 ? "invisible" : ""
            }`}
          >
            Back
          </button>
          <button
            type="button"
            disabled={!canContinue || saving}
            onClick={() =>
              step === ONBOARDING_STEPS ? save() : setStep(step + 1)
            }
            className={`h-12 px-6 ${BTN_PRIMARY}`}
          >
            {step === ONBOARDING_STEPS
              ? saving
                ? "Saving…"
                : "Finish profile"
              : "Continue"}
            <Icon name="arrow" className="size-4" />
          </button>
        </div>
      </section>
    </div>
  )
}

function AuthPage({
  notice,
  onAuthed,
}: {
  notice: string
  onAuthed: (payload: MePayload) => void
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signup")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const signup = mode === "signup"

  async function submit() {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const payload = await api.post<MePayload>(
        signup ? "auth/signup" : "auth/login",
        { email, password },
      )
      onAuthed(payload)
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f3ed] px-4 py-10 text-[#201e1a]">
      <div className="w-full max-w-md animate-rise">
        <div className="mb-8 flex justify-center">
          <Brand />
        </div>
        <h1 className="text-center font-serif text-[40px] leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          {signup ? "Meet the person, not the picture." : "Welcome back."}
        </h1>
        <p className="mt-4 text-center text-sm leading-relaxed text-[#77736b]">
          {notice ||
            (signup
              ? "Create an account, build your story, and meet people who are here for something real."
              : "Sign in to pick up your conversations where you left them.")}
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className={`mt-8 space-y-4 p-6 ${CARD}`}
        >
          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              className={INPUT}
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 8 : undefined}
              required
              className={INPUT}
            />
          </Field>
          {signup && (
            <p className="text-xs text-[#8d887f]">At least 8 characters.</p>
          )}
          {error && (
            <p role="alert" className="text-sm font-semibold text-[#b7462d]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className={`h-12 w-full ${BTN_PRIMARY}`}
          >
            {busy ? "One moment…" : signup ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-[#77736b]">
          {signup ? "Already have an account?" : "New to Date Seriously?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(signup ? "signin" : "signup")
              setError("")
            }}
            className="font-bold text-[#c64e31] underline-offset-4 hover:underline"
          >
            {signup ? "Sign in" : "Create an account"}
          </button>
        </p>
      </div>
    </main>
  )
}

function StatusScreen({
  title,
  copy,
  onRetry,
}: {
  title: string
  copy?: string
  onRetry?: () => void
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f3ed] px-6 text-center text-[#201e1a]">
      <div className="max-w-md animate-rise">
        <div className="mb-6 flex justify-center">
          <AppIcon className="size-12" />
        </div>
        <h1 className="font-serif text-3xl">{title}</h1>
        {copy && <p className="mt-3 text-sm text-[#77736b]">{copy}</p>}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`mt-6 h-12 px-6 ${BTN_PRIMARY}`}
          >
            Try again
          </button>
        )}
      </div>
    </main>
  )
}

function StoryModal({
  person,
  inDeck,
  connected,
  close,
  onPass,
  onLike,
  onMessage,
}: {
  person: Person
  inDeck: boolean
  connected: boolean
  close: () => void
  onPass: () => void
  onLike: () => void
  onMessage: () => void
}) {
  return (
    <Modal close={close} title={`${person.name}, beyond the basics`}>
      <div className="flex items-center gap-4 rounded-2xl bg-[#eee9fc] p-4">
        <Photo
          src={person.image}
          name={person.name}
          className="size-20 shrink-0 rounded-2xl object-[50%_22%]"
        />
        <div className="min-w-0">
          <b className="text-sm">
            {[`${person.name}, ${person.age}`, person.city]
              .filter(Boolean)
              .join(" · ")}
          </b>
          {person.bio && (
            <p className="mt-1 text-sm leading-relaxed text-[#625e57]">
              {person.bio}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {person.values.map((value) => (
          <span
            key={value}
            className="rounded-full border border-[#dcd8ce] bg-white px-3 py-1.5 text-xs font-semibold"
          >
            {value}
          </span>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {person.prompts.map((prompt) => (
          <p
            key={prompt}
            className="rounded-2xl border border-[#e1ddd4] bg-white p-4 font-serif text-lg leading-snug"
          >
            {prompt}
          </p>
        ))}
      </div>
      {person.socials.length > 0 && (
        <p className="mt-4 flex gap-2 text-xs leading-relaxed text-[#77736b]">
          <Icon name="link" className="size-4 shrink-0" />
          <span>
            Shares{" "}
            {joinList(
              person.socials.map(
                (social) =>
                  `${social.name} (${socialDisplay(social.name, social.handle)})`,
              ),
            )}{" "}
            as context. Nothing is posted back to their accounts.
          </span>
        </p>
      )}
      {(inDeck || connected) && (
        <div className="mt-6 flex gap-3 border-t border-[#e5e1d7] pt-5">
          {inDeck ? (
            <>
              <button
                type="button"
                onClick={onPass}
                className={`h-12 flex-1 ${BTN_GHOST}`}
              >
                <Icon name="x" className="size-4" />
                Pass
              </button>
              <button
                type="button"
                onClick={onLike}
                className={`h-12 flex-1 ${BTN_PRIMARY}`}
              >
                <Icon name="heart" className="size-4" />
                {"I'm intrigued"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onMessage}
              className={`h-12 flex-1 ${BTN_DARK}`}
            >
              <Icon name="message" className="size-4" />
              Message {person.name}
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}

function initialView(): ViewMode {
  return window.location.hash === BOARD_HASH ? "board" : "app"
}

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>(initialView)
  const [session, setSession] = useState<Session>({ status: "loading" })
  const [authNotice, setAuthNotice] = useState("")
  const [page, setPage] = useState<Page>("discover")
  const [people, setPeople] = useState<Record<string, Person>>({})
  const [queue, setQueue] = useState<string[]>([])
  const [passed, setPassed] = useState<string[]>([])
  const [connections, setConnections] = useState<string[]>([])
  const [threads, setThreads] = useState<Record<string, Thread>>({})
  const [profile, setProfile] = useState<Profile>(INITIAL_PROFILE)
  const [hasProfile, setHasProfile] = useState(false)
  const [lens, setLens] = useState<Lens>(INITIAL_LENS)
  const [priorities, setPriorities] = useState<string[]>(INITIAL_PRIORITIES)
  const [paused, setPaused] = useState(false)
  const [tourSeen, setTourSeen] = useState(true)
  const [tourOpen, setTourOpen] = useState(false)
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const [threadOpen, setThreadOpen] = useState(false)
  const [storyId, setStoryId] = useState<string | null>(null)
  const [peek, setPeek] = useState<{
    title: string
    body: string
    href?: string
  } | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  // Preferences as last saved, so only real changes are sent.
  const savedPrefs = useRef("")
  // Messages sent but not yet confirmed, kept through inbox refreshes.
  const pendingMessages = useRef<Record<string, ChatMessage[]>>({})
  // Matches already shown, so only new ones get a "mutual" notice.
  const knownMatches = useRef<Set<string> | null>(null)
  // Local passes and likes, so a slow refresh can't bring someone back.
  const actedOn = useRef(new Map<string, "pass" | "like">())
  const threadsRef = useRef(threads)
  useEffect(() => {
    threadsRef.current = threads
  }, [threads])

  PEOPLE_BY_ID = people
  const live = session.status === "ready" && hasProfile

  const rememberPeople = useCallback((list: Person[]) => {
    setPeople((current) => {
      const next = { ...current }
      for (const person of list) next[person.id] = fromServer(person)
      return next
    })
  }, [])

  const changePage = useCallback((next: Page) => {
    setPage(next)
    setThreadOpen(false)
    setNotice(null)
    window.scrollTo({ top: 0 })
  }, [])

  const openThread = useCallback(
    (id: string) => {
      changePage("messages")
      setActiveThread(id)
      setThreadOpen(true)
    },
    [changePage],
  )

  const resetData = useCallback(() => {
    setPeople({})
    setQueue([])
    setPassed([])
    setConnections([])
    setThreads({})
    setProfile(INITIAL_PROFILE)
    setHasProfile(false)
    setLens(INITIAL_LENS)
    setPriorities(INITIAL_PRIORITIES)
    setPaused(false)
    setTourSeen(true)
    setTourOpen(false)
    setActiveThread(null)
    setThreadOpen(false)
    setStoryId(null)
    setPeek(null)
    setNotice(null)
    setPage("discover")
    pendingMessages.current = {}
    knownMatches.current = null
    actedOn.current.clear()
    savedPrefs.current = ""
  }, [])

  const endSession = useCallback(
    (message: string) => {
      resetData()
      setAuthNotice(message)
      setSession({ status: "signedOut" })
    },
    [resetData],
  )

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        endSession("Your session ended. Sign in again to keep going.")
        return
      }
      setNotice({ text: errorText(error) })
    },
    [endSession],
  )

  const applyMe = useCallback((payload: MePayload) => {
    const prefs = payload.preferences
    const nextLens = { ...INITIAL_LENS, ...(prefs?.lens ?? {}) }
    const nextPriorities = prefs?.priorities ?? INITIAL_PRIORITIES
    const nextPaused = prefs?.paused ?? false
    const nextTourSeen = prefs?.tourSeen ?? false
    savedPrefs.current = JSON.stringify({
      lens: nextLens,
      priorities: nextPriorities,
      paused: nextPaused,
      tourSeen: nextTourSeen,
    })
    setLens(nextLens)
    setPriorities(nextPriorities)
    setPaused(nextPaused)
    setTourSeen(nextTourSeen)
    setProfile(payload.profile ? withDefaults(payload.profile) : INITIAL_PROFILE)
    setHasProfile(payload.profile !== null)
    setSession({ status: "ready", account: payload.account })
  }, [])

  const loadSession = useCallback(() => {
    setSession({ status: "loading" })
    api
      .get<MePayload>("me")
      .then(applyMe)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401)
          setSession({ status: "signedOut" })
        else setSession({ status: "offline", message: errorText(error) })
      })
  }, [applyMe])

  useEffect(() => {
    loadSession()
  }, [loadSession])

  const refreshInbox = useCallback(async () => {
    const data = await api.get<{
      people: Person[]
      threads: Record<string, Thread>
    }>("inbox")
    rememberPeople(data.people)
    const ids = data.people.map((person) => person.id)
    const known = knownMatches.current
    const fresh = known && data.people.find((person) => !known.has(person.id))
    if (fresh)
      setNotice({
        text: `It's mutual: ${fresh.name} is intrigued too.`,
        actionLabel: "Message",
        onAction: () => openThread(fresh.id),
      })
    knownMatches.current = new Set(ids)
    setConnections(ids)
    setThreads(() => {
      const next: Record<string, Thread> = {}
      for (const id of ids) {
        const thread = data.threads[id] ?? {
          messages: [],
          unread: 0,
          online: false,
        }
        const pending = pendingMessages.current[id] ?? []
        next[id] = { ...thread, messages: [...thread.messages, ...pending] }
      }
      return next
    })
    setQueue((current) => current.filter((id) => !ids.includes(id)))
  }, [openThread, rememberPeople])

  const refreshDiscover = useCallback(async () => {
    const data = await api.get<{ people: Person[]; passed: Person[] }>(
      "discover",
    )
    rememberPeople([...data.people, ...data.passed])
    const acted = actedOn.current
    const fresh = data.people
      .map((person) => person.id)
      .filter((id) => !acted.has(id))
    setQueue((current) => {
      const keep = current.filter((id) => fresh.includes(id))
      return [...keep, ...fresh.filter((id) => !keep.includes(id))]
    })
    setPassed((current) => {
      const local = current.filter((id) => acted.get(id) === "pass")
      const server = data.passed
        .map((person) => person.id)
        .filter((id) => acted.get(id) !== "like" && !local.includes(id))
      return [...local, ...server]
    })
  }, [rememberPeople])

  // Keep connections and messages current while the tab is open.
  useEffect(() => {
    if (!live) return
    const visible = () => document.visibilityState === "visible"
    const quietly = (load: () => Promise<void>) =>
      load().catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) handleError(error)
      })
    refreshInbox().catch(handleError)
    refreshDiscover().catch(handleError)
    const inbox = window.setInterval(() => {
      if (visible()) quietly(refreshInbox)
    }, INBOX_POLL_MS)
    const discover = window.setInterval(() => {
      if (visible()) quietly(refreshDiscover)
    }, DISCOVER_POLL_MS)
    const onVisible = () => {
      if (visible()) quietly(refreshInbox)
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(inbox)
      window.clearInterval(discover)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [live, refreshInbox, refreshDiscover, handleError])

  // Save preference changes shortly after they settle.
  const prefsJson = JSON.stringify({ lens, priorities, paused, tourSeen })
  useEffect(() => {
    if (session.status !== "ready" || savedPrefs.current === prefsJson) return
    const id = window.setTimeout(() => {
      api
        .put("me/preferences", JSON.parse(prefsJson))
        .then(() => {
          savedPrefs.current = prefsJson
        })
        .catch(handleError)
    }, 500)
    return () => window.clearTimeout(id)
  }, [prefsJson, session.status, handleError])

  const closeStory = useCallback(() => setStoryId(null), [])
  const closePeek = useCallback(() => setPeek(null), [])
  const closeTour = useCallback(() => {
    setTourSeen(true)
    setTourOpen(false)
  }, [setTourSeen])
  const markRead = useCallback(
    (id: string) => {
      if (!threadsRef.current[id]?.unread) return
      setThreads((prev) =>
        prev[id] ? { ...prev, [id]: { ...prev[id], unread: 0 } } : prev,
      )
      api.post(`messages/${id}/read`).catch(handleError)
    },
    [handleError],
  )

  useEffect(() => {
    const favicon =
      document.querySelector<HTMLLinkElement>("link[rel='icon']") ??
      document.createElement("link")
    favicon.rel = "icon"
    favicon.type = "image/svg+xml"
    favicon.href = `${import.meta.env.BASE_URL}date-seriously-icon.svg`
    if (!favicon.parentNode) document.head.appendChild(favicon)
  }, [])

  useEffect(() => {
    const onHash = () => setViewMode(initialView())
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 5200)
    return () => window.clearTimeout(id)
  }, [notice])

  const switchView = (next: ViewMode) => {
    setViewMode(next)
    window.history.replaceState(
      null,
      "",
      next === "board"
        ? BOARD_HASH
        : window.location.pathname + window.location.search,
    )
    window.scrollTo({ top: 0 })
  }

  const updateLens = (changes: Partial<Lens>) =>
    setLens((current) => ({ ...current, ...changes }))

  const unread = connections.reduce(
    (sum, id) => sum + (threads[id]?.unread ?? 0),
    0,
  )
  const deck = queue.flatMap((id) => {
    const person = personById(id)
    return person ? [{ person, reasons: lensGaps(person, lens) }] : []
  })
  const visible = deck
    .filter((item) => item.reasons.length === 0)
    .map((item) => item.person)
  const hidden = deck.filter((item) => item.reasons.length > 0)
  const storyPerson = storyId ? personById(storyId) : undefined

  function undoPass(id: string, write: Promise<unknown>) {
    actedOn.current.delete(id)
    setPassed((current) => current.filter((item) => item !== id))
    setQueue((current) => [id, ...current.filter((item) => item !== id)])
    setNotice(null)
    write.then(() => api.delete(`passes/${id}`)).catch(handleError)
  }

  function pass(id: string) {
    actedOn.current.set(id, "pass")
    setQueue((current) => current.filter((item) => item !== id))
    setPassed((current) => [id, ...current.filter((item) => item !== id)])
    const write = api.post(`passes/${id}`).catch(handleError)
    setNotice({
      text: `Passed on ${personById(id)?.name ?? "them"}.`,
      actionLabel: "Undo",
      onAction: () => undoPass(id, write),
    })
  }

  async function like(id: string) {
    const person = personById(id)
    if (!person) return
    actedOn.current.set(id, "like")
    setQueue((current) => current.filter((item) => item !== id))
    setPassed((current) => current.filter((item) => item !== id))
    try {
      const { matched } = await api.post<{ matched: boolean }>(`likes/${id}`)
      if (!matched) {
        setNotice({
          text: `Noted. If ${person.name} is intrigued too, you'll connect.`,
        })
        return
      }
      knownMatches.current?.add(id)
      await refreshInbox()
      setNotice({
        text: `It's mutual: ${person.name} is intrigued too.`,
        actionLabel: "Message",
        onAction: () => openThread(id),
      })
    } catch (error) {
      actedOn.current.delete(id)
      setQueue((current) => [id, ...current.filter((item) => item !== id)])
      handleError(error)
    }
  }

  function dropPending(id: string, tempId: string) {
    pendingMessages.current[id] = (pendingMessages.current[id] ?? []).filter(
      (message) => message.id !== tempId,
    )
  }

  function sendMessage(id: string, text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    const temp: ChatMessage = {
      id: tempMessageId(),
      from: "me",
      text: trimmed,
      at: Date.now(),
    }
    pendingMessages.current[id] = [...(pendingMessages.current[id] ?? []), temp]
    setThreads((prev) => {
      const thread = prev[id] ?? { messages: [], unread: 0, online: false }
      return { ...prev, [id]: { ...thread, messages: [...thread.messages, temp] } }
    })
    api
      .post<{ message: ChatMessage }>(`messages/${id}`, { text: trimmed })
      .then(({ message }) => {
        dropPending(id, temp.id)
        setThreads((prev) => {
          const thread = prev[id]
          if (!thread) return prev
          // A refresh may already have brought in the saved copy.
          const saved = thread.messages.some((item) => item.id === message.id)
          const messages = saved
            ? thread.messages.filter((item) => item.id !== temp.id)
            : thread.messages.map((item) => (item.id === temp.id ? message : item))
          return { ...prev, [id]: { ...thread, messages } }
        })
      })
      .catch((error: unknown) => {
        dropPending(id, temp.id)
        setThreads((prev) => {
          const thread = prev[id]
          if (!thread) return prev
          const messages = thread.messages.filter((item) => item.id !== temp.id)
          return { ...prev, [id]: { ...thread, messages } }
        })
        handleError(error)
      })
  }

  function removeConnection(id: string) {
    if (!connections.includes(id)) return
    actedOn.current.set(id, "pass")
    knownMatches.current?.delete(id)
    setConnections((current) => current.filter((item) => item !== id))
    setThreads((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    if (activeThread === id) setActiveThread(null)
    const write = api.delete(`likes/${id}`).catch(handleError)
    setNotice({
      text: `${personById(id)?.name ?? "They"} was removed from your connections.`,
      actionLabel: "Undo",
      onAction: () => {
        actedOn.current.delete(id)
        knownMatches.current?.add(id)
        setNotice(null)
        write
          .then(() => api.post(`likes/${id}`))
          .then(refreshInbox)
          .catch(handleError)
      },
    })
  }

  async function saveProfile(next: Profile) {
    try {
      const { profile: saved } = await api.put<{ profile: Profile }>(
        "me/profile",
        next,
      )
      setProfile(withDefaults(saved))
      return true
    } catch (error) {
      handleError(error)
      return false
    }
  }

  async function finishOnboarding(next: Profile, coords: Coords | null) {
    try {
      const { profile: saved } = await api.put<{ profile: Profile }>(
        "me/profile",
        next,
      )
      let finished = withDefaults(saved)
      if (coords) {
        // The profile is saved either way; distance is optional.
        await api
          .put("me/location", coords)
          .then(() => {
            finished = { ...finished, hasLocation: true }
          })
          .catch(() => undefined)
      }
      const first = !hasProfile
      setProfile(finished)
      setHasProfile(true)
      changePage(first ? "discover" : "profile")
      if (!first) refreshDiscover().catch(handleError)
      return null
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleError(error)
      return errorText(error)
    }
  }

  async function shareLocation(share: boolean) {
    try {
      const coords = share ? await requestPosition() : { lat: null, lng: null }
      await api.put("me/location", coords)
      setProfile((current) => ({ ...current, hasLocation: share }))
      setNotice({
        text: share
          ? "Location updated. Distances are approximate."
          : "Location removed. Distance filters skip you now.",
      })
      refreshDiscover().catch(handleError)
    } catch (error) {
      handleError(error)
    }
  }

  function signOut() {
    api
      .post("auth/logout")
      .catch(() => undefined)
      .finally(() => endSession("You're signed out. See you when you're ready."))
  }

  function deleteAccount() {
    api
      .delete("me")
      .then(() =>
        endSession("Your account and everything in it have been deleted."),
      )
      .catch(handleError)
  }

  // Relax only the settings that are actually keeping someone out.
  function widenLens() {
    if (hidden.length === 0) return
    setLens((current) => {
      const next = { ...current }
      for (const { person } of hidden) {
        if (!next.genders.includes("Everyone"))
          next.genders = normalizeGenders([...next.genders, person.gender])
        next.ageMin = Math.min(next.ageMin, person.age)
        next.ageMax = Math.max(next.ageMax, person.age)
        if (person.miles !== null)
          next.distance = Math.min(
            MAX_DISTANCE,
            Math.max(next.distance, person.miles),
          )
        if (person.socials.length < MIN_SOCIALS) next.socialOnly = false
      }
      return next
    })
    setNotice({
      text: `Lens widened to include ${plural(hidden.length, "more person", "more people")}.`,
    })
  }

  function reviewPassed() {
    for (const id of passed) actedOn.current.delete(id)
    setQueue((current) => [
      ...passed,
      ...current.filter((id) => !passed.includes(id)),
    ])
    setPassed([])
    api.delete("passes").catch(handleError)
  }

  if (viewMode === "board")
    return <PresentationBoard onSwitchToApp={() => switchView("app")} />

  if (session.status === "loading")
    return <StatusScreen title="Opening Date Seriously…" />

  if (session.status === "offline")
    return (
      <StatusScreen
        title="We can't reach Date Seriously"
        copy={session.message}
        onRetry={loadSession}
      />
    )

  if (session.status === "signedOut")
    return (
      <AuthPage
        notice={authNotice}
        onAuthed={(payload) => {
          setAuthNotice("")
          setPage("discover")
          applyMe(payload)
        }}
      />
    )

  // A new account has no profile yet, so the app opens on the setup steps.
  const needsProfile = !hasProfile
  if (page === "onboarding" || needsProfile) {
    return (
      <main className="min-h-screen bg-[#f5f3ed] px-4 py-6 text-[#201e1a] sm:px-5 sm:py-8">
        <OnboardingPage profile={profile} finish={finishOnboarding} />
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-[#f5f3ed] text-[#201e1a]">
      <Header
        page={page}
        setPage={changePage}
        unread={unread}
        profile={profile}
        onBoard={() => switchView("board")}
      />
      <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-[104px] sm:px-5 lg:px-10">
        <div key={page} className="animate-rise">
          {page === "discover" && (
            <DiscoverPage
              person={visible[0] ?? null}
              paused={paused}
              hidden={hidden}
              queueEmpty={queue.length === 0}
              passedCount={passed.length}
              fitCount={visible.length}
              myValues={profile.values}
              onPass={pass}
              onLike={like}
              onOpenStory={setStoryId}
              onPeek={(person, social) =>
                setPeek({
                  title: `${person.name} on ${social.name}`,
                  body: `${person.name} added ${social.name} as ${socialDisplay(social.name, social.handle)}. The link opens ${social.name} in a new tab. Nothing is posted to their account.`,
                  href: socialUrl(social.name, social.handle) ?? undefined,
                })
              }
              onResume={() => setPaused(false)}
              onWiden={widenLens}
              onConnections={() => changePage("connections")}
              onReviewPassed={reviewPassed}
              onPreferences={() => changePage("preferences")}
            />
          )}
          {page === "connections" && (
            <ConnectionsPage
              ids={connections}
              threads={threads}
              setPage={changePage}
              onOpenStory={setStoryId}
              onOpenThread={openThread}
              onRemove={removeConnection}
            />
          )}
          {page === "messages" && (
            <MessagesPage
              ids={connections}
              threads={threads}
              activeId={activeThread}
              threadOpen={threadOpen}
              onSelect={(id) => {
                setActiveThread(id)
                setThreadOpen(true)
              }}
              onBack={() => setThreadOpen(false)}
              onSend={sendMessage}
              onRead={markRead}
              onOpenStory={setStoryId}
              onDiscover={() => changePage("discover")}
            />
          )}
          {page === "profile" && (
            <ProfilePage
              profile={profile}
              onSave={saveProfile}
              onLocation={shareLocation}
              onPeek={(title, body, href) => setPeek({ title, body, href })}
              onNotice={(text) => setNotice({ text })}
              onTour={() => {
                changePage("discover")
                setTourOpen(true)
              }}
              setPage={changePage}
            />
          )}
          {page === "preferences" && (
            <PreferencesPage
              lens={lens}
              updateLens={updateLens}
              priorities={priorities}
              setPriorities={setPriorities}
              paused={paused}
              setPaused={setPaused}
              fitCount={visible.length}
              deckCount={deck.length}
              onPreview={() => changePage("discover")}
              onSignOut={signOut}
              onDelete={deleteAccount}
              onLimit={() =>
                setNotice({
                  text: `Choose up to ${MAX_PRIORITIES} priorities.`,
                })
              }
            />
          )}
        </div>
      </main>
      <MobileNav page={page} setPage={changePage} unread={unread} />
      {storyPerson && (
        <StoryModal
          person={storyPerson}
          inDeck={queue.includes(storyPerson.id)}
          connected={connections.includes(storyPerson.id)}
          close={closeStory}
          onPass={() => {
            closeStory()
            pass(storyPerson.id)
          }}
          onLike={() => {
            closeStory()
            like(storyPerson.id)
          }}
          onMessage={() => {
            closeStory()
            openThread(storyPerson.id)
          }}
        />
      )}
      {peek && (
        <Modal close={closePeek} title={peek.title}>
          <p className="text-sm leading-relaxed text-[#625e57]">{peek.body}</p>
          {peek.href && (
            <a
              href={peek.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-5 h-12 w-full ${BTN_DARK}`}
            >
              <Icon name="link" className="size-4" />
              Open profile
            </a>
          )}
        </Modal>
      )}
      {(tourOpen || !tourSeen) && page === "discover" && (
        <Tour steps={TOUR_STEPS} onClose={closeTour} />
      )}
      {notice && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex w-[min(92vw,460px)] -translate-x-1/2 animate-rise items-center justify-between gap-2 rounded-full bg-[#201e1a] py-2 pl-5 pr-2 text-sm text-white shadow-xl md:bottom-8"
        >
          <span className="min-w-0 truncate">{notice.text}</span>
          <span className="flex shrink-0 items-center">
            {notice.onAction && (
              <button
                type="button"
                onClick={notice.onAction}
                className="rounded-full px-3 py-1.5 font-bold text-[#f8a58f] transition hover:bg-white/10"
              >
                {notice.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss"
              className="grid size-8 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <Icon name="x" className="size-4" />
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
