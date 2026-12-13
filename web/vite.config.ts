import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: /v1 and /mcp go to the Bun server. Production: the same server serves dist, so paths stay relative.
const api = process.env.FROG_API || "http://localhost:8787";
export default defineConfig({
  plugins: [react()],
  server: { port: 5190, proxy: { "/v1": { target: api, changeOrigin: true }, "/mcp": { target: api, changeOrigin: true } } },
  preview: { port: 5191, proxy: { "/v1": { target: api, changeOrigin: true }, "/mcp": { target: api, changeOrigin: true } } },
  build: { outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 900 },
});
