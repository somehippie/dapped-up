# Dapped Up

Android 8 and later · MIT license for the code · No internet access

![Two open hands swing in, clap and clasp: a dap](docs/dap.svg)

A business card that lives in your phone. Hold it against someone else's phone and your link comes up on
theirs. The phones have dapped, so on your screen two hands do too. If a tap won't do, they scan the code,
or you text or email the link to the number or address they've just told you.

![Five screens side by side, all in one green theme. The first two are cards, each with a cover picture, a name, a line about the work, a large QR code, the web address, three tabs (Linktree, Small Tech, Real estate) and four buttons (Text, Email, QR code, Share): a personal card with a wide photograph of The Orb, a curving white pavilion, and a Small Tech LLC card with a closer one. The third is the real estate card, with its licence block, just after a tap: a green panel across the top says "Dapped up. Real estate shared. If a banner shows, they tap it." beside a white hand and a green one clasped in a dap. The fourth is the text screen, with a mobile number typed in large figures, a message ready to edit, the licence lines and link that will be added at the end, and an Open in Messages button. The fifth is what a client sees: one card full screen, with a photograph of green hills, a bigger code, the instruction "Point your camera at the code." and nothing about the other cards](docs/screens.png)

**At a glance**

- **Tap to share.** Your phone answers like an NFC sticker, so the other person installs nothing. iPhones
  and phones on Android 17 show a banner to tap; older Android phones open the page straight away.
- **A code that scans.** The same link as a QR code on every card, or full screen at full brightness for
  someone across the table.
- **Text or email on the spot.** Type their number and your own messages app opens with the words and the
  link filled in. You press send.
- **A card for each side of your work.** Swipe between them. Each carries the headline and a picture
  from the page it opens, and a client never sees the others.
- **You can tell it worked.** A double buzz, two hands dapping and "Real estate shared", only once their
  phone has read the whole card.
- **Shares only when you mean it.** It answers a tap while it's open on screen and at no other time.
- **Private.** No internet permission, no account, no analytics. It doesn't keep the numbers you type.
- **Small.** Under 1 MB, most of it photographs, and nothing but Android itself to depend on.

## Requirements

- An Android phone with NFC, Android 8 or later. Without NFC, everything but the tap still works.
- The other person needs an iPhone XS or newer, or an Android phone with NFC switched on, awake and
  unlocked. Anyone else can scan the code.

## Use

| To | Do this |
|---|---|
| Share by tap | Open the app and hold the phones together. iPhone: its top edge on the back of your phone. Android: back to back. **Help** shows where. |
| Share by code | It's on the card. **QR code** fills the screen with it, hides everything else and turns the brightness up. |
| Text or email someone new | **Text** or **Email**, then type the number or address. |
| Switch cards | Swipe, or press a tab. |
| Open the page yourself | Press the address under the code. |
| Get to a card faster | Hold down the app's icon and pick one, or drag it out to make its own icon. There's a quick settings tile too, under **Help**. |
| Change a link or any wording | **Edit**. No rebuild needed. |

## Build

With Android Studio, or the Android SDK (platform 36) and JDK 17, and your phone plugged in:

```bash
./gradlew installDebug
```

To make a signed copy you can keep updating, create a key once and keep it somewhere safe. Android only
updates an installed app with a build signed by the same key.

```bash
mkdir signing
keytool -genkeypair -keystore signing/release.jks -alias card -keyalg RSA -keysize 2048 -validity 10000
```

Then put this in `signing/keystore.properties`. Git ignores the whole folder.

```properties
storeFile=signing/release.jks
storePassword=the password you chose
keyAlias=card
```

`./gradlew assembleRelease` writes the app to `app/build/outputs/apk/release/`. Raise `versionCode` in
`app/build.gradle.kts` for each build you install over an older one.

If your machine can't reach Google's servers, `tools/offline-build/build.sh` builds the same app from
Ubuntu's own packages. The script lists them.

## Make it yours

The cards here are the author's. To make them your own:

1. **Words and links:** `app/src/main/assets/ui/cards.js`. Open `index.html` beside it in a browser to
   see your changes; no phone needed.
2. **Pictures:** replace the covers and marks in `app/src/main/assets/ui/img/`, and the `mark_` icons in
   `app/src/main/res/`.
3. **Identity:** your own `applicationId` in `app/build.gradle.kts`, and the name in
   `app/src/main/res/values/strings.xml`.
4. **Look:** one set of colours for the whole app, with type and spacing, in `design/tokens.css`. Read [DESIGN.md](DESIGN.md)
   first; it also covers adding a fourth card.

