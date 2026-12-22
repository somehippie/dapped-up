/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Drives the page in Chrome with a stand-in for the phone that records what it's asked to do.
 * Checks behavior, layout and accessibility on several phone sizes, in both themes and at large text.
 *
 *   node tools/ui-test.mjs                                    the app, with made-up cards from tools/test-cards
 *   node tools/ui-test.mjs app/src/main/assets/ui/cards       do your own words and links fit every screen?
 *
 * Needs Playwright and Chrome. Set CHROME to the browser's path if it isn't found.
 */
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { ROOT, UI, servePage } from "./page.mjs";

const require = createRequire(process.env.NODE_MODULES_AT || import.meta.url);
const { chromium } = require("playwright");
const chrome = process.env.CHROME || "/usr/bin/google-chrome";
const own = process.argv[2] && await servePage(path.resolve(process.argv[2]));
const filled = await servePage(path.join(ROOT, "tools/test-cards/filled")), blank = await servePage(path.join(ROOT, "tools/test-cards/blank"));

let passed = 0; const failed = [];
const check = (name, ok, detail = "") => { if (ok) passed++; else { failed.push(name + (detail ? ": " + detail : "")); console.log("  FAIL", name, detail); } };

/* The same surface as MainActivity.Bridge. */
const fakePhone = (state) => {
  const log = (window.__log = []);
  const call = (name, ret) => (...a) => { log.push([name, ...a]); return ret; };
  window.Phone = { load: () => JSON.stringify(state), sync: call("sync"), save: call("save"), activate: call("activate"),
    text: call("text", state.canText !== false), email: call("email", true), open: call("open"), share: call("share"), nfcSettings: call("nfcSettings"),
    overlay: call("overlay"), bright: call("bright"), keyboard: call("keyboard"), buzz: call("buzz"), addTile: call("addTile") };
};
const base = { edits: {}, active: null, nfc: "on", theme: "light", tile: true, model: "Pixel 9", version: "1.8" };

const browser = await chromium.launch({ executablePath: chrome, args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-first-run"] });
async function open(state = {}, { w = 412, h = 847, dpr = 2.625, text = 1, site = filled } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, reducedMotion: state.reduce ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") p.errors.push(m.text()); });
  p.on("request", r => { if (!r.url().startsWith(site.origin) && !r.url().startsWith("data:")) p.errors.push("network: " + r.url()); });
  await p.addInitScript(fakePhone, { ...base, ...state });
  await p.goto(site.url);
  if (text !== 1) { // what Android's font size setting does to a web view: scales text, not boxes
    await p.evaluate(k => {
      const done = new WeakSet();
      const grow = () => document.querySelectorAll("body *").forEach(e => {
        if (done.has(e) || e.closest("svg")) return; done.add(e);
        e.dataset.base = parseFloat(getComputedStyle(e).fontSize);
      });
      grow(); document.querySelectorAll("body *").forEach(e => { if (e.dataset.base) e.style.fontSize = e.dataset.base * k + "px"; });
      window.dispatchEvent(new Event("resize"));
    }, text);
  }
  await p.waitForTimeout(250);
  p.log = (name) => p.evaluate(n => window.__log.filter(l => !n || l[0] === n), name);
  p.last = async (name) => (await p.log(name)).at(-1);
  p.swipe = async (dx) => { // a real finger, not a scripted scroll
    const cdp = await ctx.newCDPSession(p);
    const x = i => w / 2 - dx / 2 + dx * i / 12, touch = (type, i) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x(i), y: h * .55 }] });
    await touch("touchStart", 0);
    for (let i = 1; i <= 12; i++) { await touch("touchMove", i); await p.waitForTimeout(12); }
    await touch("touchEnd");
    await p.waitForTimeout(600);
  };
  p.centred = (id) => p.evaluate(i => { const b = document.querySelector(`.card[data-id="${i}"]`).getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - document.documentElement.clientWidth / 2) < 1.5; }, id);
  p.done = async () => { check("no page errors", p.errors.length === 0, p.errors.join(" | ")); await ctx.close(); };
  return p;
}

