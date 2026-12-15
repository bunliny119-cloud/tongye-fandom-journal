import { resolve } from "node:path";
import { defineConfig } from "vite";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

export default defineConfig({
  base: isGitHubPages ? "/tongye-fandom-journal/" : "/",
  server: {
    host: "localhost",
    port: 5173
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "index.html"),
        auth: resolve(import.meta.dirname, "auth.html"),
        profile: resolve(import.meta.dirname, "profile.html"),
        archive: resolve(import.meta.dirname, "archive.html"),
        entry: resolve(import.meta.dirname, "entry.html"),
        editor: resolve(import.meta.dirname, "editor.html"),
        bookmarks: resolve(import.meta.dirname, "bookmarks.html")
      }
    }
  }
});
