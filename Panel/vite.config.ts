import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? { protocol: "ws", host, port: 1421 }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    target: "es2021",
    minify: "esbuild",
    sourcemap: false,
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/lucide-react")) {
            return "vendor";
          }
          if (id.includes("/src/data/stickers")) {
            return "catalog-stickers";
          }
          if (id.includes("/src/data/collectibles")) {
            return "catalog-collectibles";
          }
          if (id.includes("/src/data/skins") || id.includes("/src/data/knifeSkins")) {
            return "catalog-skins";
          }
        },
      },
    },
  },
});
