/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Pictures of every screen at a Pixel 9's size, to look at after a change.
 *   node tools/shots.mjs out-folder [light|dark] [--cards folder]     the app's own cards unless you name a folder
 *   node tools/shots.mjs --readme --cards folder                      redraws docs/screens.png from filled-in cards
 *   node tools/shots.mjs --setup                                      redraws docs/make-it-yours.png from blank ones
 * Needs Playwright and Chrome (see ui-test.mjs).
 */
import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { CARDS, ROOT, servePage } from "./page.mjs";

const require = createRequire(process.env.NODE_MODULES_AT || import.meta.url);
const { chromium } = require("playwright");
const words = process.argv.slice(2), at = words.indexOf("--cards");
const site = await servePage(at < 0 ? CARDS : path.resolve(words.splice(at, 2)[1]));
const readme = words[0] === "--readme", setup = words[0] === "--setup";
const out = readme || setup ? mkdtempSync(path.join(tmpdir(), "shots-")) : words[0] || "shots";
const themes = readme || setup ? ["light"] : words[1] ? [words[1]] : ["light", "dark"];
const full = { width: 412, height: 847 }, keyboardUp = { width: 412, height: 547 };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--disable-background-networking"] });
let last;
/* Phones side by side, for the README. */
async function strip(names, file) {
  const page = path.join(out, "strip.html"), wide = names.length * 424 + 40;
  writeFileSync(page, `<body style="margin:0;padding:32px;display:flex;gap:24px;background:#bdc1bc">${names.map(n => `<img src="${pathToFileURL(path.join(out, `light-${n}.png`))}">`).join("")}<style>img{width:400px;height:822px;border-radius:20px}</style>`);
  const p = await browser.newPage({ viewport: { width: wide, height: 886 } });
  await p.goto(pathToFileURL(page).href); await p.waitForLoadState("networkidle");
  await p.screenshot({ path: path.join(ROOT, "docs", file) });
}
for (const theme of themes) {
  const context = await browser.newContext({ viewport: full, deviceScaleFactor: 2.625, colorScheme: theme, isMobile: true, hasTouch: true });
  const p = await context.newPage();
  p.on("pageerror", e => console.log("ERROR", e.message));
  await p.goto(site.url); await p.waitForTimeout(350);
  const shot = n => p.screenshot({ path: path.join(out, `${theme}-${n}.png`) });
  const panel = async (id, name, act) => { await p.click(`[data-open="${id}"]`); if (act) await act(); await p.waitForTimeout(150); await shot(name); await p.evaluate(() => App.back()); await p.setViewportSize(full); };
  const ready = await p.isVisible("#actions"), ids = await p.evaluate(() => [...document.querySelectorAll(".card")].map(c => c.dataset.id));
  // What each code should say, for scan-test.py
  writeFileSync(path.join(out, "links.json"), JSON.stringify(await p.evaluate(on => on ? Object.fromEntries([...document.querySelectorAll(".card")].map(c => [c.dataset.id, window.CARDS.find(x => x.id === c.dataset.id).url])) : {}, ready)));
  for (const id of ids) {
    await p.evaluate(i => App.show(i), id); await p.waitForTimeout(250); await shot(id);
    if (ready) await panel("client", id + "-client");
  }
  last = ids.at(-1);
  if (setup) { // somebody's first minute with it
    await p.tap("#start"); await p.fill("#e-url", "sam-rivera.example"); await p.fill("#e-name", "Sam Rivera"); await p.fill("#e-second", "Master electrician");
    await p.fill("#e-line", "Panels, chargers and lights.\nCall for a free quote."); await p.evaluate(() => { document.activeElement.blur(); document.getElementById("edit").scrollTop = 0; });
    await p.waitForTimeout(150); await shot("filled-in"); await p.tap("#edit .btn-primary"); await p.waitForTimeout(250); await shot("done");
    await panel("text", "sent", async () => { await p.type("#number", "5105550123"); });
    await strip([ids[0], "filled-in", "done", "sent"], "make-it-yours.png"); await context.close(); break;
  }
  await panel("edit", "edit"); await panel("help", "help");
  if (ready) {
    await panel("text", "text", async () => { if (!readme) await p.setViewportSize(keyboardUp); await p.type("#number", "5105550123"); });
    await panel("email", "email", async () => { await p.setViewportSize(keyboardUp); await p.type("#address", "sam@example.com"); });
    await p.evaluate(() => App.shared()); await p.waitForTimeout(800); await shot("shared"); await p.waitForTimeout(6000);
    await p.evaluate(() => App.nfc("off")); await p.waitForTimeout(100); await shot("off");
  }
  if (readme) await strip([ids[0], ids[1] || ids[0], "shared", "text", last + "-client"], "screens.png");
  await context.close();
}
await browser.close();
site.close();