async function behavior() {
console.log("Starting and switching");
{
  const p = await open();
  check("starts on the first card", (await p.last("activate"))[1] === "links");
  const sync = JSON.parse((await p.last("sync"))[1]);
  check("tells the phone all three links", sync.map(c => c.url).join() === "https://example.com/samrivera,https://rivera-cabinets.example.com/start/,https://homes.example.com/sam-rivera-real-estate/");
  check("a tap tells the page it was a tap, only where the page plays the dap", sync.map(c => c.tap).join() === "https://example.com/samrivera,https://rivera-cabinets.example.com/start/#dap,https://homes.example.com/sam-rivera-real-estate/", sync.map(c => c.tap).join());
  check("and a picture for each shortcut", sync.every(c => c.picture === "img/plain.svg"), JSON.stringify(sync));
  await p.tap(".tab:nth-child(3)"); await p.waitForTimeout(700);
  check("a tab switches the live card", (await p.last("activate"))[1] === "homes");
  check("without lighting up the card it passes", !(await p.log("activate")).some(l => l[1] === "shop"));
  // One look: switching cards never changes the colors, or the typeface of anything you press.
  const look = () => p.evaluate(() => [".lamp", ".btn-primary", ".btn-secondary", '.tab[aria-pressed="true"]', ".shared"].map(q => { const s = getComputedStyle(document.querySelector(q)); return [s.backgroundColor, s.color, s.fontFamily, s.fontStretch].join(); }).join(" | "));
  const looks = []; for (const id of ["links", "shop", "homes"]) { await p.evaluate(i => App.show(i), id); looks.push(await look()); }
  check("the look is the same on every card", new Set(looks).size === 1, looks.join("\n"));
  check("every cover and mark loads", await p.evaluate(async () => (await Promise.all([...document.images].filter(i => i.src).map(i => i.decode().then(() => i.naturalWidth > 0, () => false)))).every(Boolean)));
  await p.swipe(260);
  check("a swipe moves one card back", (await p.last("activate"))[1] === "shop" && await p.centred("shop"), JSON.stringify(await p.last("activate")));
  await p.swipe(260); check("and another", (await p.last("activate"))[1] === "links" && await p.centred("links"));
  await p.swipe(-260); await p.swipe(-260); check("and forward again", (await p.last("activate"))[1] === "homes" && await p.centred("homes"));
  check("one tab is pressed", (await p.locator('.tab[aria-pressed="true"]').allTextContents()).join() === "Real estate");
  // The keyboard, a fold and split screen all resize the page. None of them may change the live card.
  let before = (await p.log("activate")).length;
  for (const [width, height] of [[412, 547], [412, 847], [840, 900], [360, 640], [412, 847]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(120); check(`stays put at ${width}x${height}`, await p.centred("homes")); }
  check("resizing never switches the card", (await p.log("activate")).length === before);
  await p.evaluate(() => { document.getElementById("track").scrollLeft = 0; }); await p.waitForTimeout(150);
  check("nor does a scroll no finger made", (await p.log("activate")).length === before);
  await p.evaluate(() => App.show("shop")); await p.waitForTimeout(700);
  check("a shortcut opens its card", (await p.last("activate"))[1] === "shop");
  await p.done();
  const q = await open({ active: "homes" });
  check("reopens on the last card used", (await q.last("activate"))[1] === "homes" && await q.evaluate(() => { const c = document.querySelector('[data-id="homes"].card').getBoundingClientRect(); return Math.abs(c.left - 16) < 1; }));
  await q.done();
}

console.log("Texting");
{
  const p = await open({ active: "homes" });
  await p.tap('[data-open="text"]');
  check("number field is focused", await p.evaluate(() => document.activeElement.id === "number"));
  check("asks for the keyboard", (await p.log("keyboard")).length === 1);
  check("back is told a panel is open", (await p.last("overlay"))[1] === true);
  await p.tap("#text .btn-primary");
  check("empty number is explained", (await p.textContent("#number-error")).startsWith("Type their mobile number"));
  await p.locator("#number").pressSequentially("510555012");
  check("formats while typing", await p.inputValue("#number") === "(510) 555-012");
  await p.tap("#text .btn-primary");
  check("short number says how many digits", (await p.textContent("#number-error")).includes("This one has 9"));
  check("nothing sent yet", (await p.log("text")).length === 0);
  await p.locator("#number").pressSequentially("3");
  check("error clears on typing", await p.isHidden("#number-error"));
  await p.tap("#text .btn-primary");
  const [, to, body] = await p.last("text");
  check("sends to bare digits", to === "5105550123", to);
  check("license lines are in the text", body.includes("Sam Rivera, CA DRE #00000001\nResponsible broker: Example American Homes Corp, CA DRE #00000002\n"));
  check("link is last, alone on its line", body.split("\n").at(-1) === "https://homes.example.com/sam-rivera-real-estate/");
  check("never mentions the other business", !/cabinet/i.test(body));
  check("panel closes", await p.isHidden("#text"));
  await p.tap('[data-open="text"]');
  check("the last number is gone", await p.inputValue("#number") === "");
  for (const [typed, shown, sent] of [["15105550123", "+1 (510) 555-0123", "+15105550123"], ["+442079460958", "+442079460958", "+442079460958"], ["510.555.0123", "(510) 555-0123", "5105550123"]]) {
    await p.fill("#number", ""); await p.locator("#number").pressSequentially(typed);
    check("number " + typed, await p.inputValue("#number") === shown, await p.inputValue("#number"));
    await p.tap("#text .btn-primary"); check("dials " + sent, (await p.last("text"))[1] === sent, (await p.last("text"))[1]);
    await p.tap('[data-open="text"]');
  }
  await p.fill("#number", "(510) 555-0123"); // pasted whole
  await p.evaluate(() => { const n = document.getElementById("number"); n.setSelectionRange(2, 2); }); await p.keyboard.press("Backspace"); await p.keyboard.type("4");
  check("editing the middle keeps the cursor", await p.inputValue("#number") === "(410) 555-0123" && await p.evaluate(() => document.getElementById("number").selectionStart) === 2, await p.inputValue("#number"));
  await p.fill("#text-body", "Edited just for them"); await p.tap("#text .btn-primary");
  check("an edited message is used", (await p.last("text"))[2].startsWith("Edited just for them\nSam Rivera, CA DRE"));
  await p.done();
  const q = await open({ canText: false }); await q.tap('[data-open="text"]'); await q.locator("#number").pressSequentially("5105550123"); await q.tap("#text .btn-primary");
  check("no texting app is explained", (await q.textContent("#number-error")).startsWith("No texting app"));
  await q.done();
}

console.log("Message text");
{
  const p = await open();
  const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà]*$/;
  for (const id of ["links", "shop", "homes"]) {
    await p.evaluate(i => App.show(i), id); await p.tap('[data-open="text"]'); await p.locator("#number").pressSequentially("5105550123"); await p.tap("#text .btn-primary");
    const body = (await p.last("text"))[2];
    check(id + " text fits the plain SMS alphabet", GSM.test(body));
    check(id + " text says who it's from", body.includes("Sam Rivera"));
    if (id === "links") check("a card with no words of its own gets good ones", body === "Hi, it's Sam Rivera. Good meeting you. Here's my card:\nhttps://example.com/samrivera", body);
  }
  await p.evaluate(() => App.show("links")); await p.tap('[data-open="email"]'); await p.fill("#address", "sam@example.com"); await p.tap("#email .btn-primary");
  check("and so does its email", JSON.stringify((await p.last("email")).slice(2)) === JSON.stringify(["Sam Rivera: good meeting you", "Hi,\n\nGood meeting you. Here's my card:\n\nhttps://example.com/samrivera\n\nSam Rivera"]), JSON.stringify(await p.last("email")));
  await p.done();
}

console.log("Email and share");
{
  const p = await open({ active: "homes" });
  await p.tap('[data-open="email"]'); await p.fill("#address", "sam@nowhere"); await p.tap("#email .btn-primary");
  check("bad address is explained", await p.isVisible("#address-error"));
  await p.fill("#address", " sam@example.com "); await p.tap("#email .btn-primary");
  const [, to, subject, body] = await p.last("email");
  check("address is trimmed", to === "sam@example.com", to);
  check("subject is set", subject === "Buying or selling: start with a free plan");
  check("email has the link and both licenses", body.includes("https://homes.example.com/sam-rivera-real-estate/") && body.includes("CA DRE #00000001\nResponsible broker: Example American Homes Corp, CA DRE #00000002"));
  await p.tap("#share"); check("sharing carries the license too", (await p.last("share"))[2].includes("CA DRE #00000002"));
  await p.evaluate(() => App.show("shop")); await p.tap("#share"); check("a card without one shares just its link", (await p.last("share"))[2] === "https://rivera-cabinets.example.com/start/");
  await p.done();
}

console.log("What a client sees");
{
  const p = await open({ active: "homes" });
  await p.tap(".card:nth-child(3) .plate");
  check("tapping the code opens it full screen", await p.isVisible("#client"));
  check("at full brightness", (await p.last("bright"))[1] === true);
  const words = await p.innerText("#client");
  check("shows the license block", words.includes("CA DRE #00000001") && words.includes("CA DRE #00000002"));
  check("shows no other card", !/links|workshop|cabinet/i.test(words));
  check("gives one instruction, straight after the code", /\nPoint your camera at the code\.\nhomes\.example\.com\/sam-rivera-real-estate\n/.test("\n" + words.replace(/\n+/g, "\n")) && !/hold/i.test(words), words);
  check("and nothing to press but Done", (await p.locator("#client button").allTextContents()).join() === "Done");
  check("everything else is out of reach", await p.evaluate(() => document.getElementById("home").inert));
  await p.evaluate(() => App.shared()); await p.waitForTimeout(400);
  check("the dap speaks to the client, and names no card", (await p.textContent("#shared .words")) === "Dapped upIf a banner shows, tap it to open the page.", await p.textContent("#shared .words"));
  check("back closes it", await p.evaluate(() => App.back()) === true && await p.isHidden("#client"));
  check("brightness goes back", (await p.last("bright"))[1] === false);
  await p.evaluate(() => App.show("shop")); await p.tap('[data-open="client"]');
  check("a card without a license shows no block", await p.locator("#client .license").count() === 0);
  await p.evaluate(() => App.back()); await p.tap('.card[data-id="shop"] .address');
  check("your own card's address opens the page", (await p.last("open"))[1] === "https://rivera-cabinets.example.com/start/");
  await p.done();
  const d = await open({ theme: "dark" }); await d.tap('[data-open="client"]');
  const shade = await d.evaluate(() => [document.body, document.getElementById("client")].map(e => getComputedStyle(e).backgroundColor).join(" / "));
  check("stays light when the phone is dark", shade === "rgb(20, 22, 24) / rgb(242, 243, 241)", shade);
  await d.done();
}

console.log("Editing");
{
  const p = await open({ active: "shop" });
  await p.tap('[data-open="edit"]');
  check("a card you built with can be undone, not removed or added to", await p.isHidden("#reset") && await p.isHidden("#another"));
  await p.fill("#e-url", ""); await p.tap("#edit .btn-primary"); check("a card can't lose its link", (await p.textContent("#url-error")).startsWith("Add the link"));
  await p.fill("#e-url", "not a link"); await p.tap("#edit .btn-primary"); check("bad link is refused", await p.isVisible("#url-error"));
  await p.fill("#e-url", "http://example.com"); await p.tap("#edit .btn-primary"); check("insecure link is refused", await p.isVisible("#url-error"));
  await p.fill("#e-url", "newname.example/hello"); await p.fill("#e-tab", "New Name"); await p.fill("#e-name", "New Name"); await p.fill("#e-second", ""); await p.tap("#edit .btn-primary");
  const saved = JSON.parse((await p.last("save"))[1]);
  check("saves only what changed", JSON.stringify(saved) === JSON.stringify({ shop: { url: "https://newname.example/hello", tab: "New Name", name: "New Name", second: "" } }), JSON.stringify(saved));
  check("phone gets the new link", JSON.parse((await p.last("sync"))[1])[1].url === "https://newname.example/hello");
  check("and a tap doesn't promise the new page anything", JSON.parse((await p.last("sync"))[1])[1].tap === "https://newname.example/hello");
  check("same card stays live", (await p.last("activate"))[1] === "shop");
  check("tab shows the new name", (await p.locator(".tab").allTextContents())[1] === "New Name");
  check("a cleared second line leaves no gap", await p.locator('.card[data-id="shop"] .second').count() === 0);
  await p.tap('[data-open="edit"]'); await p.tap("#reset");
  check("undo brings the original back", (await p.locator(".tab").allTextContents())[1] === "Workshop" && (await p.last("save"))[1] === "{}");
  await p.tap('[data-open="edit"]'); await p.fill("#e-tab", ""); await p.fill("#e-line", ""); await p.tap("#edit .btn-primary");
  check("a blank tab name is ignored, a blank line is allowed", (await p.last("save"))[1] === '{"shop":{"line":""}}', (await p.last("save"))[1]);
  await p.tap('[data-open="edit"]'); await p.fill("#e-text", ""); await p.tap("#edit .btn-primary"); await p.tap('[data-open="text"]');
  check("a cleared message falls back to good words", await p.inputValue("#text-body") === "Hi, it's Rivera Cabinets. Good meeting you. Here's my card:", await p.inputValue("#text-body"));
  await p.done();
  const q = await open({ edits: { shop: { url: "https://newname.example/" }, gone: { url: "https://x.example/" } }, active: "gone" });
  check("edits load, a card that no longer exists is ignored", JSON.parse((await q.last("sync"))[1])[1].url === "https://newname.example/" && (await q.last("activate"))[1] === "links");
  await q.done();
}

console.log("Taps");
{
  const p = await open({ nfc: "off" });
  check("says when NFC is off", (await p.textContent("#ready-text")) === "NFC is off" && await p.isVisible("#fix-nfc"));
  await p.tap("#fix-nfc"); check("and opens the setting", (await p.log("nfcSettings")).length === 1);
  await p.evaluate(() => App.nfc("on")); check("updates when it's switched on", (await p.textContent("#ready-text")) === "Ready to tap" && await p.isHidden("#fix-nfc"));
  await p.evaluate(() => App.nfc("none")); check("says so on a phone that can't", (await p.textContent("#ready-text")) === "This phone can't tap" && await p.isHidden("#fix-nfc"));
  await p.evaluate(() => { App.nfc("on"); App.show("homes"); App.shared(); }); await p.waitForTimeout(300);
  check("a tap daps and names the card", await p.isVisible("#shared") && (await p.textContent("#announce")) === "Dapped up. Real estate shared. If a banner shows, they tap it.", await p.textContent("#announce"));
  await p.evaluate(() => App.shared()); await p.waitForTimeout(60);
  check("a second tap daps again", await p.evaluate(() => { const a = document.getElementById("shared").getAnimations({ subtree: true }).filter(a => a.animationName); return a.length > 15 && a.every(a => a.currentTime < 400); }));
  await p.waitForTimeout(4900); check("stays up long enough to look back", await p.isVisible("#shared"));
  await p.waitForTimeout(1500); check("then clears", await p.isHidden("#shared") && (await p.textContent("#announce")) === "");
  await p.tap('[data-open="help"]'); await p.tap("#see-dap"); await p.waitForTimeout(80);
  check("Help can show you the dap, buzz and all", await p.isVisible("#shared") && (await p.last("buzz"))[1] === "shared");
  check("without claiming anything was shared", !/shared/i.test(await p.textContent("#shared .words")), await p.textContent("#shared .words"));
  await p.tap("#credit");
  check("Help says who made it, and leads to the project", (await p.innerText("#help .sheet-body > :last-child")) === "Dapped Up by Paolo Bonaccorsi" && (await p.last("open"))[1] === "https://github.com/somehippie/dapped-up");
  await p.evaluate(() => App.back()); await p.tap('[data-open="client"]');
  check("nobody you hand a card to sees that", !/Bonaccorsi/.test(await p.innerText("body")));
  await p.done();
}

{
  const p = await open({ reduce: true });
  await p.tap(".tab:nth-child(2)"); await p.waitForTimeout(120);
  check("no sliding when motion is turned off", await p.centred("shop") && await p.evaluate(() => { App.shared(); return [".shared", '.tab[aria-pressed="true"]'].every((s, i) => /^0s/.test(getComputedStyle(document.querySelector(s), i ? "::before" : null).transitionDuration)); }));
  check("the hands are simply there, already clasped", await p.evaluate(() => document.getElementById("shared").getAnimations({ subtree: true }).length === 0 && [..."01234"].every(i => [...document.querySelectorAll(".dap-f" + i)].every(e => getComputedStyle(e).opacity === "1" && getComputedStyle(e).clipPath === "none"))));
  await p.done();
}

console.log("Starting with nothing in it");
{
  const p = await open({}, { site: blank });
  check("one card, saying what goes where", (await p.locator(".card .name").allTextContents()).join() === "Your name");
  check("it says what to do first", (await p.textContent("#ready-text")) === "Add your link to start" && await p.isHidden("#fix-nfc"));
  check("there's nothing to scan, send or choose", await p.locator(".code").count() === 0 && await p.isHidden("#actions") && await p.isHidden("#tabs"));
  check("and nothing for a tap to share", (await p.last("sync"))[1] === "[]");
  await p.evaluate(() => App.nfc("off")); check("NFC can wait until there's a link", await p.isHidden("#fix-nfc") && (await p.textContent("#ready-text")) === "Add your link to start");
  await p.evaluate(() => App.nfc("on"));
  await p.tap("#start");
  check("one button opens the card to fill in", (await p.textContent("#edit-h")) === "Make this card yours" && await p.isHidden("#reset"));
  check("prompts aren't typed in for you", await p.evaluate(() => ["url", "name", "second", "line", "text", "subject", "email", "sign"].every(f => document.getElementById("edit-form").elements[f].value === "")) && await p.getAttribute("#e-name", "placeholder") === "Your name");
  await p.tap("#edit .btn-primary"); check("it asks for the link", (await p.textContent("#url-error")).startsWith("Add the link"));
  await p.fill("#e-url", "samrivera.example"); check("which goes as soon as there is one", await p.isHidden("#url-error"));
  await p.tap("#edit .btn-primary"); check("then for the name", (await p.textContent("#name-error")).startsWith("Add the name"));
  await p.fill("#e-name", "Sam Rivera"); check("and that goes too", await p.isHidden("#name-error"));
  check("the message shows itself as you type", await p.getAttribute("#e-text", "placeholder") === "Hi, it's Sam Rivera. Good meeting you. Here's my card:", await p.getAttribute("#e-text", "placeholder"));
  await p.tap("#edit .btn-primary");
  check("now a tap has something to share", (await p.last("sync"))[1] === JSON.stringify([{ id: "one", tab: "My card", url: "https://samrivera.example", tap: "https://samrivera.example", picture: "img/plain.svg" }]), (await p.last("sync"))[1]);
  check("only what was typed is kept", (await p.last("save"))[1] === JSON.stringify({ one: { url: "https://samrivera.example", name: "Sam Rivera" } }), (await p.last("save"))[1]);
  check("it's ready, with a code and every way to send", (await p.textContent("#ready-text")) === "Ready to tap" && await p.locator(".code").count() === 1 && await p.isVisible("#actions") && await p.isHidden("#start"));
  check("no prompt is left on the card", !/what you do|your name/i.test(await p.innerText(".card")), await p.innerText(".card"));
  check("one card needs no tabs", await p.isHidden("#tabs"));
  await p.tap('[data-open="text"]'); await p.locator("#number").pressSequentially("5105550123"); await p.tap("#text .btn-primary");
  check("the text is ready to go", (await p.last("text"))[2] === "Hi, it's Sam Rivera. Good meeting you. Here's my card:\nhttps://samrivera.example", (await p.last("text"))[2]);
  // A second card, without losing what was just changed on the first
  await p.tap('[data-open="edit"]'); await p.fill("#e-line", "Kitchens and classes"); await p.tap("#another");
  check("adding a card saves this one first", (await p.last("save"))[1].includes('"line":"Kitchens and classes"'));
  check("then opens a blank one", await p.isVisible("#edit") && (await p.textContent("#edit-h")) === "Make this card yours" && (await p.textContent("#edit [data-tab]")) === "Work" && await p.inputValue("#e-name") === "" && await p.isHidden("#another"));
  await p.fill("#e-url", "https://cabinets.example/"); await p.fill("#e-name", "Rivera Cabinets"); await p.fill("#e-second", "Sam Rivera"); await p.fill("#e-tab", "Cabinets"); await p.tap("#edit .btn-primary");
  check("two cards, and the new one is live", (await p.locator(".tab").allTextContents()).join() === "My card,Cabinets" && await p.isVisible("#tabs") && (await p.last("activate"))[1] === "two");
  await p.tap('[data-open="edit"]'); check("with no blanks left, none is offered", await p.isHidden("#another"));
  await p.tap("#reset"); check("removing a card asks twice", (await p.textContent("#reset")).startsWith("Press again") && await p.isVisible("#edit"));
  await p.tap("#reset"); check("then it's gone, and the first card is live", await p.isHidden("#tabs") && (await p.last("activate"))[1] === "one" && JSON.parse((await p.last("sync"))[1]).length === 1);
  await p.done();
  const q = await open({ edits: { two: { url: "https://cabinets.example/", name: "Rivera Cabinets" } }, active: "two" }, { site: blank });
  check("what you filled in is there next time", (await q.locator(".card .name").allTextContents()).join() === "Rivera Cabinets" && await q.isHidden("#start"));
  await q.done();
}

console.log("On their phone, when a page plays the dap");
{
  const visit = async (address, { reduce, tag = "" } = {}) => {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 700 }, reducedMotion: reduce ? "reduce" : "no-preference" })).newPage();
    p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
    await p.route("**/their-visit*", r => r.fulfill({ contentType: "text/html", body: `<!doctype html><title>A site</title><style>b, span, .line, .edge { color: red; display: none }</style><button style="position:fixed;top:0;left:0;width:100%;height:80px">Menu</button><h1 id="menu">Hello</h1><script src="/web/dapped-up.js" ${tag} defer></script>` }));
    await p.goto(filled.origin + "/their-visit" + address);
    p.panel = () => p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot); return h ? h.shadowRoot.querySelector(".words").innerText.replace(/\n+/g, " / ") : null; });
    return p;
  };
  const p = await visit("?from=card#dap"); await p.waitForTimeout(700);
  check("two hands dap across the top", await p.panel() === "Dapped up / Good meeting you.", await p.panel());
  check("the address is clean again", p.url() === filled.origin + "/their-visit?from=card", p.url());
  check("the page under it can still be pressed", await p.evaluate(() => document.elementFromPoint(60, 40).textContent) === "Menu");
  check("it's hidden from screen readers, and the site's styles can't reach it", await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot); return h.getAttribute("aria-hidden") === "true" && getComputedStyle(h.shadowRoot.querySelector("b")).color === "rgb(242, 243, 241)"; }));
  await p.waitForTimeout(2600); check("then it's gone", await p.panel() === null && p.errors.length === 0, p.errors.join(" | ")); await p.context().close();
  for (const address of ["", "#menu", "#dapper"]) { const q = await visit(address); await q.waitForTimeout(700); check(`nobody else sees it: "${address}"`, await q.panel() === null && q.url().endsWith("/their-visit" + address)); await q.context().close(); }
  const r = await visit("#dap", { reduce: true, tag: 'data-title="Hello again" data-words="From Sam"' }); await r.waitForTimeout(700);
  check("with motion turned off it's a still picture, in your own words", await r.panel() === "Hello again / From Sam" && await r.evaluate(() => [...document.body.children].find(e => e.shadowRoot).shadowRoot.getAnimations().length) === 0, await r.panel()); await r.context().close();
}

