import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The API is always same-origin (/api), so the session cookie is first-party.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: "../..", // read the root .env (only VITE_ variables reach the browser)
  server: { host: "0.0.0.0", port: 3000, allowedHosts: true, proxy: { "/api": "http://localhost:4000" } },
  preview: { host: "0.0.0.0", port: 3000, allowedHosts: true, proxy: { "/api": "http://localhost:4000" } },
  build: {
    chunkSizeWarningLimit: 300,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
