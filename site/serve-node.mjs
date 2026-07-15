// Standalone production server for the built TanStack Start site.
// Replaces serve.ts (which uses Bun.serve) for environments where bun's
// tempdir is unavailable. Serves static client assets and proxies SSR
// requests to the built handler.
// Run: node serve-node.mjs

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const HOST = "0.0.0.0";
const CLIENT_DIR = path.join(__dirname, "dist", "client");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

async function serveStatic(urlPath) {
  // Only serve requests for explicit file paths (containing a dot extension)
  const filePath = path.join(CLIENT_DIR, urlPath);
  // Prevent directory traversal
  if (!filePath.startsWith(CLIENT_DIR)) return null;
  try {
    const stat = await fs.promises.stat(filePath);
    if (stat.isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";
      const content = await fs.promises.readFile(filePath);
      return { content, contentType };
    }
  } catch {
    // File doesn't exist
  }
  return null;
}

// Dynamically import the SSR handler
const handlerModule = await import(path.join(__dirname, "dist", "server", "server.js"));
const handler = handlerModule.default || handlerModule;
// The handler is expected to be a fetch-compatible function

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    let { pathname } = url;
    
    // Normalize path
    if (pathname === "/") pathname = "/index.html";

    // Try serving static file first
    const staticResult = await serveStatic(pathname);
    if (staticResult) {
      res.writeHead(200, { "Content-Type": staticResult.contentType });
      res.end(staticResult.content);
      return;
    }

    // For non-static paths (and root), use the SSR handler
    // Convert Node req/res to a Request object for the fetch handler
    const protocol = "http";
    const requestUrl = `${protocol}://${req.headers.host || "localhost"}${req.url}`;
    
    // Collect body
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    
    const request = new Request(requestUrl, {
      method: req.method,
      headers: req.headers,
      body: body.length > 0 ? body : undefined,
    });

    const response = await handler.fetch(request);
    
    // Write the response back
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    if (response.body) {
      // ReadableStream to buffer
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
    res.end();
  } catch (err) {
    console.error("Request error:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain" });
    }
    res.end("Internal Server Error");
  }
});

server.listen(PORT, HOST, () => {
  console.log(`team-site serving on http://${HOST}:${PORT}`);
});