/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Reads cards.js the way the app does and says, in plain words, what to fix. GitHub runs it before it builds
 * anything, and shows each problem on the line it's about.
 *
 *   node tools/check-cards.mjs [folder]        looks at app/src/main/assets/ui/cards unless you name another
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { CARDS, ROOT } from "./page.mjs";

const folder = process.argv[2] ? path.resolve(process.argv[2]) : CARDS;
const file = path.join(folder, "cards.js"), shown = path.relative(ROOT, file);
const source = readFileSync(file, "utf8"), lines = source.split("\n");
let wrong = 0;

/* `near` is some text from the line the problem is on. */
function say(kind, words, near, line = 0) {
  if (kind === "error") wrong++;
  line = line || lines.findIndex(l => near && l.includes(near) && !/^\s*(\*|\/\/|\/\*)/.test(l)) + 1 || 1;
  console.log(`${kind === "error" ? "Fix" : "Worth a look"}, line ${line}: ${words}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::${kind} file=${shown},line=${line}::${words}`);
}

let cards;
try {
  const page = { window: {} };
  vm.runInNewContext(source, page, { filename: "cards.js" });
  cards = page.window.CARDS;
} catch (e) {
  const line = Number((String(e.stack).match(/cards\.js:(\d+)/) || [])[1]) || 0;
  say("error", `The file can't be read here (${e.message}). Look for a missing quote or comma on this line or the one above it.`, "", line);
}

if (cards && !Array.isArray(cards)) say("error", "The cards have to be a list: window.CARDS = [ ... ];", "window.CARDS");
if (Array.isArray(cards)) {
  if (!cards.length) say("error", "There are no cards. Leave at least one in, even a blank one.", "window.CARDS");
  if (cards.length > 4) say("error", `There are ${cards.length} cards. Four is the most that fits across the screen.`, "window.CARDS");
  const seen = new Set(), LONGEST = { tab: 14, name: 32, second: 32, line: 90 };
  // What SMS can send at 160 characters a message. Anything else, one curly quote even, makes it 70.
  const PLAIN = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà{}[\]~\\^|€]*$/;
  cards.forEach((c, i) => {
    const who = `Card ${i + 1}${c.tab ? ` ("${c.tab}")` : ""}`, at = c.id ? `"${c.id}"` : "window.CARDS";
    const has = (field, value) => value !== undefined && value !== "" && typeof value !== "string" ? (say("error", `${who}: put quotes around ${field}.`, field + ":"), false) : Boolean(value);
    if (!c.id || !/^[a-z0-9-]+$/i.test(c.id)) say("error", `${who} needs an id of its own: letters, numbers and hyphens, like "work".`, at);
    else if (seen.has(c.id)) say("error", `Two cards have the id "${c.id}". Give each its own.`, at);
    seen.add(c.id);
    if (!has("tab", c.tab)) say("error", `${who} needs a tab name, so you can tell it apart.`, at);
    for (const field of ["cover", "mark"]) {
      if (!has(field, c[field])) continue;
      const picture = path.join(folder, c[field]), dir = path.dirname(picture);
      if (!existsSync(picture) || !readdirSync(dir).includes(path.basename(picture))) {
        const close = existsSync(dir) && readdirSync(dir).find(f => f.toLowerCase() === path.basename(picture).toLowerCase());
        say("error", `${who}: there's no picture at ${c[field]}.${close ? ` There is one called ${close}; capitals count.` : " Add it to the img folder, or check the name."}`, c[field]);
      } else if (!/\.(webp|png|jpe?g|svg)$/i.test(c[field])) say("error", `${who}: use a .jpg, .png or .webp picture. ${c[field]} is something else.`, c[field]);
      else if (statSync(picture).size > 2e6) say("warning", `${who}: ${c[field]} is ${(statSync(picture).size / 1e6).toFixed(1)} MB. One about 1600 pixels wide looks the same and opens faster.`, c[field]);
    }
    if (!has("url", c.url)) return;                       // a blank card, filled in on the phone
    if (!/^(https:\/\/)?[^\s/.:]+(\.[^\s/.:]+)+(\/\S*)?$/i.test(c.url)) say("error", `${who}: the link should look like https://example.com. This one is ${c.url}`, c.url);
    else if (c.url.length > 200) say("error", `${who}: the link is ${c.url.length} characters. Under 200 is easy to scan.`, c.url.slice(0, 60));
    if (!has("name", c.name)) say("error", `${who} has a link but no name.`, at);
    for (const [field, prompt] of [["name", /^your (name|company|project)$/i], ["second", /^your name$/i], ["line", /what you do, in a line or two|a question your clients ask|why it's worth a look/i]]) {
      if (has(field, c[field]) && prompt.test(c[field])) say("error", `${who} still says "${c[field].split("\n")[0]}". Put your own words there${field === "name" ? "" : ", or take the line out"}.`, `${field}: "${c[field].split("\n")[0]}`);
    }
    for (const [field, most] of Object.entries(LONGEST)) if (has(field, c[field]) && c[field].length > most) say("error", `${who}: ${field} is ${c[field].length} characters and ${most} is the most that fits.`, `${field}:`);
    if (has("type", c.type) && !["wide", "public"].includes(c.type)) say("error", `${who}: type can be "wide" or "public", or left out.`, "type:");
    const odd = has("text", c.text) && [...c.text].find(x => !PLAIN.test(x));
    if (odd) say("warning", `${who}: "${odd}" in the text message makes it cost more to send. Plain punctuation keeps a text to one message.`, "text:");
    if (c.license !== undefined && typeof c.license !== "string" && !(Array.isArray(c.license) && c.license.length && c.license.every(l => l && l.label && l.name && l.number))) {
      say("error", `${who}: write the license as "CSLB #123456", or as a list where each has a label, a name and a number.`, "license:");
    }
  });
  const ready = cards.filter(c => c.url).length;
  if (!wrong) console.log(`${ready ? `${ready} ${ready === 1 ? "card" : "cards"} ready` : "No cards filled in yet"}${cards.length > ready ? `, ${cards.length - ready} blank to fill in on the phone` : ""}.`);
}
process.exit(wrong ? 1 : 0);
