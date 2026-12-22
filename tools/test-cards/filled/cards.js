/* Made-up cards for the tests, so your own can say anything. Between them they use everything a card can have. */
window.CARDS = [
  { // the least a card needs, and a line about as long as fits
    id: "links",
    url: "example.com/samrivera",
    tab: "Links",
    name: "Sam Rivera",
    line: "Cabinetmaker and teacher: kitchens, built-ins, weekend classes and the odd boat.",
    cover: "img/plain.svg"
  },
  { // a company in the headline, a wide typeface, a mark, and a page that plays the dap
    id: "shop",
    dap: true,
    url: "https://rivera-cabinets.example.com/start/",
    tab: "Workshop",
    type: "wide",
    name: "Rivera Cabinets",
    second: "Sam Rivera",
    line: "Planning a kitchen? Moving in?\nCall me first.",
    cover: "img/plain.svg",
    mark: "img/plain.svg",
    text: "Hi, it's Sam Rivera from Rivera Cabinets. Good talking with you. The first visit is free. Here's what I build:",
    subject: "Rivera Cabinets: what I build",
    email: "Hi,\n\nGood talking with you. The first visit is free. Here's what I build:",
    sign: "Sam Rivera\nRivera Cabinets"
  },
  { // two licenses, which is the most a small screen has to hold
    id: "homes",
    url: "https://homes.example.com/sam-rivera-real-estate/",
    tab: "Real estate",
    type: "public",
    name: "Sam Rivera",
    line: "Buying or selling around here?\nStart with a free plan.",
    cover: "img/plain.svg",
    text: "Hi, it's Sam Rivera, real estate salesperson in Exampleton. Good talking with you. Buying or selling, start with a free plan:",
    subject: "Buying or selling: start with a free plan",
    email: "Hi,\n\nGood talking with you. Whether you're buying or selling, start here. The plan is free, with no obligation:",
    sign: "Sam",
    license: [
      { label: "Salesperson", name: "Sam Rivera", number: "CA DRE #00000001" },
      { label: "Responsible broker", name: "Example American Homes Corp", number: "CA DRE #00000002" }
    ]
  }
];
