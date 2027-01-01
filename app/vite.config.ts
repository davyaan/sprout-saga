import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icons/icon-192.png", "icons/icon-512.png"],
      manifest: {
        name: "minipo.ch",
        short_name: "minipo.ch",
        description:
          "Track your child's growth as an RPG-style character sheet and skill tree.",
        theme_color: "#6FCF97",
        background_color: "#F4FBF6",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@convex": path.resolve(__dirname, "../backend/convex"),
    },
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: [".ts.net"],
    fs: {
      allow: [".."],
    },
  },
});