If your trade needs a licence number on every advertisement, as real estate does in California, put it in
the card's `licence`. It then shows on screen and goes into every text, email and share, and editing a
message can't remove it.

## The name

A dap is the handshake where you clap, wrap and hook thumbs. It
[began among Black soldiers in the Vietnam War](https://nmaahc.si.edu/explore/stories/giving-dap) as a sign
of solidarity, and the word is often explained as "dignity and pride". Here it's what it has become for a
lot of people since: how you greet a friend, in a suit or out of one.

## Design

It's built for one moment: two people talking, one phone out, any light, about ten seconds before the
conversation moves on.

- **Open means ready.** The tap, the code and the send buttons all work from the first screen.
- **Never the wrong card.** The card in the middle is the one a tap shares, and only a finger can change
  it. The keyboard opening or the screen folding can't.
- **Look up, press down.** What people look at is on top. What you press is where your thumb is.
- **Two audiences, two views.** You get controls. They get one card, one code and one instruction.
- **Never claim more than happened.** The hands dap only when their phone has read the card. Texts and
  emails open ready to send, and nothing says "sent".
- **One thing moves.** The dap takes half a second and leaves the code uncovered. With motion turned off, the
  hands are simply there.

The rest of the rules, and which test holds each one, are in [DESIGN.md](DESIGN.md).

## Limitations

- **The tap needs both phones to cooperate.** Theirs has to be awake and unlocked, with the camera closed
  on an iPhone, and a thick case can block it. That's why the code is always on screen.
- **Tried by hand on a Pixel with an iPhone.** Android to Android is built and tested in code but hasn't
  been tried on two real phones yet. If you do, please open an issue and say how it went.
- **Two Android phones both look for tags.** From Android 15 the app tells yours to stop while it's open.
  On older versions a tap between two Androids may take a second try.
- **It shares a link, not a contact.** iPhones only open links from a tap without an app, so a link is
  what works with everyone.

## Tests

```bash
./gradlew testDebugUnitTest                                          # plays the other phone and reads each card
node tools/ui-test.mjs                                               # every screen, size, theme and text size
node tools/shots.mjs shots && python tools/scan-test.py shots        # do the codes scan?
```

- **The tap:** 8 tests read each card the way iPhones and Android phones do, in different chunk sizes, and
  check that "shared" fires once and only after the last byte. They check the conversation, not the radio.
- **The screens:** about 1,500 checks in Chrome on four screen sizes, in both themes and at up to 200%
  text: what each button asks the phone to do, 48px targets, 4.5:1 contrast, names for screen readers,
  nothing cut off, that a resize never switches the card and that the dap never covers the code.
- **The codes:** 12 screenshots, each put through 10 conditions (tilt, distance, a dim room, sun, glare, a
  shaky hand, a thumb over a corner) and read by two different decoders.

## Layout

| Path | What's in it |
|---|---|
| `app/src/main/assets/ui/` | Everything you see. It's a web page inside the app, so most changes need no Android knowledge. |
| `app/src/main/java/` | `Type4Tag`, `NdefUri` and `CardService` answer the tap. `MainActivity` is the screen and everything the page asks the phone to do. |
| `app/src/test/` | The tap tests |
| `tools/dap.py` | Draws the dap: the logo, the icons and both animations, from one set of numbers |
| `tools/` | Also the screen and scan tests, pictures of every screen, the scripts that draw the covers and shortcut icons, and the offline build |
| `signing/` (ignored) | Your signing key |

## Colophon

Set in Archivo and Public Sans, in the design system behind [Small Tech](https://somehippie.github.io/small-tech-llc/)
and [Paolo Bonaccorsi Real Estate](https://somehippie.github.io/paolo-bonaccorsi-re/). Codes drawn by
[Project Nayuki's QR Code generator](https://www.nayuki.io/page/qr-code-generator-library). The Orb,
Mountain View, was photographed by Paolo Bonaccorsi, and the hills are the Mission Peak foothills. Designed, built and tested with [Claude](https://claude.com).

## License

Split by what it is. See [LICENSE](LICENSE).

| | |
|---|---|
| The code | **MIT.** Reuse freely. |
| The words, links and licence details in `cards.js`; the covers, marks and photographs in `assets/ui/img/` and `res/`; `docs/screens.png` | All rights reserved, Paolo Bonaccorsi. Swap in your own. |
| `qrcodegen.js` | MIT, Project Nayuki |
| Archivo and Public Sans, in `fonts.css` | SIL Open Font License. Both licences are in `assets/ui/licences/`. |
