/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Serves the app's page to a browser on this computer, with any folder of cards in place of the app's own. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const UI = path.join(ROOT, "app/src/main/assets/ui");
export const CARDS = path.join(UI, "cards");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

export async function servePage(cards = CARDS) {
  const server = createServer((ask, answer) => {
    const name = decodeURIComponent(new URL(ask.url, "http://localhost").pathname);
    if (name === "/favicon.ico") return answer.writeHead(204).end();
    const file = name.startsWith("/cards/") ? path.join(cards, name.slice("/cards/".length)) : path.join(name.startsWith("/web/") ? ROOT : UI, name);
    readFile(file).then(
      body => answer.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" }).end(body),
      () => answer.writeHead(404).end());
  });
  await new Promise(ready => server.listen(0, "127.0.0.1", ready));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, url: origin + "/index.html", close: () => server.close() };
}
