import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const API = process.env.TUG_API ?? "http://127.0.0.1:8797";

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";

export default defineConfig({
  plugins: [
    react(),
    {
      // link previews need absolute addresses; Vercel tells us the site's at build time
      name: "site-url",
      transformIndexHtml: (html) => html.replaceAll("__SITE__", SITE),
    },
  ],
  define: { "process.env": {} },
  server: {
    proxy: {
      "/api": { target: API, changeOrigin: true },
      "/s/": { target: API },
      "/ws": { target: API.replace("http", "ws"), ws: true },
    },
  },
  // cssTarget lowers nested rules for phones a couple of years old
  build: { target: "es2022", cssTarget: ["chrome107", "safari15.4", "firefox104"], chunkSizeWarningLimit: 2000 },
});
