import { useEffect, useRef, useState, type ReactNode } from "react";

type ChatBubble = {
  from: "arjun" | "maya";
  text: string;
  time: string;
};

const ARJUN_PHOTO = "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop";
const SCREENS = [
  { number: "01", title: "Your lens" },
  { number: "02", title: "Why you might click" },
  { number: "03", title: "The full story" },
  { number: "04", title: "Start with something real" },
  { number: "05", title: "From match to meeting" },
];
const VOICE_SECONDS = 20;
const WAVEFORM = [40, 70, 95, 60, 80, 100, 45, 90, 75, 30, 85, 60, 40, 70, 90, 50, 65, 80];
const SUGGESTED_OPENER =
  "Your answer about independent films caught my attention. What’s a film that stayed with you?";
const INITIAL_CHAT: ChatBubble[] = [
  {
    from: "arjun",
    text: "Hey Maya! Glad we connected. I noticed your note about small galleries in the neighborhood.",
    time: "8:38 PM",
  },
  {
    from: "maya",
    text: "Hi Arjun! Yes, they’re one of my favorite Saturday rituals. Less crowd, more room to breathe.",
    time: "8:45 PM",
  },
];
const DATE_IDEAS = [
  {
    title: "Coffee + a walk",
    image: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=300&q=80",
    copy: "Low-key, daytime, unhurried walk through Fort Greene Park with warm drinks.",
    venue: "Fort Greene Plaza",
  },
  {
    title: "Independent cinema",
    image: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=300&q=80",
    copy: "Catch a classic 35mm screening followed by discussion over tea.",
    venue: "Metrograph / BAM",
  },
  {
    title: "Small gallery",
    image: "https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=300&q=80",
    copy: "Quiet afternoon browsing contemporary ceramic and print exhibitions.",
    venue: "Pioneer Works",
  },
];
const AVAILABILITY = ["Weekday evening", "Saturday afternoon", "Sunday morning"];

function goToScreen(number: string) {
  document
    .getElementById(`screen-${number}`)
    ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

// Icons for presentation board
function Icon({ name, className = "size-4" }: { name: string; className?: string }) {
  switch (name) {
    case "heart":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      );
    case "bookmark":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </svg>
      );
    case "x":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case "check":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case "play":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6 3 20 12 6 21 6 3" />
        </svg>
      );
    case "pause":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16" />
          <rect x="14" y="4" width="4" height="16" />
        </svg>
      );
    case "arrow-right":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case "send":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        </svg>
      );
    case "shield":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "sparkle":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        </svg>
      );
    case "compass":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      );
    case "users":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "calendar":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
          <line x1="16" x2="16" y1="2" y2="6" />
          <line x1="8" x2="8" y1="2" y2="6" />
          <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
      );
    case "user":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "settings":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    default:
      return null;
  }
}

// Smartphone Bezel Frame with Notch and Status Bar
function PhoneMockup({
  number,
  title,
  subtitle,
  children,
}: {
  number: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div id={`screen-${number}`} className="flex snap-center flex-col items-center max-[359px]:[zoom:0.85]">
      {/* Header Label above each phone */}
      <div className="mb-4 text-center">
        <div className="flex items-center justify-center gap-2">
          <span className="font-mono text-xs font-bold tracking-widest text-[#f06744]">{number}</span>
          <span className="h-1 w-1 rounded-full bg-[#dcd8ce]" />
          <h3 className="font-serif text-lg font-bold tracking-tight text-[#201e1a] sm:text-xl">{title}</h3>
        </div>
        <p className="mt-0.5 text-xs font-medium tracking-wide text-[#77736b]">{subtitle}</p>
      </div>

      {/* Titanium Frame */}
      <div className="relative w-[340px] shrink-0 rounded-[46px] border-[9px] border-[#201e1a] bg-[#fffdf8] shadow-[0_25px_60px_-15px_rgba(32,30,26,0.22)] ring-1 ring-black/10 sm:w-[355px]">
        {/* Dynamic Island / Notch */}
        <div className="absolute left-1/2 top-3 z-30 h-[22px] w-[95px] -translate-x-1/2 rounded-full bg-[#201e1a]">
          <div className="absolute right-3 top-2 h-2 w-2 rounded-full bg-[#2a2824]" />
        </div>

        {/* Status Bar */}
        <div className="flex h-11 items-center justify-between px-6 text-[11px] font-semibold text-[#201e1a]">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#201e1a]" />
            <span className="h-2.5 w-1.5 rounded-sm bg-[#201e1a]" />
            <div className="h-2.5 w-4 rounded-sm border border-[#201e1a] p-0.5">
              <div className="h-full w-full bg-[#201e1a]" />
            </div>
          </div>
        </div>

        {/* Screen Viewport with smooth scroll */}
        <div className="relative h-[680px] scroll-soft overflow-y-auto overscroll-contain bg-[#f5f3ed] text-[#201e1a] selection:bg-[#eee9fc]">
          {children}
        </div>

        {/* Home Indicator */}
        <div className="absolute bottom-2 left-1/2 z-30 h-1 w-28 -translate-x-1/2 rounded-full bg-[#201e1a]/25" />
      </div>
    </div>
  );
}

