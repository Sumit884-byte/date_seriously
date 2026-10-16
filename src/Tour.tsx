import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

export type TourStep = {
  // CSS selector of the element to spotlight. Omit for a centered step.
  target?: string
  title: string
  body: string
}
type Box = {
  top: number
  left: number
  width: number
  height: number
}
type Point = {
  top: number
  left: number
}

const MARGIN = 12
const GAP = 14
const HALO = 6
// Height of the app's fixed header plus breathing room.
const HEADER = 86

// The same control can exist twice (header and mobile nav); use the one on screen.
function findTarget(selector: string | undefined) {
  if (!selector) return null
  return (
    Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
      (element) => element.getClientRects().length > 0,
    ) ?? null
  )
}

function isPinned(element: HTMLElement) {
  for (let node: HTMLElement | null = element; node; node = node.parentElement)
    if (getComputedStyle(node).position === "fixed") return true
  return false
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

export default function Tour({
  steps,
  onClose,
}: {
  steps: TourStep[]
  onClose: () => void
}) {
  const titleId = useId()
  // Resolved after mount, once the page behind the tour is in the DOM.
  const [active, setActive] = useState<TourStep[] | null>(null)
  const [index, setIndex] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [point, setPoint] = useState<Point | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const step = active?.[index]
  const last = active ? index === active.length - 1 : false

  useEffect(() => {
    setActive(steps.filter((item) => !item.target || findTarget(item.target)))
  }, [steps])

  const place = useCallback(() => {
    const node = card.current
    if (!node || !step) return
    const viewWidth = window.innerWidth
    const viewHeight = window.innerHeight
    const width = node.offsetWidth
    const height = node.offsetHeight
    const target = findTarget(step.target)
    if (!target) {
      setBox(null)
      setPoint({
        top: Math.max(MARGIN, (viewHeight - height) / 2),
        left: (viewWidth - width) / 2,
      })
      return
    }
    const rect = target.getBoundingClientRect()
    const next = {
      top: rect.top - HALO,
      left: rect.left - HALO,
      width: rect.width + HALO * 2,
      height: rect.height + HALO * 2,
    }
    setBox(next)
    const centered = clamp(
      rect.left + rect.width / 2 - width / 2,
      MARGIN,
      viewWidth - width - MARGIN,
    )
    const below = next.top + next.height + GAP
    const above = next.top - GAP - height
    if (below + height <= viewHeight - MARGIN) {
      setPoint({ top: below, left: centered })
      return
    }
    if (above >= MARGIN) {
      setPoint({ top: above, left: centered })
      return
    }
    // Tall target: sit beside it, or over its bottom edge when there is no room.
    const beside = clamp(
      rect.top + rect.height / 2 - height / 2,
      HEADER,
      viewHeight - height - MARGIN,
    )
    const right = next.left + next.width + GAP
    const left = next.left - GAP - width
    if (right + width <= viewWidth - MARGIN) setPoint({ top: beside, left: right })
    else if (left >= MARGIN) setPoint({ top: beside, left })
    else setPoint({ top: viewHeight - height - MARGIN, left: centered })
  }, [step])

  useLayoutEffect(() => {
    if (!step) return
    const target = findTarget(step.target)
    const node = card.current
    if (target && node && !isPinned(target)) {
      const rect = target.getBoundingClientRect()
      const room = window.innerHeight - HEADER - MARGIN
      const stack = rect.height + GAP + node.offsetHeight
      // Leave space under the target for the card when both fit on screen;
      // otherwise show as much of the target as possible from its top.
      const top = stack <= room ? HEADER + (room - stack) / 2 : HEADER
      // Jump rather than animate: the spotlight itself glides to the new spot.
      window.scrollBy({ top: rect.top - top, behavior: "instant" })
    }
    place()
    primary.current?.focus({ preventScroll: true })
    // Re-measure once page entrance animations have settled.
    const timers = [200, 450].map((delay) =>
      window.setTimeout(place, delay),
    )
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [step, place])

  useEffect(() => {
    if (!active) return
    const count = active.length
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      if (event.key === "Tab") {
        // Keep keyboard focus on the tour while the page behind is covered.
        const buttons = card.current?.querySelectorAll("button")
        const first = buttons?.[0]
        const final = buttons?.[buttons.length - 1]
        if (!first || !final) return
        const focused = document.activeElement
        if (event.shiftKey && focused === first) {
          event.preventDefault()
          final.focus()
        } else if (!event.shiftKey && focused === final) {
          event.preventDefault()
          first.focus()
        } else if (!card.current?.contains(focused)) {
          event.preventDefault()
          first.focus()
        }
      }
      if (event.key === "ArrowRight")
        setIndex((current) => Math.min(current + 1, count - 1))
      if (event.key === "ArrowLeft")
        setIndex((current) => Math.max(current - 1, 0))
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [active, onClose])

  if (!active || !step) return null

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      {box ? (
        <div
          className="pointer-events-none fixed rounded-[18px] shadow-[0_0_0_9999px_rgba(32,30,26,0.64)] ring-2 ring-[#f8a58f] transition-all duration-300"
          style={box}
        />
      ) : (
        <div className="absolute inset-0 animate-fade bg-[#201e1a]/65" />
      )}
      <div
        ref={card}
        className="fixed w-[min(360px,calc(100vw-24px))] rounded-[22px] bg-[#fffdf8] p-5 shadow-2xl transition-[top,left] duration-300"
        style={point ?? { top: 0, left: 0, visibility: "hidden" }}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#f06744]">
            {index + 1} of {active.length}
          </span>
          {!last && (
            <button
              type="button"
              onClick={onClose}
              className="-my-2 py-2 text-xs font-bold text-[#8d887f] underline-offset-4 hover:text-[#201e1a] hover:underline"
            >
              Skip tour
            </button>
          )}
        </div>
        <h2 id={titleId} className="mt-2 font-serif text-2xl leading-tight">
          {step.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#625e57]">
          {step.body}
        </p>
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="hidden gap-1.5 min-[360px]:flex" aria-hidden="true">
            {active.map((item, position) => (
              <span
                key={item.title}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  position === index ? "w-5 bg-[#f06744]" : "w-1.5 bg-[#dedad1]"
                }`}
              />
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                className="h-10 rounded-full border border-[#d4d0c6] bg-white px-4 text-sm font-bold transition hover:border-[#9d9890]"
              >
                Back
              </button>
            )}
            <button
              ref={primary}
              type="button"
              onClick={() => (last ? onClose() : setIndex(index + 1))}
              className="h-10 whitespace-nowrap rounded-full bg-[#f06744] px-5 text-sm font-bold text-white transition hover:bg-[#e2582f]"
            >
              {last ? "Get started" : index === 0 ? "Show me" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
