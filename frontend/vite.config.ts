import os from "node:os";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Store Vite pre-bundle cache outside OneDrive to prevent Windows EIO read locks
  cacheDir: path.join(os.tmpdir(), "logipredict-vite-cache"),
  server: {
    port: 5173,
    host: "0.0.0.0",
    watch: {
      awaitWriteFinish: {
        stabilityThreshold: 150,
        pollInterval: 50,
      },
    },
  },
});
