import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const API = process.env.TUG_API ?? "http://127.0.0.1:8797";

export default defineConfig({
  plugins: [react()],
  define: { "process.env": {} },
  server: {
    proxy: {
      "/api": { target: API, changeOrigin: true },
      "/ws": { target: API.replace("http", "ws"), ws: true },
    },
  },
  // cssTarget lowers nested rules for phones a couple of years old
  build: { target: "es2022", cssTarget: ["chrome107", "safari15.4", "firefox104"], chunkSizeWarningLimit: 2000 },
});
