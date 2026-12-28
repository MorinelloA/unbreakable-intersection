// Serves a folder on this computer only: node tools/serve.mjs FOLDER [PORT]
// It reads the folder once at the start, so a request can only ever get a file from that list.
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".wasm", "application/wasm"],
  [".woff2", "font/woff2"],
  [".txt", "text/plain; charset=utf-8"],
]);

const root = process.argv[2] ?? ".";
const port = Number(process.argv[3] ?? 4173);

/** @type {Map<string, { type: string, body: Buffer }>} */
const files = new Map();
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const address = `/${file.slice(join(root, ".").length + 1).replaceAll("\\", "/")}`;
  const type = TYPES.get(extname(file)) ?? "application/octet-stream";
  files.set(address, { type, body: readFileSync(file) });
}

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const found = files.get(pathname.endsWith("/") ? `${pathname}index.html` : pathname);
  if (found) {
    response.writeHead(200, { "content-type": found.type, "cache-control": "no-store" });
    response.end(found.body);
  } else {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${files.size} files from ${root} at http://127.0.0.1:${port}/`);
});
