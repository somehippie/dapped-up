/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Dapped Up's screen. The tap itself is native (CardService.java); this page draws the cards and
 * tells the phone which one is live. `Phone` is the bridge from MainActivity.java. Opened in an
 * ordinary browser, a small stand-in takes its place, so the screens can be worked on without a phone. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var SVG = "http://www.w3.org/2000/svg";
  var phone = window.Phone || browserStandIn();
  var saved = JSON.parse(phone.load());
  var edits = saved.edits || {};
  var active = null;          // id of the live card
  var editing = null;         // id of the card in the Edit panel
  var open = null;            // id of the open panel
  var cameFrom = null;        // what to focus again when the panel closes

  /* ---- cards: what's in cards/cards.js, with your edits on top ---- */

  function withHttps(url) { return url && !/^[a-z]+:/i.test(url) ? "https://" + url : url || ""; }
  window.CARDS.forEach(function (c) { c.url = withHttps(c.url); });
  function shipped(id) { return window.CARDS.filter(function (c) { return c.id === id; })[0]; }
  /* A card with no link is a blank, there to be filled in on the phone. Its words are only prompts, so once it's
     filled in none of them carry over but the tab's name. Nobody should be handed a card for "Your name". */
  function withEdits(base) {
    var mine = edits[base.id], c = base;
    if (!base.url && mine) c = { id: base.id, tab: base.tab, cover: base.cover, mark: base.mark, type: base.type };
    c = Object.assign({}, c, mine);
    if (c.url !== base.url) c.dap = false;       // that was about the page it used to open
    if (typeof c.license === "string") c.license = [{ label: "License", name: c.name, number: c.license }];
    return c;
  }
  function filled(c) { return Boolean(c.url); }
  function blank() { return window.CARDS.map(withEdits).filter(function (c) { return !filled(c); })[0]; }
  /* The cards there are to share. With none yet, the first blank, so there's something to fill in. */
  function cards() {
    var all = window.CARDS.map(withEdits), ready = all.filter(filled);
    return ready.length ? ready : all.slice(0, 1);
  }
  function card(id) {
    return cards().filter(function (c) { return c.id === (id || active); })[0] || cards()[0];
  }
  /* A card's own words for a message, or these. They say who it's from, because a stranger's number is easy to ignore. */
  function words(c, field) {
    return c[field] || {
      text: "Hi, it's " + c.name + ". Good meeting you. Here's my card:",
      subject: c.name + ": good meeting you",
      email: "Hi,\n\nGood meeting you. Here's my card:",
      sign: [c.name, c.second].filter(Boolean).join("\n")
    }[field];
  }
  function picture(name) { return name ? "cards/" + name : ""; }
  /* A page that can play the dap (`dap: true`) is told when somebody arrives by tap. The code keeps the plain link. */
  function tapLink(c) { return c.dap && c.url.indexOf("#") < 0 ? c.url + "#dap" : c.url; }
  function shortLink(url) { return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); }
  /* The first line is you, so it goes without its label. */
  function licenseLines(all) {
    return all.map(function (l, i) { return (i ? l.label + ": " : "") + l.name + ", " + l.number; }).join("\n");
  }
  /* The link goes last and alone on its line: that's where Messages turns it into a preview. */
  function textMessage(c, body) {
    return [body.trim(), c.license && licenseLines(c.license), c.url].filter(Boolean).join("\n");
  }
  function emailMessage(c, body) {
    return [body.trim(), c.url, words(c, "sign"), c.license && licenseLines(c.license)].filter(Boolean).join("\n\n");
  }

  /* What the message box doesn't show. Only here, a license number is kept whole when the line wraps. */
  function added(c, message) {
    (c.license || []).forEach(function (l) {
      message = message.replace(l.number, l.number.replace(/ /g, "\u00a0"));
    });
    return "Added at the end:\n" + message.trim();
  }

  /* ---- the code ---- */

  /* Level M rides out glare and a cracked screen; the library moves up a level when it costs no size.
     Four clear squares on every side are part of the drawing, so no layout can crop them. */
  function drawCode(svg, url) {
    var qr = qrcodegen.QrCode.encodeText(url, qrcodegen.QrCode.Ecc.MEDIUM);
    var d = "", quiet = 4;
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (qr.getModule(x, y)) d += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z";
      }
    }
    svg.dataset.squares = qr.size + quiet * 2;
    svg.setAttribute("viewBox", "0 0 " + svg.dataset.squares + " " + svg.dataset.squares);
    svg.replaceChildren(node("path", { d: d }, SVG));
  }
  /* Every square is a whole number of screen pixels, so the edges stay sharp. */
  function fitCode(svg) {
    var plate = svg.parentNode, dpr = window.devicePixelRatio || 1, n = Number(svg.dataset.squares);
    var room = Math.min(plate.clientWidth, plate.clientHeight);
    var size = Math.max(1, Math.floor(room * dpr / n)) * n / dpr;
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
  }
  function fitCodes() {
    document.querySelectorAll(".code").forEach(function (svg) {
      svg.setAttribute("width", 0); svg.setAttribute("height", 0);
    });
    document.querySelectorAll(".code").forEach(fitCode);
  }

  /* ---- drawing ---- */

  function node(tag, props, ns) {
    var el = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "text") el.textContent = props[k];
      else el.setAttribute(k, props[k]);
    });
    for (var i = 3; i < arguments.length; i++) if (arguments[i]) el.append(arguments[i]);
    return el;
  }
  /* On your card the address opens the page, to walk someone through it. On theirs it's only words. */
  function addressNode(url, pressable) {
    var words = node("span"), el = node(pressable ? "button" : "p", { class: "address" }, null, words);
    shortLink(url).split("/").forEach(function (part, i) {
      if (i) words.append("/", document.createElement("wbr"));
      words.append(part);
    });
    if (pressable) {
      el.setAttribute("aria-label", "Open " + shortLink(url));
      el.addEventListener("click", function () { phone.open(url); });
    }
    return el;
  }
  function licenseNode(all) {
    if (!all) return null;
    var block = node("dl", { class: "license" });
    all.forEach(function (l) {
      block.append(node("div", {}, null, node("dt", { text: l.label }),
        node("dd", {}, null, document.createTextNode(l.name + ", "), node("span", { class: "num", text: l.number }))));
    });
    return block;
  }
  function lineNode(line) {
    var parts = line.split("\n"), answer = parts.length > 1 ? parts.pop() : "";
    return node("p", { class: "line" }, null, document.createTextNode(parts.join(" ")), answer && node("span", { class: "answer", text: answer }));
  }
  /* One card, as you see it (`mine`) or as a client does, full screen. */
  function face(c, mine) {
    var top = [
      node("div", { class: "cover" }, null, c.cover && node("img", { src: picture(c.cover), alt: "" })),
      node("div", { class: "who" }, null, node("h2", { class: "name", text: c.name }), c.second && node("p", { class: "second", text: c.second }), c.line && lineNode(c.line))
    ];
    if (!filled(c)) return top.concat(node("div", { class: "plate empty" }, null, node("p", { text: "Your code goes here once the card has a link." })));
    var svg = node("svg", { class: "code", role: "img", "aria-label": "Code for " + shortLink(c.url) }, SVG);
    drawCode(svg, c.url);
    var plate = node(mine ? "button" : "div", { class: "plate" }, null, svg);
    if (mine) {
      plate.setAttribute("aria-label", c.tab + " QR code, full screen");
      plate.addEventListener("click", function () { openPanel("client", plate); });
    }
    return top.concat([
      plate, !mine && node("p", { class: "how", text: "Point your camera at the code." }), addressNode(c.url, mine), licenseNode(c.license)
    ].filter(Boolean));
  }

  function render() {
    var track = $("track"), tabs = $("tabs"), all = cards(), ready = all.filter(filled);
    track.replaceChildren(); tabs.replaceChildren();
    all.forEach(function (c) {
      var el = node("article", { class: "card", "data-id": c.id, "data-type": c.type || "", "aria-label": c.tab });
      el.append.apply(el, face(c, true));
      track.append(el);
      var tab = node("button", { class: "tab", "data-id": c.id, "aria-pressed": "false", text: c.tab });
      tab.addEventListener("click", function () { show(c.id, true); });
      tabs.append(tab);
    });
    tabs.hidden = all.length < 2;          // nothing to choose between
    $("actions").hidden = !ready.length;   // nor anything to send yet
    $("start").hidden = ready.length > 0;
    fitCodes();
    drawStatus();
    /* The phone answers taps from this list, so a card without a link never gets that far. */
    phone.sync(JSON.stringify(ready.map(function (c) { return { id: c.id, tab: c.tab, url: c.url, tap: tapLink(c), picture: c.mark || c.cover || "" }; })));
  }

  /* ---- switching: whichever card is centred is the one a tap shares ---- */

  function setActive(id, quietly) {
    if (id === active) return;
    active = id;
    document.querySelectorAll(".tab").forEach(function (t) { t.setAttribute("aria-pressed", String(t.dataset.id === id)); });
    document.querySelectorAll(".card").forEach(function (c) { c.inert = c.dataset.id !== id; });
    phone.activate(id);
    if (!quietly) phone.buzz("tick");
  }
  function show(id, animate) {
    var track = $("track"), el = track.querySelector('.card[data-id="' + id + '"]');
    if (!el) return;
    var still = !animate || matchMedia("(prefers-reduced-motion: reduce)").matches;
    byHand = false;
    track.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - track.offsetLeft - track.clientWidth / 2, behavior: still ? "instant" : "smooth" });
    setActive(id, !animate);
  }
  /* Only a finger on the cards may change which one is live. The keyboard opening, a fold or a
     layout change can move the scroll position too, and must never switch the card you're sharing. */
  var byHand = false;
  ["touchstart", "wheel"].forEach(function (e) {
    $("track").addEventListener(e, function () { byHand = true; }, { passive: true });
  });
  $("track").addEventListener("scroll", function () {
    if (!byHand) return;
    var t = $("track"), mid = t.scrollLeft + t.clientWidth / 2, best = null, gap = Infinity;
    t.querySelectorAll(".card").forEach(function (c) {
      var d = Math.abs(c.offsetLeft - t.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < gap) { gap = d; best = c.dataset.id; }
    });
    if (best) setActive(best);
  }, { passive: true });
  /* After any change of size, put the live card back in the middle and redraw the codes to fit. */
  function resettle() {
    fitCodes();
    if (active) show(active);
  }

  /* ---- panels ---- */

  function openPanel(id, from, cardId) {
    var c = cardId ? withEdits(shipped(cardId)) : card(), art = picture(c.mark || c.cover);
    cameFrom = from || document.activeElement;
    open = id;
    var el = $(id);
    el.querySelectorAll("[data-mark]").forEach(function (m) { m.hidden = !art; if (art) m.src = art; });
    el.querySelectorAll("[data-tab]").forEach(function (t) { t.textContent = c.tab; });
    if (id === "client") fillClient(c);
    if (id === "text") { $("text-body").value = words(c, "text"); $("text").querySelector("[data-added]").textContent = added(c, textMessage(c, "")); }
    if (id === "email") { $("email-body").value = words(c, "email"); $("email").querySelector("[data-added]").textContent = added(c, emailMessage(c, "")); }
    if (id === "edit") fillEdit(c);
    $("home").inert = true;
    el.hidden = false;
    el.scrollTop = 0;
    if (id === "client") { fitCodes(); phone.bright(true); }
    if (id === "text" || id === "email") {
      $(id === "text" ? "number" : "address").focus();
      phone.keyboard();   // a web view doesn't always raise it by itself
    }
    phone.overlay(true);
  }
  function closePanel() {
    if (!open) return false;
    if (open === "client") phone.bright(false);
    /* The next person shouldn't see the last person's number. */
    ["number", "address"].forEach(function (f) { $(f).value = ""; fault(f, ""); });
    fault("e-url", "", "url-error"); fault("e-name", "", "name-error");
    $(open).hidden = true;
    open = null;
    $("home").inert = false;
    if (cameFrom && cameFrom.isConnected) cameFrom.focus({ preventScroll: true });
    if (document.activeElement) document.activeElement.blur();
    phone.overlay(false);
    return true;
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-open], [data-close]");
    if (!b) return;
    if (b.dataset.open) openPanel(b.dataset.open, b); else closePanel();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

  function fillClient(c) {
    var el = $("client");
    el.dataset.type = c.type || "";
    var done = node("button", { class: "btn btn-secondary", "data-close": "", text: "Done" });
    el.replaceChildren.apply(el, face(c, false).concat(node("div", { class: "foot" }, null, done)));
  }

  /* ---- text and email ---- */

  function fault(field, words, errorId) {
    var e = $(errorId || field + "-error");
    e.textContent = words; e.hidden = !words;
    if (words) { $(field).setAttribute("aria-invalid", "true"); $(field).focus(); phone.buzz("reject"); }
    else $(field).removeAttribute("aria-invalid");
  }
  function digits(s) { return s.replace(/\D/g, ""); }
  /* (510) 555-0123 as it's typed. Anything starting with + and another country's code is left alone. */
  function prettyNumber(raw) {
    var d = digits(raw), plus = /^\s*\+/.test(raw);
    if (plus && d[0] !== "1") return "+" + d.slice(0, 15);
    var one = d[0] === "1" ? "+1 " : "";
    if (one) d = d.slice(1);
    d = d.slice(0, 10);
    if (plus && !d) return one ? "+1" : "+";
    if (d.length > 6) return one + "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
    if (d.length > 3) return one + "(" + d.slice(0, 3) + ") " + d.slice(3);
    return one + d;
  }
  $("number").addEventListener("input", function () {
    var before = digits(this.value.slice(0, this.selectionStart)).length;
    this.value = prettyNumber(this.value);
    var at = 0, seen = 0;
    while (at < this.value.length && seen < before) { if (/\d/.test(this.value[at])) seen++; at++; }
    if (before >= digits(this.value).length) at = this.value.length;
    this.setSelectionRange(at, at);
    if (!$("number-error").hidden) fault("number", "");
  });
  $("address").addEventListener("input", function () { if (!$("address-error").hidden) fault("address", ""); });

  $("text-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var raw = $("number").value, d = digits(raw), abroad = raw[0] === "+" && d[0] !== "1";
    if (!d) return fault("number", "Type their mobile number first.");
    if (abroad ? d.length < 8 : d.length !== 10 && !(d.length === 11 && d[0] === "1")) {
      return fault("number", abroad ? "That number looks short." : "US numbers have 10 digits. This one has " + (d[0] === "1" ? d.length - 1 : d.length) + ".");
    }
    var to = abroad || d.length === 11 ? "+" + d : d;
    if (phone.text(to, textMessage(card(), $("text-body").value))) closePanel();
    else fault("number", "No texting app opened. Set a default messages app in Android's settings.");
  });
  $("email-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var to = $("address").value.trim();
    if (!to) return fault("address", "Type their email address first.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return fault("address", "Check the address. It needs an @ and an ending like .com.");
    var c = card();
    if (phone.email(to, words(c, "subject"), emailMessage(c, $("email-body").value))) closePanel();
    else fault("address", "No email app opened. Set one up on this phone first.");
  });
  $("share").addEventListener("click", function () {
    var c = card();
    phone.share(c.name, c.license ? licenseLines(c.license) + "\n" + c.url : c.url);
  });

  /* ---- editing ---- */

  var FIELDS = ["url", "tab", "name", "second", "line", "text", "subject", "email", "sign"];
  var MESSAGES = ["text", "subject", "email", "sign"];
  var sure = false;           // pressed Remove once already
  function fillEdit(c) {
    var form = $("edit-form"), base = shipped(c.id), spare = blank();
    editing = c.id;
    sure = false;
    $("edit-h").textContent = filled(c) ? "Edit this card" : "Make this card yours";
    /* A blank's words show as prompts, never as something already typed. */
    FIELDS.forEach(function (f) { form.elements[f].value = filled(c) || f === "tab" ? c[f] || "" : ""; });
    if (!base.url) ["name", "second", "line"].forEach(function (f) { form.elements[f].placeholder = base[f] || ""; });
    promptMessages();
    $("edit-note").textContent = (c.license
      ? "The link and your license lines are added to every text and email, so you can't lose them by editing."
      : "The link is added to every text and email, so you can't lose it by editing.")
      + (MESSAGES.some(function (f) { return !c[f]; }) ? " Leave a message empty to use the words shown." : "");
    $("another").hidden = !spare || spare.id === c.id;
    $("reset").hidden = !edits[c.id];
    $("reset").textContent = base.url ? "Undo all my edits to this card" : "Remove this card";
  }
  /* An empty message box shows the words that will go out, and they follow the name as it's typed. */
  function promptMessages() {
    var form = $("edit-form"), name = form.elements.name.value.trim() || form.elements.name.placeholder;
    MESSAGES.forEach(function (f) { form.elements[f].placeholder = words({ name: name, second: form.elements.second.value.trim() }, f); });
  }
  ["e-name", "e-second"].forEach(function (id) { $(id).addEventListener("input", promptMessages); });
  [["e-url", "url-error"], ["e-name", "name-error"]].forEach(function (f) {
    $(f[0]).addEventListener("input", function () { if (!$(f[1]).hidden) fault(f[0], "", f[1]); });
  });

  $("edit-form").addEventListener("submit", function (e) { e.preventDefault(); saveEdits(); });
  $("another").addEventListener("click", function () { if (saveEdits()) openPanel("edit", null, blank().id); });
  function saveEdits() {
    var form = $("edit-form"), base = shipped(editing), changed = {};
    var url = withHttps(form.elements.url.value.trim());
    if (!url) return fault("e-url", "Add the link this card should open.", "url-error");
    if (!/^https:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(url)) return fault("e-url", "Check the link. It should look like https://example.com.", "url-error");
    if (url.length > 200) return fault("e-url", "That link is too long to scan easily. Use one under 200 characters.", "url-error");
    if (!base.url && !form.elements.name.value.trim()) return fault("e-name", "Add the name people should see.", "name-error");
    form.elements.url.value = url;
    FIELDS.forEach(function (f) {
      var v = form.elements[f].value.trim(), was = base.url || f === "tab" ? base[f] || "" : "";
      if (v !== was && (v || (f !== "tab" && f !== "name"))) changed[f] = v;
    });
    keep(Object.keys(changed).length ? changed : null);
    return true;
  }
  $("reset").addEventListener("click", function () {
    /* Undoing brings back the card you built with. Removing brings back nothing, so it takes two presses. */
    if (!shipped(editing).url && !sure) { sure = true; this.textContent = "Press again to remove it"; return; }
    keep(null);
  });
  function keep(changed) {
    if (changed) edits[editing] = changed; else delete edits[editing];
    phone.save(JSON.stringify(edits));
    var id = card(editing).id;             // or the first card, if this one has just gone
    closePanel();
    active = null;
    render();
    show(id);
  }

  /* ---- tapping ---- */

  var sharedTimer, nfc = "none";
  function setNfc(state) { nfc = state; drawStatus(); }
  function drawStatus() {
    var ready = filled(card());
    $("ready").classList.toggle("is-off", !ready || nfc !== "on");
    $("ready-text").textContent = !ready ? "Add your link to start" : nfc === "on" ? "Ready to tap" : nfc === "off" ? "NFC is off" : "This phone can't tap";
    $("fix-nfc").hidden = !ready || nfc !== "off";
  }
  /* Two hands dap, and the words say what happens next. It stays up long enough to look back from their phone. */
  function dap(words) {
    var el = $("shared");
    $("shared-text").textContent = words;
    $("announce").textContent = "Dapped up. " + words;
    el.classList.remove("on");
    void el.offsetWidth;       // so a second tap daps again
    el.classList.add("on");
    clearTimeout(sharedTimer);
    sharedTimer = setTimeout(function () { el.classList.remove("on"); $("announce").textContent = ""; }, 6000);
  }
  $("shared").insertAdjacentHTML("beforeend", window.DAP);
  $("see-dap").addEventListener("click", function () {
    phone.buzz("shared");
    dap("This is what you'll see when a card goes through.");
  });
  $("fix-nfc").addEventListener("click", function () { phone.nfcSettings(); });
  $("add-tile").addEventListener("click", function () { phone.addTile(); });
  /* Who made it, and where to get one of your own. His own app leaves this out, in its cards.js. */
  $("credit").hidden = window.CREDIT === false;
  $("credit").addEventListener("click", function () { phone.open("https://github.com/somehippie/dapped-up"); });

  window.App = {
    nfc: setNfc,
    show: function (id) { closePanel(); show(id); },
    back: closePanel,
    /* Called once a phone has read the whole card, so this never claims more than happened.
       iPhones and Android 17 show a banner first. Older Android phones go straight to the page. */
    shared: function () {
      /* You see which card went. A client looking at the code doesn't need to know there are others. */
      dap(open === "client" ? "If a banner shows, tap it to open the page." : card().tab + " shared. If a banner shows, they tap it.");
    }
  };

  /* ---- start ---- */

  if (saved.theme) document.documentElement.dataset.theme = saved.theme;
  /* Where the antenna sits, from Google's hardware diagrams, for the phones we know. */
  if (/^Pixel (9|10a)/.test(saved.model || "")) document.querySelector("[data-spot]").textContent = "just above the G";
  if (/^Pixel 11/.test(saved.model || "")) document.querySelector("[data-spot]").textContent = "near its top edge";
  if (saved.version) $("version").textContent = "Version " + saved.version + ".";
  if (!saved.tile) { $("add-tile").hidden = true; $("tile-text").hidden = true; }
  nfc = saved.nfc;
  render();
  show(cards().some(function (c) { return c.id === saved.active; }) ? saved.active : cards()[0].id);
  new ResizeObserver(resettle).observe($("track"));
  addEventListener("resize", resettle);

  /* ---- when there's no phone underneath: a plain browser ---- */

  function browserStandIn() {
    var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } };
    var go = function (href) { location.href = href; return true; };
    return {
      load: function () { return JSON.stringify({ edits: JSON.parse(get("edits") || "{}"), active: get("active"), nfc: "on", tile: true, model: "Pixel 9" }); },
      sync: function () {}, save: function (j) { put("edits", j); }, activate: function (id) { put("active", id); },
      text: function (to, body) { return go("sms:" + to + "?body=" + encodeURIComponent(body)); },
      email: function (to, subject, body) { return go("mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body)); },
      open: function (url) { window.open(url, "_blank", "noopener"); return true; },
      share: function (title, text) { if (navigator.share) navigator.share({ title: title, text: text }).catch(function () {}); },
      nfcSettings: function () {}, addTile: function () {}, overlay: function () {}, bright: function () {}, keyboard: function () {}, buzz: function () {}
    };
  }
})();
