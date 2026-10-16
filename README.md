# Date Seriously 🧡

> **Meet the person, not the profile picture.**  
> An intentional dating experience integrated with authentic social media context, shared values, and human voice notes. Built with React 19, TypeScript, Vite, and Tailwind CSS v4.

---

## 🌟 Overview

**Date Seriously** reimagines modern connection by replacing shallow, high-speed swipe mechanics with depth, shared texture, and intentionality. Instead of judging someone solely by a filtered photo, Date Seriously showcases how people actually live: their music rotations on Spotify, their Letterboxd movie logs, their weekend cycling on Strava, their ceramic projects on Instagram, and the core values that guide their decisions.

---

## ✨ Features

### 🔍 1. Intentional Discovery ("Your Lens")
- **Multi-Vector Compatibility**: Matches show why two people click based on three distinct compatibility pillars: *Shared Values*, *Shared Obsessions*, and *Same Energy*.
- **Voice Intros**: Listen to audio voice notes directly on profile cards with animated progress indicators.
- **"See Full Story" Modal**: Dive deeper into long-form reflections and personal prompts.
- **Smart Filtering & Transparency**: When someone doesn't match your current criteria (distance, age, verification status), the app explicitly explains why they were filtered out and lets you "widen the lens" with one tap.
- **Pacing & Pause Controls**: Discovery can be paused at any time while preserving existing conversations.

### 🌐 2. Social Media Context
- **Curated Platform Previews**: Connects external social footprints (Instagram, Spotify, Letterboxd, Strava, TikTok, Pinterest, Goodreads, Are.na).
- **Safe Peeking**: View connected handles and interests without exposing private data or posting back to external accounts.
- **Rich Profile Requirements**: Filter discovery to prioritize people who have connected two or more active social profiles.

### 💬 3. Meaningful Conversations & Date Planner
- **Messaging between matches**: Live-updating chat with unread badges, read state, and real presence ("Active now").
- **Low-Pressure Date Ideas**: Built-in date planning generator with relaxed suggestions (*"Coffee and a walk"*, *"Visit a small gallery"*, *"Drinks and live music"*).
- **Searchable Inbox**: Instant keyword and name search across all conversations and messages.
- **Safety First**: Helpful community reminders emphasizing privacy and respect.

### 🤝 4. Curated Connections Circle
- **Intentional Connection Limits**: Organizes matches into *All*, *New*, and *Talking* tabs.
- **No Conversation Countdowns**: Encourages thoughtful replies without gamified pressure or expiring matches.
- **Connection Management**: Effortlessly manage and remove connections when either party decides to move on.

### 👤 5. Profile Studio & Onboarding
- **Live Profile Depth Meter**: Real-time percentage score evaluating completeness based on bio, values, answers, and social connections.
- **Interactive Editing**: Inline photo replacement, bio updates, pronoun choices, and values selector.
- **No pre-filled profile**: a new visitor starts with an empty profile and builds it themselves.
- **4-Step Onboarding Wizard** (shown first, before the rest of the app):
  1. *Let's start with you* (Name and age required; photo, city, pronouns optional)
  2. *What grounds you?* (Core values selection, at least one)
  3. *Connect the real you* (Type the handles you want visible; optional)
  4. *Give them something to ask about* (Prompt answers; optional)

---

## 🛠️ Tech Stack

