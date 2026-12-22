# Dapped Up

**Hand off your business card with an NFC dap.** Touch phones with someone you've just met, and your link comes
up on theirs. They install nothing.

![Two open hands swing in, clap and clasp: a dap](docs/dap.svg)

Your Android phone is the card. Hold it against their iPhone or Android phone and they get your site, your
Linktree, your portfolio, whatever you choose. The phones have dapped, so on your screen two hands do too. If a
tap won't do, they scan the code, or you text the card to the number they've just told you.

It's free and it comes blank, ready for [your own name and links](#make-it-yours). There's no tag or plastic
card to buy, no account and no subscription.

![Five screens side by side, all in one green theme. The first two are cards, each with a cover picture, a name, a line about the work, a large QR code, the web address, three tabs (Linktree, Small Tech, Real estate) and four buttons (Text, Email, QR code, Share): a personal card with a wide photograph of The Orb, a curving white pavilion, and a Small Tech LLC card with a closer one. The third is the real estate card, with its license block, just after a tap: a green panel across the top says "Dapped up. Real estate shared. If a banner shows, they tap it." beside a white hand and a green one clasped in a dap. The fourth is the text screen, with a mobile number typed in large figures, a message ready to edit, the license lines and link that will be added at the end, and an Open in Messages button. The fifth is what a client sees: one card full screen, with a photograph of green hills, a bigger code, the instruction "Point your camera at the code." and nothing about the other cards](docs/screens.png)

