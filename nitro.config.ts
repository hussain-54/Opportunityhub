import { defineConfig } from "nitro";

/**
 * Always emit the Vercel Build Output API (`.vercel/output`), matching
 * production. Without an explicit preset, local builds fall back to
 * `node-server` and never produce `__server.func`.
 */
export default defineConfig({
  preset: "vercel",
  vercel: {
    functions: {
      runtime: "nodejs22.x",
    },
  },
});