| Technology | Purpose |
| :--- | :--- |
| **[React 19](https://react.dev/)** | Modern component architecture, state management & hooks |
| **[TypeScript 5.7](https://www.typescriptlang.org/)** | Type-safe models, props, and robust domain types |
| **[Vite 8](https://vite.dev/)** | Fast HMR dev server and optimized production bundler |
| **[Tailwind CSS v4](https://tailwindcss.com/)** | Next-generation CSS framework with `@tailwindcss/vite` |
| **[DM Sans](https://fonts.google.com/specimen/DM+Sans) & [Fraunces](https://fonts.google.com/specimen/Fraunces)** | Editorial typography pairing serif headlines with clean modern sans-serif |
| **[oxfmt](https://oxc.rs/)** | Ultra-fast code formatting toolchain |

---

## 🎨 Design System & Aesthetics

- **Color Palette**:
  - **Background**: Warm linen cream (`#f5f3ed` / `#fffdf8`)
  - **Primary Text & Charcoal**: Espresso black (`#201e1a`)
  - **Brand Accent**: Terracotta coral (`#f06744` / `#f8a58f`)
  - **Secondary Accents**: Soft lavender (`#eee9fc` / `#7356bd`) & Sage green (`#dff0e5` / `#347356`)
  - **Borders & Dividers**: Gentle sand (`#dcd8ce` / `#e1ddd4`)
- **Typography**:
  - Headlines: *Fraunces* (variable optical serif)
  - Body & UI: *DM Sans* (clean geometric sans-serif)

---

## 📁 Project Structure

```text
├── public/
│   └── date-seriously-icon.svg    # Application SVG brand favicon
├── server/
│   ├── api.ts                     # /api routes (mounted by vite.config.ts and server/index.ts)
│   ├── auth.ts                    # Passwords, sessions, cookies, rate limits
│   ├── db.ts                      # Neon client and schema migrations
│   └── index.ts                   # Production server (`pnpm start`)
├── src/
│   ├── App.tsx                    # Main app component, pages, state & business logic
│   ├── Tour.tsx                   # First-run guided tour (spotlight + step card)
│   ├── ErrorBoundary.tsx          # Top-level crash screen with reload / reset actions
│   ├── api.ts                     # Browser client for the /api routes
│   ├── main.tsx                   # React 19 entrypoint mounting into #root
│   ├── index.css                  # Tailwind CSS v4 imports, Google Fonts & theme tokens
│   └── vite-env.d.ts              # Vite environment type declarations
├── index.html                     # HTML root entry shell
├── package.json                   # Dependencies, scripts, and metadata
├── tsconfig.json                  # TypeScript compiler settings
├── vite.config.ts                 # Vite setup with React & Tailwind CSS v4 plugins
└── README.md                      # Project documentation
```

---

## 🚀 Getting Started

### Prerequisites

Ensure you have **Node.js** (v20+ recommended) and a package manager (`npm` or `pnpm`) installed.

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "Dating app with social media"
   ```

2. **Install dependencies**:
   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Open in browser**:
   Navigate to the local URL displayed in your terminal (typically `http://localhost:5173` or `http://localhost:8443`).

---

## 📜 Available Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server with Hot Module Replacement (HMR) |
| `npm run build` | Compiles TypeScript and creates an optimized production bundle in `dist/` |
| `npm run preview` | Locally previews the production build (with the API) |
| `npm run start` | Runs the production server (`server/index.ts`) on `$PORT` |
| `npm run typecheck` | Type-checks the project with `tsc --noEmit` |
| `npm run format` | Runs `oxfmt`. **Do not use with the pinned 0.2.0** — see the note below |

> **Formatter warning:** `oxfmt@0.2.0` drops the separators inside single-line type literals
> (`{ a: string; b: string }` becomes `{ a: string b: string }`) and also rewrites files inside
> `node_modules`. Upgrade oxfmt before running `format`. If it has already been run, delete
> `node_modules` and reinstall.

---

## 🧭 Onboarding Tour

First-time visitors get an eight-step guided tour of Discover, the navigation, Preferences, and
Profile. It can be skipped (button or `Esc`), stepped with the arrow keys, and replayed from
**Profile → Replay the tour**. Steps live in `TOUR_STEPS` in `src/App.tsx`; each one points at an
element through a `data-tour="..."` attribute, and steps whose element is not on screen are skipped.

---

## 📱 Responsive Layout

| Width | Layout |
| :--- | :--- |
| Phone (< 768px) | Bottom tab bar, single-column pages, Messages as list → thread with a back button, dialogs as bottom sheets |
| Tablet (768–1023px) | Top navigation with compact icon buttons, two-pane Messages, profile photo beside its details |
| Desktop (≥ 1024px) | Full header labels, two-column Discover card, Profile and Preferences with a sidebar |

Checked from 320px to 1920px wide with no horizontal scrolling.

---

## 💾 Accounts, Data & Matching

Everything is stored in **Neon Postgres**. There is no sample data: everyone you see is a real
account.

- **Accounts:** email + password (scrypt-hashed). Sessions are random tokens in an `HttpOnly`,
  `SameSite=Lax` cookie, stored only as SHA-256 hashes, valid for 30 days. Sign-in and sign-up
  are rate limited.
- **Profiles:** after signing up, onboarding creates the profile (name, age, how you identify,
  values, optional photo, city, pronouns, socials, prompts, and approximate location). Every
  completed, un-paused profile appears in other members' Discover.
- **Matching:** "I'm intrigued" is a like. When both people like each other, it's a match. Both
  see each other in Connections and can message. Discover shows **Intrigued by you** on people
  who already liked you. Removing a connection un-likes them and keeps them out of Discover.
- **Messages:** only mutual connections can message. Unread counts and read state are stored per
  message. The open app refreshes the inbox every 4 seconds while the tab is visible.
- **Distance:** sharing location is optional and rounded to about 1 km before storing. People
  without a location are never filtered out by distance.
- **Compatibility:** the match % and "Why you might click" come from shared values, shared
  platforms, and closeness (`toPerson` in `server/api.ts`).
- **Pausing** hides your profile from Discover. **Delete account** removes the account and all
  its data.

### Server

| File | Purpose |
| :--- | :--- |
| `server/db.ts` | Neon client and schema migrations (run automatically on first request) |
| `server/auth.ts` | Password hashing, session tokens, cookies, rate limiting |
| `server/api.ts` | All `/api/*` routes |
| `server/index.ts` | Production server: serves `dist/` and the API |
| `src/api.ts` | Browser client for the API |

Tables live in their own `date_seriously` schema (`accounts`, `sessions`, `profiles`,
`preferences`, `likes`, `passes`, `messages`), so they don't collide with other tables in the same
database. `DATABASE_URL` is read from the environment or `.env` (see `.env.example`) and is never
bundled into browser code.

## 🚢 Deploying

**Live:** https://date-seriously.vercel.app

### Vercel (current setup)

The frontend is built to `dist/` and the API runs as one serverless function, `api/index.ts`,
which wraps the same `server/api.ts` used locally. `vercel.json` rewrites `/api/*` to it and
everything else to `index.html`.

```bash
vercel env add DATABASE_URL production   # once, per environment
vercel deploy                            # preview (behind Vercel login)
vercel deploy --prod                     # production
```

`.vercelignore` keeps `.env` and agent/design-tool files out of uploads.

### Any Node host

The app needs a Node server (Node 22.18+ runs the TypeScript server files directly):

```bash
pnpm install
pnpm build                       # writes the frontend to dist/
DATABASE_URL=... PORT=8080 pnpm start
```

Put it behind HTTPS (the session cookie is marked `Secure` when the request is HTTPS or
`X-Forwarded-Proto: https`). For fast responses, host it in the same region as the Neon
database (AWS us-east-1). A static host alone serves only the UI,
and the app will show "We can't reach Date Seriously".

- **Search engines:** the site ships `noindex` (a meta tag in `index.html` and
  `public/robots.txt`). Remove both when it should be indexed.

## 🧩 Key Data Models

```typescript
type Person = {
  id: string;
  name: string;
  age: number;
  gender: "Women" | "Men" | "Non-binary";
  city: string;
  miles: number;
  match: number;
  image: string;
  bio: string;
  values: string[];
  socials: { name: string; handle: string }[];
  prompts: string[];
  reasons: [string, string][];
  opener: string;
  voiceSeconds: number;
  verified: boolean;
};
```

---

## 📄 License

This project is private and created as part of the **Date Seriously** application. All rights reserved.
