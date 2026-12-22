# Design rules

What to keep true when changing Dapped Up. One look for every card: paper, ink and one green.

The moment it's for: two people talking, one phone, about ten seconds, any light. Everything below
follows from that.

| Rule | In practice | Checked by |
|---|---|---|
| Open means ready | No start button and no mode to switch on. The tap, the code and the send buttons all work from the first screen. | `ui-test` |
| Never share the wrong card | The centered card is the live one. Only a finger can change it, never a resize, the keyboard or a scroll the app made. | `ui-test` |
| Never share an empty card | A card without a link can't be tapped, scanned or sent, and none of its placeholder words outlive it. It says what to do first. | `ui-test`, `check-cards` |
| Look up, press down | What people look at is on top. Everything you press during a conversation is in the bottom third. Every control is 48px or taller. | `ui-test` |
| Two audiences, two views | Your view has controls. Theirs has one card, one code and one instruction, and never names the other cards. | `ui-test` |
| A card names a person | The headline can be a company, with your own name under it, because you're who they met. | by eye |
| One look for the whole app | Colors, buttons and tabs never change from card to card. | `ui-test` |
| A card hints at the page it opens | Same headline and a picture from the page, so it feels expected. | by eye |
| Say where it goes | The plain address is printed under the code. No shorteners, no tracking links. On your own view it opens the page. | `ui-test` |
| The code comes first | Near-black on white in both themes, four clear squares on every side, nothing drawn on it, whole pixels per square. | `ui-test`, `scan-test` |
| Confirm with touch, motion and words | A double buzz, two hands dapping and the name of the card, only after the other phone has read the last byte. Then say what happens next. It stays six seconds, because you're looking at their phone first. | `TapTest`, `ui-test` |
| The dap never gets in the way | It covers the top of the screen and never the code, and it can't be pressed. On somebody's website it's gone in two and a half seconds, and only people who tapped see it. | `ui-test` |
| Never claim more than happened | The dap means read. The one in Help says it's an example. Texts and emails open ready to send, and nothing says "Sent". | `ui-test` |
| Say who made it, once | "Dapped Up by Paolo Bonaccorsi" is the last line of Help and opens the project. It's never on a card, or anywhere a client looks. | `ui-test` |
| A license travels with the card | On screen, in the full-screen view, and in every text, email and share. Never under 14px, never cut off. | `ui-test` |
| Explain what to do, not what went wrong | "US numbers have 10 digits. This one has 9." | `ui-test` |
| Readable for everyone | Text at 4.5:1 or better, works at 200% text size, labels for screen readers, motion off when asked. | `ui-test` |

## House style

- No shadows and no gradients. Depth comes from stepping `paper`, `surface`, `surface-2`.
- Radius says what a thing is: 0 for records, 3px for things you press, 6px for containers, round for knobs only.
- Sentence case. Words instead of icons. Buttons say exactly what happens.
- One big motion, the dap, and one small one, the bar that marks the live card. Both answer something a
  person did.
- Green is the one color. The covers bring any others.

## The dap

Two right hands clasped, and the arms make an up arrow. `tools/dap.py` draws the logo, the icons and the
animation from one set of numbers, so change it there and nothing can drift apart. `tools/covers.py` draws
the blank cards' covers from the same shapes.

- **Yours carries the likeness.** It has a wrist, stepped fingertips and a thumb you can see.
- **Theirs stays plain.** Four rounded bars fold over the top, kept short because a closed grip hides most of a
  finger, and just the tip of the thumb hooks over beside yours. Drawn in full, it crowded the picture.
- **Their four fingers span a little less than your hand.** At the same width they look wider, because they're
  in front and in bars.
- **The arms are nearly as wide as the hands.** Thinner ones look frail.
- **Two people, two colors.** Yours is the plain one, theirs is the app's green, the same by day and by night.
  Never skin tones: it's anyone.
- **The beats:** open hands swing in, clap at 110 ms, clasp by 240, one short pull, done at 530. Quick enough
  to go with the double buzz.
- **The gaps are part of the drawing.** They're what makes it read in one color on a themed icon and at 24
  pixels in quick settings.
- The hands need 3:1 or better on the panel behind them. The `dap` tokens hold their colors.

It's a greeting with a history, credited in the README. Keep it a greeting: no slang in the messages people
receive, and nothing that makes a joke of it.

## Two bends, on purpose

- 48px touch targets, not the web's usual 44px. That's Android's minimum.
- The full-screen card stays light in dark mode. A camera exposes a light screen better than a white
  square on black.

## Wording

Client-facing words avoid "NFC" and "tag". The only place "NFC" appears is the switch-it-on message,
because that's what Android's setting is called. The full-screen card says one thing, "Point your camera
at the code.": by the time it's up, the tap has been tried or skipped.

Buttons that sit side by side mustn't look alike. "Show" beside "Share" did, so it's "QR code".

Text messages use plain punctuation only. One curly quote or long dash cuts an SMS from 160 characters
to 70. The link goes last, alone on its line, where Messages turns it into a preview. The first words say who
it's from, because a stranger's number is easy to ignore.
