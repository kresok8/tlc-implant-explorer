import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";

/** Dev-only helper: POST a data-URL PNG to /__capture?name=x to write public/x.png (used to bake the social preview). */
const capture = (): Plugin => ({
  name: "og-capture",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__capture", (req, res) => {
      const name = new URL(req.url ?? "/", "http://x").searchParams.get("name") ?? "capture";
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        const b64 = body.replace(/^data:image\/png;base64,/, "");
        mkdirSync("public", { recursive: true });
        writeFileSync(`public/${name.replace(/[^a-z0-9_-]/gi, "")}.png`, Buffer.from(b64, "base64"));
        res.statusCode = 200; res.end("ok");
      });
    });
  },
});

export default defineConfig({
  // GitHub Pages serves the site under /tlc-implant-explorer/; override with VITE_BASE for other hosts (e.g. "/" on Netlify)
  base: process.env.VITE_BASE ?? "/tlc-implant-explorer/",
  plugins: [react(), capture()],
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 1200,
    rollupOptions: { output: { manualChunks: (id: string) => (id.includes("node_modules/three/") ? "three" : undefined) } },
  },
});
