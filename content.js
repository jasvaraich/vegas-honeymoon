/*
 * ALL OF THE APP'S CONTENT LIVES IN THIS FILE.
 *
 * Anything in [PLACEHOLDER ...] is still to be filled in by you.
 *
 * Times: every time carries its own UTC offset, so countdowns are exact.
 *   Las Vegas (Pacific, December): -08:00
 *   Calgary / Edmonton (Alberta): -06:00, Alberta's new time, which stays all
 *   year with no fall-back in November.
 *   The flights agree: 1h05 Calgary to Edmonton, 3h15 Edmonton to Las Vegas,
 *   3h Las Vegas to Calgary.
 *
 * Unlocks happen at 12:00 am Las Vegas time on each date.
 */
window.CONTENT = {
  senderName: "Jasdeep",
  wifeName: "Prabhjot",

  // Las Vegas (Pacific) offset in December
  vegasOffset: "-08:00",

  opening:
    "You always wanted to see America. I wanted to be next to you when you did.",

  destination: {
    city: "Las Vegas",
    dates: "Dec 27 to 30, 2026",
    hotel: "Paris Las Vegas",
    address: "3655 South Las Vegas Boulevard, Las Vegas, NV",
    // Hotel page, from the Expedia share link. It opens the page for Dec 9-10,
    // not our stay dates, so use it for hotel details, not the booking.
    hotelUrl: "https://www.expedia.ca/Las-Vegas-Hotels-Paris-Las-Vegas-Resort-Casino.h200710.Hotel-Information",
    // Coordinates for the Apple Maps button
    lat: 36.1125,
    lng: -115.1722
  },

  // Shown on Right Now, under the flights
  baggageNote: "One 23 kg checked bag. No free carry-on.",

  // Tickets card on Right Now. Each row opens in a new tab.
  // Leave a url empty to hide that row; add the PDF or Apple Wallet pass when you have it.
  tickets: [
    {
      label: "WestJet",
      detail: "Check in and see boarding passes",
      url: "https://www.westjet.com/en-ca/manage.html"
    },
    {
      label: "Apple Wallet",
      detail: "Boarding pass, after check-in",
      url: ""
    },
    {
      label: "Full ticket",
      detail: "PDF with every flight",
      url: ""
    }
  ],

  // Itinerary: one card per day, in date order.
  //   date:  "2026-12-27"  the day in Las Vegas time; the card unlocks at 12:00 am that day.
  //   title: the day's heading, shown on its card.
  //   rows:  what happens that day, in the order you write them.
  //     when:   the time label on the left, e.g. "14:10 Calgary". Leave it out for a row with no time.
  //     title:  what it is, e.g. "WestJet: Calgary to Edmonton".
  //     detail: one small line under the title, e.g. "Arrives Edmonton 15:15".
  //     at:     the exact moment with its UTC offset, e.g. "2026-12-27T14:10:00-06:00".
  //             Only rows with "at" feed "Next plan" and its countdown; any row may have one.
  //     ticket: optional, e.g. { label: "Trip.com tickets", url: "https://..." }.
  //             It shows as a link under the row while it is her next plan.
  //             An empty url shows no link.
  //     untilAt: optional, when the row ends, e.g. "2026-12-27T15:15:00-06:00".
  //             "Now" keeps showing the row as happening until then. Without it,
  //             a row lasts until the next row starts, and the last row of all
  //             until midnight at the end of its day.
  // Keep the rows in time order, and keep "at" in step with any time you change.
  days: [
    {
      date: "2026-12-27",
      title: "Arrival",
      rows: [
        {
          at: "2026-12-27T14:10:00-06:00",
          when: "14:10 Calgary",
          title: "WestJet WS 178: Calgary to Edmonton",
          detail: "Arrives Edmonton 15:15",
          ticket: { label: "Trip.com tickets", url: "" },
          untilAt: "2026-12-27T15:15:00-06:00"
        },
        {
          at: "2026-12-27T15:15:00-06:00",
          when: "15:15 Edmonton",
          title: "Layover in Edmonton",
          detail: "1h 45m until WS 1472 leaves at 17:00",
          untilAt: "2026-12-27T17:00:00-06:00"
        },
        {
          at: "2026-12-27T17:00:00-06:00",
          when: "17:00 Edmonton",
          title: "WestJet WS 1472: Edmonton to Las Vegas",
          detail: "Arrives Las Vegas 18:15, Terminal 3",
          ticket: { label: "Trip.com tickets", url: "" },
          untilAt: "2026-12-27T18:15:00-08:00"
        },
        { title: "[PLACEHOLDER: Las Vegas evening plan]" }
      ]
    },
    {
      date: "2026-12-28",
      title: "[PLACEHOLDER: day title]",
      rows: [{ title: "[PLACEHOLDER: Dec 28 itinerary row]" }]
    },
    {
      date: "2026-12-29",
      title: "[PLACEHOLDER: day title]",
      rows: [
        {
          at: "2026-12-29T16:45:00-08:00",
          when: "16:45 Las Vegas",
          title: "WestJet check-in opens",
          detail: "For WS 1091 home, departing Dec 30"
        },
        { title: "[PLACEHOLDER: Dec 29 itinerary row]" }
      ]
    },
    {
      date: "2026-12-30",
      title: "Departure",
      rows: [
        {
          at: "2026-12-30T16:45:00-08:00",
          when: "16:45 Las Vegas",
          title: "WestJet WS 1091: Las Vegas to Calgary",
          detail: "From Terminal 3 · arrives Calgary 21:45",
          ticket: { label: "Trip.com tickets", url: "" },
          untilAt: "2026-12-30T21:45:00-06:00"
        }
      ]
    }
  ],

  // Passport stamps. Each one unlocks at its time (Las Vegas time) and is collected by press and hold.
  stamps: [
    {
      id: "landing",
      title: "First US landing",
      unlockAt: "2026-12-27T18:15:00-08:00"
    },
    {
      id: "first-night",
      title: "First Vegas night",
      unlockAt: "2026-12-27T23:00:00-08:00"
    },
    {
      id: "strip-walk",
      title: "First Strip walk",
      unlockAt: "2026-12-28T00:00:00-08:00"
    }
  ],

  // Date dice: one to six mini-adventures, one for each die face.
  // The die lands on the chosen adventure's number.
  dice: [
    "[PLACEHOLDER: mini-adventure 1]",
    "[PLACEHOLDER: mini-adventure 2]",
    "[PLACEHOLDER: mini-adventure 3]",
    "[PLACEHOLDER: mini-adventure 4]"
  ],

  // Shared iCloud album. Leave url empty until you have the link.
  album: {
    url: "",
    label: "Our shared album"
  },

  // One sweet prompt per day, keyed by Las Vegas date
  prompts: {
    "2026-12-27": "What was the first thing you noticed when the lights came into view?",
    "2026-12-28": "What is one moment from today you want to keep?",
    "2026-12-29": "What made you laugh the hardest today?",
    "2026-12-30": "What do you hope we carry home from this trip?"
  },

  // Bubu & Dudu pictures. Each screen shows the pictures listed for it, in order.
  // To add more: save a picture in assets/, then add a line like the ones below.
  //   src:  "assets/your-picture.png"
  //   alt:  a short description for her screen reader
  //   size: "large" (200px), "medium" (160px) or "small" (110px)
  guides: {
    envelope: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "large" }],
    now: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "medium" }],
    scratch: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "small" }],
    firsts: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "small" }],
    dice: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "small" }],
    memories: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "small" }],
    letter: [{ src: "assets/bubu-dudu.png", alt: "Bubu and Dudu sharing cookies", size: "small" }]
  },

  // Final letter from me. Unlocks at 12:00 am Las Vegas time on Dec 30.
  letter: {
    unlockAt: "2026-12-30T00:00:00-08:00",
    title: "For Prabhjot",
    paragraphs: [
      "[PLACEHOLDER: first paragraph of your letter]",
      "[PLACEHOLDER: second paragraph of your letter]"
    ],
    signature: "Jasdeep"
  }
};
