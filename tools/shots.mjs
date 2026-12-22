/* Pictures of every screen at a Pixel 9's size, to look at after a change.
 *   node tools/shots.mjs out-folder [light|dark]        needs Playwright and Chrome (see ui-test.mjs)
 *   node tools/shots.mjs --readme                       redraws docs/screens.png
 */
import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(process.env.NODE_MODULES_AT || import.meta.url);
const { chromium } = require("playwright");
const readme = process.argv[2] === "--readme";
const out = readme ? mkdtempSync(path.join(tmpdir(), "shots-")) : process.argv[2] || "shots";
const themes = readme ? ["light"] : process.argv[3] ? [process.argv[3]] : ["light", "dark"];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = pathToFileURL(path.join(root, "app/src/main/assets/ui/index.html")).href;
const full = { width: 412, height: 847 }, keyboardUp = { width: 412, height: 547 };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--disable-background-networking"] });
for (const theme of themes) {
  const context = await browser.newContext({ viewport: full, deviceScaleFactor: 2.625, colorScheme: theme, isMobile: true, hasTouch: true });
  const p = await context.newPage();
  p.on("pageerror", e => console.log("ERROR", e.message));
  await p.goto(page); await p.waitForTimeout(350);
  const shot = n => p.screenshot({ path: path.join(out, `${theme}-${n}.png`) });
  const panel = async (id, name, act) => { await p.click(`[data-open="${id}"]`); if (act) await act(); await p.waitForTimeout(150); await shot(name); await p.evaluate(() => App.back()); await p.setViewportSize(full); };
  for (const id of ["links", "tech", "homes"]) {
    await p.evaluate(i => App.show(i), id); await p.waitForTimeout(250); await shot(id);
    await panel("client", id + "-client");
  }
  await panel("text", "text", async () => { if (!readme) await p.setViewportSize(keyboardUp); await p.type("#number", "5105550123"); });
  await panel("email", "email", async () => { await p.setViewportSize(keyboardUp); await p.type("#address", "sam@example.com"); });
  await panel("edit", "edit"); await panel("help", "help");
  await p.evaluate(() => App.shared()); await p.waitForTimeout(800); await shot("shared"); await p.waitForTimeout(6000);
  await p.evaluate(() => App.nfc("off")); await p.waitForTimeout(100); await shot("off");
  await context.close();
}
if (readme) {
  const p = await browser.newPage({ viewport: { width: 2160, height: 886 } });
  const phones = ["links", "tech", "shared", "text", "homes-client"].map(n => `<img src="${pathToFileURL(path.join(out, `light-${n}.png`))}">`).join("");
  await p.goto(page); // from a file, so the pictures may load
  await p.setContent(`<body style="margin:0;padding:32px;display:flex;gap:24px;background:#bdc1bc">${phones}<style>img{width:400px;height:822px;border-radius:20px}</style>`);
  await p.waitForLoadState("networkidle");
  await p.screenshot({ path: path.join(root, "docs/screens.png") });
}
await browser.close();
