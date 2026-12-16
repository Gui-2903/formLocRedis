// Servidor local que imita a Vercel (funções em /api + arquivos estáticos).
// Uso: DATABASE_URL=pglite: SESSION_SECRET=dev ADMIN_USER=admin ADMIN_PASS=dev node test/dev-server.js
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    res.status = (c) => ((res.statusCode = c), res);
    res.json = (o) => (res.setHeader("Content-Type", "application/json"), res.end(JSON.stringify(o)));
    res.send = (b) => res.end(b);

    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).replace(/[^\w-]/g, "");
      let raw = "";
      for await (const c of req) raw += c;
      req.query = Object.fromEntries(url.searchParams);
      try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
      try {
        const mod = await import(join(root, "api", `${name}.js`));
        return await mod.default(req, res);
      } catch (e) {
        if (e.code === "ERR_MODULE_NOT_FOUND") return res.status(404).json({ error: "not found" });
        throw e;
      }
    }

    let path = normalize(url.pathname).replace(/^(\.\.[/\\])+/, "");
    if (path.endsWith("/")) path += "index.html";
    try {
      const data = await readFile(join(root, path));
      res.setHeader("Content-Type", types[extname(path)] || "application/octet-stream");
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end("not found");
    }
  });
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, () => console.log(`FormLOC em http://localhost:${port}`));
}
