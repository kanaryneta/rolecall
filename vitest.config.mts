import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Run as if the server were on Vercel (UTC), so time zone bugs show up here.
    env: { TZ: "UTC" },
  },
});
