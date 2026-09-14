import { defineConfig } from "vite";

// Capacitor, dist/ klasörünü webDir olarak okur.
// base: "./" olmadan native WebView'de mutlak yollar kırılır.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    target: "es2020",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  server: {
    port: 5173,
    host: true, // telefondan yerel ağ üzerinden test edebilmek için
  },
});
