// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      {
        // The preview must work under any surface host, so the browser-side Supabase
        // URL is the page's own origin (the vite proxy forwards /rest, /auth, /storage
        // to the local backend). SSR keeps the env-supplied URL as fallback.
        name: "supabase-same-origin-url",
        enforce: "post",
        transform(code, id) {
          if (!id.includes("integrations/supabase/client.ts")) return null;
          const out = code.replace(
            /import\.meta\.env\[["']VITE_SUPABASE_URL["']\]/g,
            `((typeof window!=="undefined"&&typeof location!=="undefined"&&location.origin&&/^https?:/.test(location.origin))?location.origin:import.meta.env["VITE_SUPABASE_URL"])`,
          );
          return out === code ? null : `/* supabase-same-origin-url */\n${out}`;
        },
      },
    ],
    server: {
      // Allow sandbox preview hosts ({port}-{sandbox}.e2b.app) to reach the dev server.
      allowedHosts: [".e2b.app"],
      // Browser-side Supabase calls go to the preview origin; forward them to the
      // local Supabase-compatible stack started by `node scripts/local-supabase.mjs`.
      proxy: {
        "/rest": "http://127.0.0.1:54321",
        "/auth": "http://127.0.0.1:54321",
        "/storage": "http://127.0.0.1:54321",
      },
    },
  },
});
