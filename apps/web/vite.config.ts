import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The API is always same-origin (/api), so the session cookie is first-party.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { "/api": "http://localhost:4000" } },
  preview: { port: 5173, strictPort: true, proxy: { "/api": "http://localhost:4000" } },
});