console.log("Straight from the folder, with the app's own cards");
{
  const p = await (await browser.newContext({ viewport: { width: 412, height: 847 } })).newPage(), errors = [];
  p.on("pageerror", e => errors.push(e.message)); p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(pathToFileURL(path.join(UI, "index.html")).href); await p.waitForTimeout(250);
  check("the page works in a plain browser", errors.length === 0 && await p.locator(".card").count() > 0, errors.join(" | "));
  check("every picture loads", await p.evaluate(async () => (await Promise.all([...document.images].filter(i => i.getAttribute("src")).map(i => i.decode().then(() => true, () => i.src)))).filter(x => x !== true).join()) === "");
  await p.context().close();
}
}

const lum = ([r, g, b]) => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
let lowest = 99, smallest = 99, faintest = 99;
const SIZES = [{ w: 412, h: 847, name: "Pixel 9" }, { w: 448, h: 920, name: "Pixel 9 Pro XL" }, { w: 360, h: 640, name: "small phone" }, { w: 840, h: 900, name: "foldable" }, { w: 412, h: 847, text: 1.3, name: "large text" }, { w: 412, h: 847, text: 2, name: "largest text" }];
async function layout(site) {
{
  const p = await open({}, { site });
  await p.tap('[data-open="help"]');
  check("Help credits the author, except in his own app", await p.isVisible("#credit") === await p.evaluate(() => window.CREDIT !== false));
  await p.done();
}
for (const size of SIZES) {
  for (const theme of ["light", "dark"]) {
    const p = await open({ theme }, { ...size, site });
    const ready = await p.isVisible("#actions");
    for (const id of await p.evaluate(() => [...document.querySelectorAll(".card")].map(c => c.dataset.id))) {
      await p.evaluate(i => App.show(i), id); await p.waitForTimeout(80);
      for (const view of ready ? [null, "client", "text", "email", "edit", "help"] : [null, "edit", "help"]) {
        if (view) await p.evaluate(v => document.querySelector(`[data-open="${v}"]`).click(), view);
        const r = await p.evaluate(v => {
          const scope = v ? document.getElementById(v) : document.getElementById("home");
          const seen = e => { const b = e.getBoundingClientRect(); return b.width && b.height && !e.closest("[inert]") && !e.closest("[hidden]"); };
          const px = c => (c.match(/[\d.]+/g) || []).map(Number);
          const ground = e => { for (; e; e = e.parentElement) { const c = px(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] === 1) return c.slice(0, 3); } return [255, 255, 255]; };
          const small = [...scope.querySelectorAll("button, input, textarea")].filter(seen).map(e => { const b = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 14) || e.id, Math.round(b.width), Math.round(b.height)]; }).filter(b => b[1] < 48 || b[2] < 48);
          const named = e => (e.getAttribute("aria-label") || e.textContent || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || "").trim();
          const unnamed = [...scope.querySelectorAll('button, input, textarea, [role="img"]')].filter(seen).filter(e => !named(e)).map(e => e.outerHTML.slice(0, 60));
          const prompts = [...scope.querySelectorAll("input, textarea")].filter(e => seen(e) && e.placeholder && !e.value).map(e => ({ t: e.placeholder.slice(0, 24), c: px(getComputedStyle(e, "::placeholder").color).slice(0, 3), g: ground(e), s: parseFloat(getComputedStyle(e).fontSize) }));
          const texts = [...scope.querySelectorAll("*")].filter(e => seen(e) && !e.closest("svg") && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => ({ t: e.textContent.trim().slice(0, 24), c: px(getComputedStyle(e).color).slice(0, 3), g: ground(e), s: parseFloat(getComputedStyle(e).fontSize) }));
          const clipped = [...scope.querySelectorAll(".btn, .tab, .quiet, .name, .second, .line, .address, .license dd, .license dt, label, h1, h2")].filter(e => seen(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3) && getComputedStyle(e).display !== "inline").map(e => e.textContent.trim().slice(0, 20));
          // Every line of text has to sit wholly inside its card: a license number cut in half is worse than none.
          const cut = [...scope.querySelectorAll("*")].filter(e => seen(e) && !e.closest("svg") && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).filter(e => {
            const box = (e.closest(".license div") || e.closest(".card, .panel, .btn, .tab, .home")).getBoundingClientRect();
            const range = document.createRange(); range.selectNodeContents(e);
            return [...range.getClientRects()].some(r => r.right > box.right + .5 || r.left < box.left - .5 || (e.closest(".card") && r.bottom > e.closest(".card").getBoundingClientRect().bottom));
          }).map(e => e.textContent.trim().slice(0, 24));
          const wide = Math.max(document.documentElement.scrollWidth, innerWidth) - screen.width;
          const code = scope.querySelector(v ? ".code" : ".card:not([inert]) .code"), cr = code && code.getBoundingClientRect(), pr = code && code.parentNode.getBoundingClientRect();
          return { small, unnamed, texts: texts.concat(prompts), clipped, cut, wide, tall: scope.scrollHeight - innerHeight,
            code: code && { size: cr.width, modules: Number(code.dataset.squares), inside: cr.left >= pr.left - 1 && cr.right <= pr.right + 1 && cr.top >= pr.top - 1 && cr.bottom <= pr.bottom + 1 } };
        }, view);
        const where = `${size.name} ${theme} ${id} ${view || "home"}`;
        check("48px targets " + where, r.small.length === 0, JSON.stringify(r.small));
        check("every control has a name to read out " + where, r.unnamed.length === 0, r.unnamed.join(" "));
        check("nothing clipped " + where, r.clipped.length === 0, r.clipped.join(", "));
        check("no text cut off " + where, r.cut.length === 0, r.cut.join(", "));
        check("no sideways scroll " + where, r.wide <= 0, String(r.wide));
        for (const t of r.texts) { const k = ratio(t.c, t.g); lowest = Math.min(lowest, k); if (k < 4.5) check("contrast " + where, false, `${t.t} ${k.toFixed(2)}`); if (t.s < 14) check("text size " + where, false, t.t + " " + t.s); }
        if (r.code && (!view || view === "client")) {
          const perSquare = r.code.size * (size.dpr || 2.625) / r.code.modules, mm = r.code.size * (r.code.modules - 8) / r.code.modules / 160 * 25.4;
          smallest = Math.min(smallest, mm);
          check("code inside its plate " + where, r.code.inside);
          check("whole pixels per square " + where, Math.abs(perSquare - Math.round(perSquare)) < 0.02, perSquare.toFixed(3));
        }
        if (size.name.startsWith("Pixel 9") && (!view || view === "client")) check("fits without scrolling " + where, r.tall <= 0, String(r.tall));
        if (ready && (!view || view === "client")) { // the dap on top of this screen
          const d = await p.evaluate(v => {
            App.shared();
            const el = document.getElementById("shared"), box = el.getBoundingClientRect(), s = getComputedStyle(el);
            const code = (v ? document.getElementById(v) : document).querySelector(v ? ".code" : ".card:not([inert]) .code").getBoundingClientRect();
            const px = c => { const e = document.createElement("i"); e.style.color = c; document.body.append(e); const n = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); e.remove(); return n; };
            const cut = [...el.querySelectorAll("p")].filter(p => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()].some(q => q.right > innerWidth - 8 || q.bottom > box.bottom); }).map(p => p.textContent);
            // Do any words run into the hands? Ask the page what else is under each corner of every line.
            el.getAnimations({ subtree: true }).forEach(a => a.finish());
            el.style.pointerEvents = "auto"; el.querySelector(".words").style.pointerEvents = "none";
            const hits = [...el.querySelectorAll("p")].flatMap(p => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()]; })
              .filter(q => [q.top + 3, q.bottom - 3].some(y => document.elementFromPoint(q.right + 2, y)?.closest(".dap path"))).length;
            el.style.pointerEvents = el.querySelector(".words").style.pointerEvents = "";
            const out = { hits, covers: Math.round(box.bottom - code.top), cut, ground: px(s.getPropertyValue("--behind")), hands: [px(s.getPropertyValue("--yours")), px(s.getPropertyValue("--theirs"))], text: px(s.color) };
            el.classList.remove("on"); return out;
          }, view);
          if ((size.text || 1) === 1) check("the dap never covers the code " + where, d.covers <= 0, d.covers + "px over");
          check("the dap's words fit " + where, d.cut.length === 0, d.cut.join(" | "));
          check("and never touch the hands " + where, d.hits === 0, d.hits + " lines");
          for (const h of d.hands) { const k = ratio(h, d.ground); faintest = Math.min(faintest, k); if (k < 3) check("both hands stand out " + where, false, k.toFixed(2)); }
        }
        if (view) await p.evaluate(() => App.back());
      }
    }
    await p.done();
  }
}
}

if (own) {
  console.log("Your cards, on every screen");
  await layout(own);
} else {
  await behavior();
  console.log("Layout and accessibility");
  await layout(filled);
  await layout(blank);
}
console.log(`  lowest text contrast ${lowest.toFixed(2)}:1` + (smallest < 99 ? `, faintest hand ${faintest.toFixed(2)}:1, smallest code ${smallest.toFixed(0)} mm across` : ""));
await browser.close();
for (const site of [filled, blank, own]) if (site) site.close();
console.log(`\n${passed} checks passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
