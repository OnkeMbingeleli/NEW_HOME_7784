import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import server from "../../dist/server/server.js";

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const clientRoot = resolve("dist/client");
const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"],
]);

async function handle(request, response) {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }

  const assetPath = resolve(clientRoot, `.${pathname}`);
  if (assetPath.startsWith(`${clientRoot}${sep}`)) {
    try {
      if (statSync(assetPath).isFile()) {
        response.writeHead(200, {
          "content-type": contentTypes.get(extname(assetPath)) ?? "application/octet-stream",
          "cache-control": "public, max-age=31536000, immutable",
        });
        await pipeline(createReadStream(assetPath), response);
        return;
      }
    } catch (error) {
      if (error?.code !== "ENOENT" && error?.code !== "ENOTDIR") throw error;
    }
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) headers.set(name, value.join(", "));
    else if (value !== undefined) headers.set(name, value);
  }
  const method = request.method ?? "GET";
  const init = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    Object.assign(init, { body: Readable.toWeb(request), duplex: "half" });
  }
  const result = await server.fetch(new Request(url, init));
  const responseHeaders = Object.fromEntries(result.headers);
  if (typeof result.headers.getSetCookie === "function") {
    responseHeaders["set-cookie"] = result.headers.getSetCookie();
  }
  response.writeHead(result.status, responseHeaders);
  if (result.body && method !== "HEAD") await pipeline(Readable.fromWeb(result.body), response);
  else response.end();
}

const listener = createServer((request, response) => {
  void handle(request, response).catch((error) => {
    console.error("CODETA request failed:", error);
    if (!response.headersSent)
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    response.end("Internal server error");
  });
});

listener.listen(port, "0.0.0.0", () => {
  console.log(`CODETA listening on http://localhost:${port}`);
});