These are [the author's](https://linktr.ee/pbjelly) own cards, one for each side of his work. Yours get your
name, your pictures and your links.

- **Tap to hand it off.** Your phone answers like an NFC sticker. iPhones and phones on Android 17 show a banner
  to tap; older Android phones open the page straight away.
- **A code that scans.** The same link as a QR code on every card, or full screen at full brightness for
  someone across the table.
- **Text or email on the spot.** Type their number and your own messages app opens with the words and the
  link filled in. You press send.
- **Up to four cards.** One for each side of your work. Swipe between them; a client only ever sees the one you
  show them.
- **You can tell it worked.** A double buzz and two hands dapping, only once their phone has read the whole card.
- **Shares only when you mean it.** It answers a tap while it's open on screen and at no other time.
- **Private.** No internet permission, no account, no analytics. It doesn't keep the numbers you type.

## Make it yours

![Four screens side by side. First, a blank card that says "Your name. What you do, in a line or two." over an empty frame reading "Your code goes here once the card has a link", with one button, "Make this card yours". Second, a form with a link, a name, a title and a line about the work typed in, and a message that has written itself. Third, the finished card: Sam Rivera, Master electrician, with a large QR code. Fourth, a text ready to send: "Hi, it's Sam Rivera. Good meeting you. Here's my card:" with the link added at the end](docs/make-it-yours.png)

You need a GitHub account and an Android phone. GitHub does the building, so there's nothing to set up on a
computer.

1. **Copy it.** Press **Use this template** at the top of this page, then **Create a new repository**. If that
   button isn't there, press **Fork** instead, then open the **Actions** tab in your copy and turn workflows on.
2. **Put your links in.** In your copy, open
   [`app/src/main/assets/ui/cards/cards.js`](app/src/main/assets/ui/cards/cards.js), press the pencil, fill in
   your link, your name and what you do, and commit. Or skip this step and do it on the phone.
3. **Install it.** GitHub builds your app in about three minutes. On your phone, sign in to github.com, open your
   copy, then **Actions**, then the newest run. **Dapped-Up.apk** is at the bottom. Download it and open it; the
   first time, Android asks you to allow installs from your browser.

If something in `cards.js` needs fixing, the run says what, in plain words, and on which line.

After that you can change any link or wording on the phone with **Edit**, and fill in more cards there too.

### What a card can hold

```js
{
  id: "work",
  url: "https://rivera-electric.example",
  tab: "Work",                                     // what you call it. Only you see this
  name: "Rivera Electric",
  second: "Sam Rivera",
  line: "Power out? Adding a charger?\nCall me first.",
  cover: "img/van.jpg",                            // your picture, in the img folder next to cards.js
  license: "CSLB #000000"
}
```

Only `url` and `name` are required. Without a message of your own, a text says "Hi, it's Rivera Electric. Good
meeting you. Here's my card:" and then the link.

| You can add | For |
|---|---|
| `cover` | A picture. It's cropped to a wide strip, and about 1,600 pixels across is plenty. |
| `text`, `subject`, `email`, `sign` | Your own words for the text and the email. |
| `license` | A number your trade has to show on every ad, as real estate does in California. It's on the card and in every message, and editing a message can't remove it. For two, use a list: `[{ label: "Salesperson", name: "Sam Rivera", number: "DRE #00000000" }, ...]` |
| `mark` | A square picture for small places, when the cover doesn't crop well. |
| `type` | `"wide"` or `"public"`, for a different typeface. |

Colors, for the whole app, are in `app/src/main/assets/ui/design/tokens.css`.

### Have your page dap them back

A tap can only hand over a link. Their phone shows its own plain banner for it, and nothing you do changes that.
But when the link is your own website, the page can play the dap as it opens. Put
[`web/dapped-up.js`](web/dapped-up.js) on your site, add this to the page, and give the card `dap: true`:

```html
<script src="dapped-up.js" defer></script>
```

Two hands dap across the top for about two seconds, and then they have your page. Only people who arrive by tap
see it. A page you can't add a script to, like a Linktree, opens as it always does.

### Updating it later

GitHub signs each build with a new throwaway key, and Android won't install one over another. Remove the old app
first, or [build with your own key](#build-it-yourself). Removing it also removes what you changed with **Edit**,
so put anything you want to keep in `cards.js`.

## Use

| To | Do this |
|---|---|
| Share by tap | Open the app and hold the phones together. iPhone: its top edge on the back of your phone. Android: back to back. **Help** shows where. |
| Share by code | It's on the card. **QR code** fills the screen with it, hides everything else and turns the brightness up. |
| Text or email someone new | **Text** or **Email**, then type the number or address. |
| Switch cards | Swipe, or press a tab. |
| Add or change a card | **Edit**. |
| Open the page yourself | Press the address under the code. |
| Get to a card faster | Hold down the app's icon and pick one, or drag it out to make its own icon. There's a quick settings tile too, under **Help**. |

You need a phone with NFC and Android 8 or later; without NFC, everything but the tap still works. The other
person needs an iPhone XS or newer, or an Android phone with NFC switched on, awake and unlocked. Anyone else
can scan the code.

## Limitations

- **Android only, on your side.** Apple keeps this kind of NFC for approved partners. iPhones are fine on the
  receiving end.
- **The tap needs both phones to cooperate.** Theirs has to be awake and unlocked, with the camera closed
  on an iPhone, and a thick case can block it. That's why the code is always on screen.
- **Tried by hand on a Pixel with an iPhone.** Android to Android is built and tested in code but hasn't
  been tried on two real phones yet. If you do, please open an issue and say how it went.
- **It shares a link, not a contact.** iPhones only open links from a tap without an app, so a link is
  what works with everyone.
- **Android is adding a step for apps from outside a store.** Google is
  [rolling it out worldwide](https://developer.android.com/blog/posts/android-developer-verification-2027) from
  January 2027. Once it reaches your phone, you
  [switch on apps from unverified developers](https://support.google.com/android/answer/17588095) one time and
  wait a day.

## Build it yourself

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
`app/build.gradle.kts` for each build you install over an older one. If you'll publish it anywhere, give it your
own `applicationId` there too.

To see your cards without a phone, open `app/src/main/assets/ui/index.html` in a browser. If your machine can't
reach Google's servers, `tools/offline-build/build.sh` builds the same app from Ubuntu's own packages.

## The name

A dap is the handshake where you clap, wrap and hook thumbs. It
[began among Black soldiers in the Vietnam War](https://nmaahc.si.edu/explore/stories/giving-dap) as a sign
of solidarity, and the word is often explained as "dignity and pride". Here it's what it has become for a
lot of people since: how you greet a friend, in a suit or out of one.

## How it's designed

It's built for one moment: two people talking, one phone out, any light, about ten seconds before the
conversation moves on. So it's ready the moment it opens, it can't share the wrong card, and it never claims more
than happened: the hands dap only when their phone has read the card, and nothing says "sent".
[DESIGN.md](DESIGN.md) has the rules and which test holds each one.

```bash
./gradlew testDebugUnitTest                                          # plays the other phone and reads each card
node tools/check-cards.mjs                                           # are your cards filled in right?
node tools/ui-test.mjs                                               # every screen, size, theme and text size
node tools/shots.mjs shots && python tools/scan-test.py shots        # do your codes scan?
```

- **The tap:** 8 tests read each card the way iPhones and Android phones do, in different chunk sizes, and
  check that "shared" fires once and only after the last byte. They check the conversation, not the radio.
- **The screens:** about 1,800 checks in Chrome on four screen sizes, in both themes and at up to 200%
  text: what each button asks the phone to do, 48px targets, 4.5:1 contrast, names for screen readers,
  nothing cut off, a stranger's first minute with a blank card, and that the dap never covers the code.
- **The codes:** each card, photographed in 10 conditions (tilt, distance, a dim room, sun, glare, a shaky hand, a
  thumb over a corner) and read by two different decoders.

| Path | What's in it |
|---|---|
| `app/src/main/assets/ui/cards/` | **Yours:** the words, links and pictures |
| `app/src/main/assets/ui/` | Everything else you see. It's a web page inside the app, so most changes need no Android knowledge. |
| `app/src/main/java/` | `Type4Tag`, `NdefUri` and `CardService` answer the tap. `MainActivity` is the screen and everything the page asks the phone to do. |
| `web/dapped-up.js` | For your own website: plays the dap when somebody arrives by tap |
| `tools/` | `dap.py` draws the logo, the icons and the animations; `covers.py` draws the blank cards' covers. The tests and the offline build are here too. |
| `signing/` (ignored) | Your signing key |

The author's own copy is the [`paolo` branch](https://github.com/somehippie/dapped-up/tree/paolo): the same app
with a different `cards` folder.

## Credits and license

[Apache 2.0](LICENSE): use it, change it, share it or sell it. If you pass on your own version, include the
[LICENSE](LICENSE) and the [NOTICE](NOTICE), which credits Paolo Bonaccorsi, and say in any code file you changed
that you changed it. The app you build already carries both, and filling in your own cards doesn't count as a
change. The last line of **Help** credits Paolo too; please leave it in.

The exceptions are the author's own cards and pictures, the fonts (Archivo and Public Sans, SIL Open Font
License) and [Project Nayuki's QR Code generator](https://www.nayuki.io/page/qr-code-generator-library) (MIT).
[RIGHTS.md](RIGHTS.md) lists them.

Made by [Paolo Bonaccorsi](https://linktr.ee/pbjelly), and designed, built and tested with
[Claude](https://claude.com).
