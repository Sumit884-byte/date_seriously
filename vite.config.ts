import { defineConfig, loadEnv, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "node:path"

import { createApiHandler } from "./server/api"

// Vite config — https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // DATABASE_URL stays on the server: it has no VITE_ prefix, so it is never
  // bundled into the browser code. It can come from the shell or a .env file.
  const databaseUrl =
    process.env.DATABASE_URL ?? loadEnv(mode, process.cwd(), "").DATABASE_URL
  const port = parseInt(process.env.PORT || "8443")

  return {
    plugins: [react(), tailwindcss(), neonApi(databaseUrl)],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: "0.0.0.0",
      port,
      strictPort: true,
    },
    preview: {
      host: "0.0.0.0",
      port,
    },
  }
})

/** Serves the Neon-backed `/api/*` routes from the dev and preview servers. */
function neonApi(databaseUrl: string | undefined): Plugin {
  const handler = createApiHandler(databaseUrl)
  return {
    name: "date-seriously-neon-api",
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