export default function PresentationBoard({ onSwitchToApp }: { onSwitchToApp?: () => void }) {
  const [activeDate, setActiveDate] = useState(0);
  const [availability, setAvailability] = useState(["Weekday evening", "Saturday afternoon"]);
  const [dateSent, setDateSent] = useState(false);
  const [saved, setSaved] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioElapsed, setAudioElapsed] = useState(0);
  const [chat, setChat] = useState(INITIAL_CHAT);
  const [openerShown, setOpenerShown] = useState(true);
  const [note, setNote] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!audioPlaying) return;
    const id = window.setInterval(() => setAudioElapsed((current) => current + 0.25), 250);
    return () => window.clearInterval(id);
  }, [audioPlaying]);

  useEffect(() => {
    if (audioElapsed < VOICE_SECONDS) return;
    setAudioPlaying(false);
    setAudioElapsed(0);
  }, [audioElapsed]);

  useEffect(() => {
    const node = chatRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [chat.length]);

  const audioRemaining = Math.ceil(VOICE_SECONDS - audioElapsed);
  const barsPlayed = Math.ceil((audioElapsed / VOICE_SECONDS) * WAVEFORM.length);
  const chosenDate = DATE_IDEAS[activeDate] ?? DATE_IDEAS[0];

  function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    setChat((current) => [...current, { from: "maya", text: trimmed, time }]);
    setOpenerShown(false);
  }

  function toggleAvailability(slot: string) {
    setDateSent(false);
    setAvailability((current) =>
      current.includes(slot) ? current.filter((item) => item !== slot) : [...current, slot]
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f3ed] text-[#201e1a]">
      {/* Editorial Top Presentation Header */}
      <header className="border-b border-[#dcd8ce] bg-[#fffdf8]/90 px-6 py-6 backdrop-blur-md lg:px-12">
        <div className="mx-auto flex max-w-[1920px] flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-[#77736b]">
              <span className="rounded-full bg-[#eee9fc] px-2.5 py-1 text-[#7356bd]">Master Design Presentation</span>
              <span>•</span>
              <span>UI/UX Case Study</span>
              <span>•</span>
              <span className="text-[#f06744]">Figma Make Preview</span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight sm:text-4xl">
              Date Seriously <span className="font-sans text-xl font-normal text-[#77736b]">/ Five Screen Journey</span>
            </h1>
            <p className="mt-1 font-serif text-base italic text-[#625e57]">
              “Meet the person, not the profile picture.” — An intentional, values-first mobile dating experience.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-[#dcd8ce] bg-[#f5f3ed] px-3.5 py-2 text-xs">
              <span className="text-[#77736b]">Person under review:</span>{" "}
              <b className="font-serif text-[#201e1a]">Arjun, 31 (Product Designer)</b>
            </div>
            {onSwitchToApp && (
              <button
                type="button"
                onClick={onSwitchToApp}
                className="flex items-center gap-2 rounded-full bg-[#201e1a] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#38342e] transition"
              >
                <span>Open the live app</span>
                <Icon name="arrow-right" className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <nav aria-label="Screens" className="scroll-soft mx-auto mt-5 flex max-w-[1920px] gap-2 overflow-x-auto pb-1">
          {SCREENS.map((screen) => (
            <button
              key={screen.number}
              type="button"
              onClick={() => goToScreen(screen.number)}
              className="flex shrink-0 items-center gap-2 rounded-full border border-[#dcd8ce] bg-white px-3 py-1.5 text-xs font-semibold text-[#625e57] transition hover:border-[#9d9890] hover:text-[#201e1a]"
            >
              <span className="font-mono font-bold text-[#f06744]">{screen.number}</span>
              {screen.title}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Presentation Board (Horizontal scrollable landscape container) */}
      <main className="scroll-soft mx-auto max-w-[1920px] snap-x snap-proximity overflow-x-auto px-3 py-8 sm:px-6 sm:py-10 lg:px-12">
        <div className="flex items-start gap-8 pb-10 xl:gap-10">

          {/* =========================================================================
              SCREEN 01 — YOUR LENS
             ========================================================================= */}
          <PhoneMockup number="01" title="YOUR LENS" subtitle="Intentional Discovery Feed">
            <div className="flex h-full flex-col justify-between p-4">
              {/* Top Greeting & Header */}
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-2xl font-bold">Good morning, Maya</h2>
                    <p className="text-xs text-[#77736b]">Three thoughtful introductions for you</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <img
                      src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                      alt="Maya"
                      className="size-8 rounded-full border border-[#dcd8ce] object-cover"
                    />
                    <button type="button" aria-label="Settings" className="grid size-8 place-items-center rounded-full border border-[#dcd8ce] bg-white">
                      <Icon name="settings" className="size-3.5 text-[#625e57]" />
                    </button>
                  </div>
                </div>

                {/* Profile Card */}
                <div className="mt-4 overflow-hidden rounded-[26px] border border-[#dcd8ce] bg-[#fffdf8] shadow-sm">
                  {/* Candid Portrait */}
                  <div className="relative h-60 bg-[#d8d1c6]">
                    <img
                      src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=85"
                      alt="Arjun"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />

                    {/* Active pill */}
                    <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5 rounded-full bg-[#fffdf8]/90 px-2.5 py-1 text-[11px] font-bold">
                      <span className="size-1.5 rounded-full bg-[#4d9e78]" />
                      Active today
                    </div>

                    {/* Curated Indicator */}
                    <div className="absolute right-3.5 top-3.5 rounded-full bg-[#eee9fc]/90 px-2.5 py-1 text-[10px] font-bold text-[#7356bd]">
                      1 of 3 today
                    </div>

                    {/* Name & Title Overlay */}
                    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                      <h3 className="font-serif text-3xl font-semibold">Arjun, 31</h3>
                      <p className="text-xs text-white/90">Product designer · 4 mi away</p>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4">
                    <p className="font-serif text-sm leading-snug text-[#201e1a]">
                      “Product designer who sketches between meetings and believes the best Sundays start with slow pour-over coffee.”
                    </p>

                    {/* Compatibility Preview */}
                    <div className="mt-3 rounded-2xl bg-[#f5f3ed] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#201e1a]">Compatibility preview</span>
                        <span className="rounded-full bg-[#dff0e5] px-2 py-0.5 text-[10px] font-bold text-[#347356]">
                          High alignment
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#625e57] shadow-2xs">
                          Curiosity + kindness
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#625e57] shadow-2xs">
                          Slow Sundays
                        </span>
                      </div>
                      <p className="mt-2 text-[10px] text-[#77736b]">
                        ✨ Selected because your top values and Sunday rhythms align.
                      </p>
                    </div>

                    {/* Action Controls */}
                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Pass"
                        className="grid size-10 place-items-center rounded-full border border-[#dcd8ce] bg-white text-[#77736b] hover:border-[#b7462d] hover:text-[#b7462d]"
                      >
                        <Icon name="x" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={saved ? "Remove from saved" : "Save for later"}
                        aria-pressed={saved}
                        onClick={() => setSaved(!saved)}
                        className={`grid size-10 place-items-center rounded-full border transition ${
                          saved
                            ? "border-[#7356bd] bg-[#eee9fc] text-[#7356bd]"
                            : "border-[#dcd8ce] bg-white text-[#77736b] hover:text-[#201e1a]"
                        }`}
                      >
                        <Icon name="bookmark" className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => goToScreen("02")}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#f06744] px-4 text-xs font-bold text-white shadow-md hover:bg-[#de5735]"
                      >
                        <span>Explore his story</span>
                        <Icon name="arrow-right" className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Navigation */}
              <div className="mt-4 flex items-center justify-around rounded-full border border-[#dcd8ce] bg-[#fffdf8] py-2 shadow-xs">
                <button type="button" className="flex flex-col items-center text-[10px] font-bold text-[#f06744]">
                  <Icon name="compass" className="size-4" />
                  <span>Discover</span>
                </button>
                <button type="button" className="flex flex-col items-center text-[10px] font-medium text-[#77736b]">
                  <div className="relative">
                    <Icon name="users" className="size-4" />
                    <span className="absolute -right-1 -top-1 size-2 rounded-full bg-[#f06744]" />
                  </div>
                  <span>Connections</span>
                </button>
                <button type="button" className="flex flex-col items-center text-[10px] font-medium text-[#77736b]">
                  <Icon name="calendar" className="size-4" />
                  <span>Dates</span>
                </button>
                <button type="button" className="flex flex-col items-center text-[10px] font-medium text-[#77736b]">
                  <Icon name="user" className="size-4" />
                  <span>My Profile</span>
                </button>
              </div>
            </div>
          </PhoneMockup>

          {/* =========================================================================
              SCREEN 02 — WHY YOU MIGHT CLICK
             ========================================================================= */}
          <PhoneMockup number="02" title="WHY YOU MIGHT CLICK" subtitle="Explainable Compatibility">
            <div className="p-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#e1ddd4] pb-3">
                <div className="flex items-center gap-2">
                  <button type="button" aria-label="Back to your lens" onClick={() => goToScreen("01")} className="grid size-7 place-items-center rounded-full bg-white border border-[#dcd8ce]">
                    <Icon name="chevron-left" className="size-3.5" />
                  </button>
                  <span className="font-serif text-sm font-bold">Arjun, 31</span>
                </div>
                <span className="rounded-full bg-[#dff0e5] px-2.5 py-1 text-[10px] font-bold text-[#347356]">
                  Genuine potential
                </span>
              </div>

              {/* Title */}
              <div className="mt-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7356bd]">Compatibility breakdown</span>
                <h2 className="font-serif text-3xl font-bold leading-tight">Why you might click</h2>
                <p className="mt-1 text-xs text-[#77736b]">
                  Specific alignment between your declared values and lifestyle rhythms.
                </p>
              </div>

              {/* Section 1: Shared Values */}
              <div className="mt-4 rounded-[22px] border border-[#dcd8ce] bg-[#fffdf8] p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-[#eee9fc] text-[#7356bd]">
                    <Icon name="sparkle" className="size-3" />
                  </span>
                  <h3 className="font-serif text-base font-bold">Shared values</h3>
                </div>
                <p className="mt-1 text-[11px] text-[#77736b]">How you both choose to show up in life.</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-[#7356bd]/30 bg-[#eee9fc] px-3 py-1 text-xs font-semibold text-[#7356bd]">
                    Curiosity
                  </span>
                  <span className="rounded-full border border-[#7356bd]/30 bg-[#eee9fc] px-3 py-1 text-xs font-semibold text-[#7356bd]">
                    Kindness
                  </span>
                  <span className="rounded-full border border-[#7356bd]/30 bg-[#eee9fc] px-3 py-1 text-xs font-semibold text-[#7356bd]">
                    Independence
                  </span>
                </div>
              </div>

              {/* Section 2: Shared Obsessions */}
              <div className="mt-3 rounded-[22px] border border-[#dcd8ce] bg-[#fffdf8] p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-[#fff0e8] text-[#c64e31]">
                    <Icon name="heart" className="size-3" />
                  </span>
                  <h3 className="font-serif text-base font-bold">Shared obsessions</h3>
                </div>
                <p className="mt-1 text-[11px] text-[#77736b]">What fills your free hours and conversations.</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-[#dcd8ce] bg-[#f5f3ed] px-3 py-1 text-xs font-semibold text-[#201e1a]">
                    🎬 Independent films
                  </span>
                  <span className="rounded-full border border-[#dcd8ce] bg-[#f5f3ed] px-3 py-1 text-xs font-semibold text-[#201e1a]">
                    🚴 Cycling
                  </span>
                  <span className="rounded-full border border-[#dcd8ce] bg-[#f5f3ed] px-3 py-1 text-xs font-semibold text-[#201e1a]">
                    ☕ Discovering new cafés
                  </span>
                </div>
              </div>

              {/* Section 3: Everyday Fit */}
              <div className="mt-3 rounded-[22px] border border-[#dcd8ce] bg-[#fffdf8] p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-[#dff0e5] text-[#347356]">
                    <Icon name="check" className="size-3" />
                  </span>
                  <h3 className="font-serif text-base font-bold">Everyday fit</h3>
                </div>
                <p className="mt-2 font-serif text-sm leading-snug text-[#201e1a]">
                  “You both prefer relaxed weekends over packed schedules.”
                </p>
                <p className="mt-1 text-[11px] text-[#77736b]">
                  Neither of you feels pressured to plan every hour. Sunday mornings are meant to be open.
                </p>
              </div>

              {/* Section 4: Worth Talking About */}
              <div className="mt-3 rounded-[22px] border border-[#d9ccff]/60 bg-[#eee9fc]/50 p-4">
                <span className="rounded-full bg-[#7356bd] px-2 py-0.5 text-[9px] font-bold text-white">
                  WORTH TALKING ABOUT
                </span>
                <p className="mt-2 font-serif text-sm italic leading-snug text-[#201e1a]">
                  “You both value independence. How much time together versus apart feels right?”
                </p>
                <p className="mt-1 text-[10px] text-[#625e57]">
                  Differences aren’t defects—they are the most interesting questions to explore.
                </p>
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                onClick={() => goToScreen("03")}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#f06744] py-3 text-xs font-bold text-white shadow-md hover:bg-[#de5735]"
              >
                <span>See his full story</span>
                <Icon name="arrow-right" className="size-3.5" />
              </button>
            </div>
          </PhoneMockup>

          {/* =========================================================================
              SCREEN 03 — THE FULL STORY
             ========================================================================= */}
          <PhoneMockup number="03" title="THE FULL STORY" subtitle="Context & Authentic Lifestyle">
            <div className="p-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#e1ddd4] pb-3">
                <button type="button" aria-label="Back to compatibility" onClick={() => goToScreen("02")} className="grid size-7 place-items-center rounded-full bg-white border border-[#dcd8ce]">
                  <Icon name="chevron-left" className="size-3.5" />
                </button>
                <div className="text-center">
                  <h2 className="font-serif text-sm font-bold">Arjun, 31</h2>
                  <p className="text-[10px] text-[#77736b]">Product designer · 4 mi away</p>
                </div>
                <button
                  type="button"
                  aria-label={saved ? "Remove from saved" : "Save for later"}
                  aria-pressed={saved}
                  onClick={() => setSaved(!saved)}
                  className={`grid size-7 place-items-center rounded-full border transition ${
                    saved ? "border-[#7356bd] bg-[#eee9fc] text-[#7356bd]" : "border-[#dcd8ce] bg-white"
                  }`}
                >
                  <Icon name="bookmark" className="size-3.5" />
                </button>
              </div>

              {/* Main Lifestyle Images */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="col-span-2 h-44 overflow-hidden rounded-2xl bg-[#d8d1c6]">
                  <img
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=85"
                    alt="Arjun smiling"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="h-[84px] overflow-hidden rounded-2xl bg-[#d8d1c6]">
                    <img
                      src="https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=400&q=80"
                      alt="Bike ride"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="h-[84px] overflow-hidden rounded-2xl bg-[#d8d1c6]">
                    <img
                      src="https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=400&q=80"
                      alt="Coffee sketches"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Bio Quote */}
              <div className="mt-3 rounded-2xl border border-[#dcd8ce] bg-[#fffdf8] p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#77736b]">In his own words</span>
                <p className="mt-1 font-serif text-base italic leading-snug text-[#201e1a]">
                  “I make things, collect film recommendations, and take the long way home.”
                </p>
              </div>

              {/* Voice Introduction Player */}
              <div className="mt-3 rounded-2xl bg-[#eee9fc] p-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAudioPlaying(!audioPlaying)}
                    aria-label={audioPlaying ? "Pause voice introduction" : "Play voice introduction"}
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-[#7356bd] text-white shadow"
                  >
                    <Icon name={audioPlaying ? "pause" : "play"} className="size-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <b className="text-xs text-[#201e1a]">A 20-second hello</b>
                      <span className="text-[10px] font-bold tabular-nums text-[#7356bd]">
                        0:{String(audioRemaining).padStart(2, "0")}
                      </span>
                    </div>
                    {/* Simulated Waveform */}
                    <div className="mt-1.5 flex h-4 items-center gap-1">
                      {WAVEFORM.map((h, i) => (
                        <span
                          key={i}
                          className={`w-1 rounded-full transition-colors ${
                            i < barsPlayed ? "bg-[#7356bd]" : "bg-[#7356bd]/35"
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Ranked Values */}
              <div className="mt-3 rounded-2xl border border-[#dcd8ce] bg-[#fffdf8] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#77736b]">Ranked personal values</span>
                  <span className="text-[10px] text-[#77736b]">His declared priorities</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between rounded-xl bg-[#f5f3ed] px-3 py-1.5 text-xs">
                    <span className="font-serif font-bold text-[#201e1a]">1. Curiosity</span>
                    <span className="text-[10px] text-[#625e57]">Always learning something</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#f5f3ed] px-3 py-1.5 text-xs">
                    <span className="font-serif font-bold text-[#201e1a]">2. Kindness</span>
                    <span className="text-[10px] text-[#625e57]">When nobody is watching</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#f5f3ed] px-3 py-1.5 text-xs">
                    <span className="font-serif font-bold text-[#201e1a]">3. Independence</span>
                    <span className="text-[10px] text-[#625e57]">Room to think & create</span>
                  </div>
                </div>
              </div>

              {/* Prompt Card */}
              <div className="mt-3 rounded-2xl border border-[#dcd8ce] bg-[#fffdf8] p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#f06744]">
                  A good Sunday looks like…
                </span>
                <p className="mt-1 font-serif text-sm leading-snug text-[#201e1a]">
                  “Coffee, a ride, and a film I’ll think about for days.”
                </p>
              </div>

              {/* Social Context Previews */}
              <div className="mt-3 rounded-2xl border border-[#dcd8ce] bg-[#fffdf8] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#77736b]">
                    Connected lifestyle context
                  </span>
                  <span className="text-[10px] text-[#347356]">Verified accounts</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-[#e1ddd4] bg-[#f5f3ed] p-2">
                    <b className="block text-[11px] text-[#201e1a]">Letterboxd</b>
                    <span className="text-[10px] text-[#77736b]">Independent film interests</span>
                  </div>
                  <div className="rounded-xl border border-[#e1ddd4] bg-[#f5f3ed] p-2">
                    <b className="block text-[11px] text-[#201e1a]">Strava</b>
                    <span className="text-[10px] text-[#77736b]">Weekend rides (42 km)</span>
                  </div>
                </div>
                <p className="mt-1.5 text-[9px] text-[#77736b]">
                  Shared voluntarily as lifestyle context, not full account access.
                </p>
              </div>

              {/* CTA */}
              <button
                type="button"
                onClick={() => goToScreen("04")}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#f06744] py-3 text-xs font-bold text-white shadow-md hover:bg-[#de5735]"
              >
                <span>Ask Arjun about his Sunday film…</span>
                <Icon name="arrow-right" className="size-3.5" />
              </button>
            </div>
          </PhoneMockup>

          {/* =========================================================================
              SCREEN 04 — START WITH SOMETHING REAL
             ========================================================================= */}
          <PhoneMockup number="04" title="START WITH SOMETHING REAL" subtitle="Intimate Low-Pressure Chat">
            <div className="flex h-full flex-col p-4">
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-[#e1ddd4] pb-3">
                <div className="flex items-center gap-2.5">
                  <button type="button" aria-label="Back to the full story" onClick={() => goToScreen("03")} className="grid size-7 place-items-center rounded-full bg-white border border-[#dcd8ce]">
                    <Icon name="chevron-left" className="size-3.5" />
                  </button>
                  <div className="relative">
                    <img src={`${ARJUN_PHOTO}&w=150&q=85`} alt="Arjun" className="size-8 rounded-full object-cover" />
                    <span className="absolute bottom-0 right-0 size-2 rounded-full border-2 border-white bg-[#4d9e78]" />
                  </div>
                  <div>
                    <b className="block text-xs">Arjun</b>
                    <span className="text-[10px] text-[#347356]">Active now</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToScreen("05")}
                  className="rounded-full border border-[#dcd8ce] bg-white px-2.5 py-1.5 text-[10px] font-bold text-[#201e1a] hover:border-[#9d9890]"
                >
                  Plan a date
                </button>
              </div>

              {/* Conversation History */}
              <div ref={chatRef} className="scroll-soft min-h-0 flex-1 space-y-3 overflow-y-auto py-4">
                <div className="text-center">
                  <span className="rounded-full bg-[#e1ddd4]/60 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#625e57]">
                    Mutual Interest · Today
                  </span>
                </div>
                {chat.map((bubble, index) =>
                  bubble.from === "arjun" ? (
                    <div key={index} className="flex gap-2">
                      <img src={`${ARJUN_PHOTO}&w=150&q=85`} alt="" className="mt-1 size-6 rounded-full object-cover" />
                      <div className="max-w-[230px] rounded-2xl rounded-bl-xs bg-[#eee9fc] p-3 text-xs leading-relaxed text-[#201e1a]">
                        <p>{bubble.text}</p>
                        <span className="mt-1 block text-right text-[9px] text-[#77736b]">{bubble.time}</span>
                      </div>
                    </div>
                  ) : (
                    <div key={index} className="flex justify-end">
                      <div className="max-w-[230px] rounded-2xl rounded-br-xs bg-[#201e1a] p-3 text-xs leading-relaxed text-white">
                        <p className="break-words">{bubble.text}</p>
                        <span className="mt-1 block text-right text-[9px] text-white/60">{bubble.time}</span>
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Bottom Area: Suggested Opener & Input */}
              <div className="shrink-0 space-y-2.5">
                {openerShown && (
                  <div className="relative rounded-2xl border border-[#f8a58f]/60 bg-[#fff5f2] p-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#c64e31]">
                        Suggested Opener
                      </span>
                      <button
                        type="button"
                        aria-label="Dismiss opener"
                        onClick={() => setOpenerShown(false)}
                        className="text-[#77736b] hover:text-[#201e1a]"
                      >
                        <Icon name="x" className="size-3" />
                      </button>
                    </div>
                    <p className="mt-1 font-serif text-xs leading-snug text-[#201e1a]">“{SUGGESTED_OPENER}”</p>
                    <button
                      type="button"
                      onClick={() => sendChat(SUGGESTED_OPENER)}
                      className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#f06744] py-2 text-[11px] font-bold text-white shadow-xs hover:bg-[#de5735]"
                    >
                      <span>Send thoughtful opener</span>
                      <Icon name="send" className="size-3" />
                    </button>
                  </div>
                )}

                {/* Text Input Dock */}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    sendChat(note);
                    setNote("");
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[#dcd8ce] bg-white p-1.5 focus-within:border-[#f06744]"
                >
                  <input
                    type="text"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={240}
                    placeholder="Write a thoughtful note..."
                    aria-label="Write a thoughtful note"
                    className="min-w-0 flex-1 bg-transparent px-3 text-xs outline-none placeholder:text-[#9a958c]"
                  />
                  <button
                    type="submit"
                    aria-label="Send"
                    disabled={!note.trim()}
                    className="grid size-7 place-items-center rounded-full bg-[#f06744] text-white disabled:opacity-40"
                  >
                    <Icon name="arrow-right" className="size-3.5" />
                  </button>
                </form>

                <p className="text-center text-[9px] text-[#77736b]">
                  No expiring timers or pressure streaks. Write when you have the space.
                </p>
              </div>
            </div>
          </PhoneMockup>

          {/* =========================================================================
              SCREEN 05 — FROM MATCH TO MEETING
             ========================================================================= */}
          <PhoneMockup number="05" title="FROM MATCH TO MEETING" subtitle="Intentional Date Planning">
            <div className="p-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#e1ddd4] pb-3">
                <button type="button" aria-label="Back to the conversation" onClick={() => goToScreen("04")} className="grid size-7 place-items-center rounded-full bg-white border border-[#dcd8ce]">
                  <Icon name="chevron-left" className="size-3.5" />
                </button>
                <div className="text-center">
                  <h2 className="font-serif text-sm font-bold">First meeting</h2>
                  <p className="text-[10px] text-[#77736b]">With Arjun</p>
                </div>
                <span className="size-7" />
              </div>

              {/* Title */}
              <div className="mt-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#f06744]">Low-pressure ideas</span>
                <h2 className="font-serif text-2xl font-bold leading-tight">Turn this into a plan</h2>
                <p className="mt-0.5 text-xs text-[#77736b]">Find something you’d both enjoy.</p>
              </div>

              {/* Activity Cards */}
              <div className="mt-3 space-y-2.5">
                {DATE_IDEAS.map((idea, index) => {
                  const active = activeDate === index;
                  return (
                    <button
                      key={idea.title}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setActiveDate(index);
                        setDateSent(false);
                      }}
                      className={`w-full overflow-hidden rounded-2xl border text-left transition ${
                        active ? "border-[#f06744] bg-[#fff5f2] ring-1 ring-[#f06744]" : "border-[#dcd8ce] bg-[#fffdf8]"
                      }`}
                    >
                      <div className="flex gap-3 p-3">
                        <img src={idea.image} alt="" className="size-16 shrink-0 rounded-xl bg-[#d8d1c6] object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <b className="font-serif text-sm">
                              {index + 1}. {idea.title}
                            </b>
                            <span
                              className={`size-4 rounded-full border grid place-items-center ${
                                active ? "border-[#f06744] bg-[#f06744] text-white" : "border-[#dcd8ce]"
                              }`}
                            >
                              {active && <Icon name="check" className="size-2.5" />}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#625e57]">{idea.copy}</p>
                          <span className="mt-1.5 block text-[10px] font-semibold text-[#77736b]">
                            📍 Public venue: {idea.venue}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Availability Preferences */}
              <div className="mt-3 rounded-2xl border border-[#dcd8ce] bg-[#fffdf8] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#77736b]">
                  Availability preferences
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {AVAILABILITY.map((slot) => {
                    const picked = availability.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => toggleAvailability(slot)}
                        className={`rounded-full px-2.5 py-1 text-[10px] transition ${
                          picked
                            ? "border border-[#201e1a] bg-[#201e1a] font-bold text-white"
                            : "border border-[#dcd8ce] bg-white font-semibold text-[#77736b]"
                        }`}
                      >
                        {picked && "✓ "}
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Safety & Mutual Agreement Reassurance */}
              <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-[#dff0e5] p-2.5 text-[10px] text-[#347356]">
                <Icon name="shield" className="size-3.5 shrink-0 mt-0.5" />
                <p>Shared invitation: requires both people’s agreement. Public meeting locations only.</p>
              </div>

              {/* Primary CTA or Confirmation */}
              <div className="mt-3">
                {dateSent ? (
                  <div className="rounded-full bg-[#dff0e5] px-3 py-2.5 text-center text-xs font-bold text-[#347356]">
                    ✓ {chosenDate.title} suggested · Waiting for Arjun
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={availability.length === 0}
                    onClick={() => setDateSent(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#f06744] py-3 text-xs font-bold text-white shadow-md hover:bg-[#de5735] disabled:opacity-40"
                  >
                    <span>Suggest this date</span>
                    <Icon name="arrow-right" className="size-3.5" />
                  </button>
                )}
                <p className="mt-1.5 text-center text-[9px] text-[#77736b]">
                  {availability.length === 0
                    ? "Pick at least one time that works for you."
                    : "Gentle invitation · No pressure or automatic booking."}
                </p>
              </div>
            </div>
          </PhoneMockup>

        </div>
      </main>

      {/* Presentation Footer with Design Tokens and Principles */}
      <footer className="border-t border-[#dcd8ce] bg-[#fffdf8] px-6 py-10 lg:px-12">
        <div className="mx-auto max-w-[1920px]">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {/* Column 1: Core UX Principles */}
            <div>
              <h4 className="font-serif text-lg font-bold">Core UX Principles</h4>
              <ul className="mt-3 space-y-1.5 text-xs text-[#625e57]">
                <li>• <b>Three curated introductions</b>: Quality & calm pace over swiping loops.</li>
                <li>• <b>Ranked core values</b>: Matching by declared priorities.</li>
                <li>• <b>Explainable compatibility</b>: Plain evidence, no pseudoscience scores.</li>
                <li>• <b>Conversation before conversion</b>: Natural topics before asking out.</li>
              </ul>
            </div>

            {/* Column 2: Design Tokens */}
            <div>
              <h4 className="font-serif text-lg font-bold">Design System Tokens</h4>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#f5f3ed] px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#f5f3ed] border border-black/20" /> #F5F3ED Linen
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#fffdf8] px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#fffdf8] border border-black/20" /> #FFFDF8 Card
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#201e1a] text-white px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#201e1a]" /> #201E1A Text
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#f06744] text-white px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#f06744]" /> #F06744 Primary
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#eee9fc] text-[#7356bd] px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#7356bd]" /> #EEE9FC Lavender
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-[#dcd8ce] bg-[#dff0e5] text-[#347356] px-2 py-1 font-mono">
                  <span className="size-2.5 rounded-full bg-[#347356]" /> #DFF0E5 Sage
                </span>
              </div>
            </div>

            {/* Column 3: Typography */}
            <div>
              <h4 className="font-serif text-lg font-bold">Typography Hierarchy</h4>
              <p className="mt-3 font-serif text-sm">
                <b>Headlines:</b> Fraunces-style editorial serif for warmth, humanity, and story.
              </p>
              <p className="mt-1 font-sans text-xs text-[#625e57]">
                <b>Body & Controls:</b> DM Sans-style modern geometric sans for high legibility and touch ergonomics.
              </p>
            </div>

            {/* Column 4: Safety & Consent */}
            <div>
              <h4 className="font-serif text-lg font-bold">Safety & Trust Model</h4>
              <p className="mt-3 text-xs leading-relaxed text-[#625e57]">
                Voluntary context sharing (Letterboxd, Strava), public rendezvous venues only, mutual consent required for date suggestions, and no pressure mechanics or artificial streaks.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
