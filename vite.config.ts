import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({mode}) => {
  const browser = mode === "standalone";
  const library = mode === "library";
  return {
    plugins: [react()],
    resolve: { alias: { "@": "/src" } },
    define: browser ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
    build: library || browser ? {
      copyPublicDir: false,
      outDir: browser ? "dist/browser" : "dist/lib",
      license: {fileName:"THIRD_PARTY_NOTICES.md"},
      lib: {
        entry: browser ? "src/browser.tsx" : "src/library.ts",
        name: "AksaraDoc",
        formats: browser ? ["iife"] : ["es","cjs"],
        fileName: (format) => format === "iife" ? "aksaradoc.global.js" :
          format === "es" ? "aksaradoc.js" : "aksaradoc.cjs",
        cssFileName: "aksaradoc",
      },
      rolldownOptions: library ? {
        external: /^(@tiptap|react|react-dom|lucide-react|use-sync-external-store)(\/.*)?$/,
        output: { banner: '"use client";' },
      } : {},
    } : {
      outDir: "dist",
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "react", test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: "editor-engine", test: /[\\/]node_modules[\\/](@tiptap|prosemirror-[^\\/]+)[\\/]/ },
            ],
          },
        },
      },
    },
  };
});


