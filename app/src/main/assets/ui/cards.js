/* The three cards, in the order they appear.
 *
 * Change the words and links here for a new build, or on the phone with Edit (no build needed).
 * The link is always added to the end of a text or email, and so is `licence` when a card has one,
 * so neither can be lost by editing the message.
 *
 * `name` is the headline. `second` goes right under it: your own name, when the headline is a company.
 * `line` says what you do. With a line break, the last line is set in full ink.
 * Keep `text` to plain punctuation ('  -  .  :). One curly quote or long dash switches the whole
 * message to a character set that holds 70 characters per SMS instead of 160.
 */
window.CARDS = [
  {
    id: "links",
    flavor: "pb",
    tab: "Linktree",
    name: "Paolo Bonaccorsi",
    line: "Strategist and builder across A&R, AI training, personal finance and real estate.",
    url: "https://linktr.ee/pbjelly",
    cover: "img/orb-wide.webp",
    mark: "img/orb-mark.webp",
    text: "Hi, it's Paolo Bonaccorsi. Good meeting you. Here's everything I do, in one place:",
    subject: "Paolo Bonaccorsi: good meeting you",
    email: "Hi,\n\nGood meeting you. Here's everything I do, in one place:",
    sign: "Paolo Bonaccorsi"
  },
  {
    id: "tech",
    flavor: "st",
    tab: "Small Tech",
    name: "Small Tech LLC",
    second: "Paolo Bonaccorsi",
    line: "Starting a project? Making a purchase?\nCall me first.",
    url: "https://somehippie.github.io/small-tech-llc/",
    cover: "img/orb.webp",
    mark: "img/wave-mark.svg",
    text: "Hi, it's Paolo Bonaccorsi from Small Tech. Good talking with you. The first call is free. Here's what I help with:",
    subject: "Small Tech: what I help with",
    email: "Hi,\n\nGood talking with you. The first call is free. Here's what I help with:",
    sign: "Paolo Bonaccorsi\nSmall Tech LLC"
  },
  {
    id: "homes",
    flavor: "re",
    tab: "Real estate",
    name: "Paolo Bonaccorsi",
    line: "Buying or selling in the Bay Area?\nStart with a free plan.",
    url: "https://somehippie.github.io/paolo-bonaccorsi-re/",
    cover: "img/hills.webp",
    mark: "img/hills-mark.webp",
    text: "Hi, it's Paolo Bonaccorsi, real estate salesperson in Fremont. Good talking with you. Buying or selling, start with a free plan:",
    subject: "Buying or selling: start with a free plan",
    email: "Hi,\n\nGood talking with you. Whether you're buying or selling, start here. The plan is free, with no obligation:",
    sign: "Paolo",
    licence: {
      holder: "Paolo Bonaccorsi",
      number: "CA DRE #02339106",
      broker: "American United Mortgage Corp",
      brokerNumber: "CA DRE #01864229"
    }
  }
];
