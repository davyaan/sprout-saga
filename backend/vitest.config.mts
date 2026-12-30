import fs from "node:fs";
import { defineConfig } from "vitest/config";

function convexWasmPlugin() {
  return {
    name: "convex-wasm-module",
    enforce: "pre" as const,
    load(id: string) {
      if (!id.endsWith(".wasm")) return null;
      const bytes = fs.readFileSync(id);
      const base64 = bytes.toString("base64");
      return `
        const bin = Uint8Array.from(atob(${JSON.stringify(base64)}), (c) => c.charCodeAt(0));
        export default new WebAssembly.Module(bin);
      `;
    },
  };
}

export default defineConfig({
  plugins: [convexWasmPlugin()],
  test: {
    environment: "edge-runtime",
    env: {
      CONVEX_CLOUD_URL: "https://test.convex.cloud",
    },
    server: {
      deps: {
        inline: [
          "convex-test",
          "@convex-dev/auth",
          "@convex-dev/rate-limiter",
          "password-hash-wasm",
        ],
      },
    },
  },
});
