import { Component, type ErrorInfo, type ReactNode } from "react"
import { api } from "./api"

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f3ed] px-6 text-[#201e1a]">
        <div className="w-full max-w-md text-center">
          <h1 className="font-serif text-4xl tracking-[-0.03em]">
            Something went wrong.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#77736b]">
            Reloading usually fixes it. If it keeps happening, reset the data
            saved on this device and start fresh.
          </p>
          <div className="mt-7 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-12 rounded-full bg-[#f06744] text-sm font-bold text-white transition hover:bg-[#e2582f]"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={() => {
                api
                  .post("auth/logout")
                  .catch(() => undefined)
                  .finally(() => window.location.reload())
              }}
              className="h-12 rounded-full border border-[#d4d0c6] bg-white text-sm font-bold transition hover:border-[#9d9890]"
            >
              Sign out and reload
            </button>
          </div>
        </div>
      </main>
    )
  }
}
