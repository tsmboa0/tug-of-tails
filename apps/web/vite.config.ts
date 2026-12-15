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
  build: { target: "es2022", chunkSizeWarningLimit: 2000 },
});
