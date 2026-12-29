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

  // Days the schedule is already shown for, ahead of their midnight unlock.
  openDays: ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"],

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

  // Shown in the Tickets sheet, under Good to know
  baggageNote: "One 23 kg checked bag. No free carry-on.",

  // Documents and shortcuts for the Tickets sheet. Each row shows its detail.
  // Web links open in a new tab; app links such as Apple Wallet's shoebox:// hand off.
  // Leave a url empty to hide that row; add the PDF pass when you have it.
  tickets: [
    {
      label: "WestJet",
      detail: "Check in and see boarding passes",
      url: "https://www.westjet.com/en-ca/manage.html"
    },
    {
      label: "Apple Wallet",
      detail: "Open your boarding passes in Wallet",
      url: "shoebox://"
    },
    {
      label: "Full ticket",
      detail: "PDF with every flight",
      url: ""
    }
  ],

  // Forecast locations. Plans default to the Las Vegas Strip.
  weatherPlaces: {
    vegas: { label: "Las Vegas", lat: 36.1125, lng: -115.1722, offset: "-08:00" },
    calgary: { label: "Calgary", lat: 51.0447, lng: -114.0719, offset: "-06:00" },
    yyc: { label: "YYC", lat: 51.1139, lng: -114.0203, offset: "-06:00" },
    yeg: { label: "YEG", lat: 53.3097, lng: -113.5797, offset: "-06:00" },
    las: { label: "LAS", lat: 36.0840, lng: -115.1537, offset: "-08:00" }
  },

  // Itinerary: one card per day, in date order.
  //   date:  "2026-12-27"  the day in Las Vegas time; the card unlocks at 12:00 am that day.
  //   title: the day's heading, shown on its card.
  //   rows:  what happens that day, in the order you write them.
  //     when:   the time label on the left, e.g. "14:10 Calgary". Leave it out for a row with no time.
  //     title:  what it is, e.g. "WestJet: Calgary to Edmonton".
  //     detail: one small line under the title, e.g. "Arrives Edmonton 15:15".
  //     mapUrl: optional Google Maps pin link shown in Plans.
  //     weatherPlace: optional key from weatherPlaces; defaults to "vegas".
  //     arrivalWeatherPlace: optional second location for flights, forecast at untilAt.
  //     at:     the exact moment with its UTC offset, e.g. "2026-12-27T14:10:00-06:00".
  //             Only rows with "at" feed "Next plan" and its countdown; any row may have one.
  //     ticket: optional, e.g. { label: "Trip.com tickets", url: "https://..." }.
  //             Ticketed rows appear in the Tickets sheet under Flights, and the
  //             link also shows in the plan sheet when the row is opened.
  //             An empty url shows no link.
  //     flight: optional, the clean card for a ticketed flight in the Tickets sheet.
  //             Keep airline, number, from and to in step with the title and when.
  //             Times come from at and untilAt; note is for a terminal detail.
  //     ticketNote: optional, true to also show this row under Good to know
  //             in the Tickets sheet (airport arrival, check-in opening).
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
          when: "Morning Calgary",
          title: "Pack, breakfast, then leave for YYC",
          detail: "Arrive at the airport by 11:10",
          weatherPlace: "calgary"
        },
        {
          at: "2026-12-27T11:10:00-06:00",
          when: "11:10 Calgary",
          title: "Arrive at YYC",
          detail: "3 hours before WS 178",
          weatherPlace: "yyc",
          ticketNote: true,
          untilAt: "2026-12-27T14:10:00-06:00"
        },
        {
          at: "2026-12-27T14:10:00-06:00",
          when: "14:10 Calgary",
          title: "WestJet WS 178: Calgary to Edmonton",
          detail: "Arrives Edmonton 15:15",
          flight: { airline: "WestJet", number: "WS 178", from: "Calgary", to: "Edmonton" },
          weatherPlace: "yyc",
          arrivalWeatherPlace: "yeg",
          ticket: { label: "Trip.com tickets", url: "" },
          untilAt: "2026-12-27T15:15:00-06:00"
        },
        {
          at: "2026-12-27T15:15:00-06:00",
          when: "15:15 Edmonton",
          title: "Layover in Edmonton",
          detail: "1h 45m until WS 1472 leaves at 17:00 · eat here",
          weatherPlace: "yeg",
          untilAt: "2026-12-27T17:00:00-06:00"
        },
        {
          at: "2026-12-27T17:00:00-06:00",
          when: "17:00 Edmonton",
          title: "WestJet WS 1472: Edmonton to Las Vegas",
          detail: "Arrives Las Vegas 18:15, Terminal 3",
          flight: { airline: "WestJet", number: "WS 1472", from: "Edmonton", to: "Las Vegas", note: "Arrives at Terminal 3" },
          weatherPlace: "yeg",
          arrivalWeatherPlace: "las",
          ticket: { label: "Trip.com tickets", url: "" },
          untilAt: "2026-12-27T18:15:00-08:00"
        },
        {
          at: "2026-12-27T19:15:00-08:00",
          when: "19:15 Las Vegas",
          title: "Rideshare to Paris Las Vegas and check in",
          detail: "Credit card (not debit) and government ID · resort fee $54.95 a night",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Paris+Las+Vegas+3655+Las+Vegas+Blvd+S",
          untilAt: "2026-12-27T20:00:00-08:00"
        },
        {
          when: "Evening",
          title: "Dinner delivered to the room"
        },
        {
          when: "Late evening",
          title: "Photo spot: Eiffel Tower replica, lit up at night",
          detail: "From the sidewalk outside the hotel",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Eiffel+Tower+Replica+Paris+Las+Vegas+3655+Las+Vegas+Blvd+S"
        }
      ]
    },
    {
      date: "2026-12-28",
      title: "[PLACEHOLDER: day title]",
      rows: [
        {
          at: "2026-12-28T09:00:00-08:00",
          when: "09:00 Las Vegas",
          title: "Breakfast at Earl of Sandwich",
          detail: "Miracle Mile Shops, Planet Hollywood · about $20 USD for two",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Earl+of+Sandwich+Miracle+Mile+Shops+3663+Las+Vegas+Blvd+S",
          untilAt: "2026-12-28T09:45:00-08:00"
        },
        {
          at: "2026-12-28T09:45:00-08:00",
          when: "09:45 Las Vegas",
          title: "Coffee walk: Bellagio cafe by the pool",
          untilAt: "2026-12-28T10:00:00-08:00"
        },
        {
          at: "2026-12-28T10:00:00-08:00",
          when: "10:00 Las Vegas",
          title: "Bellagio Conservatory: Postcards from Christmas",
          detail: "The holiday display · free · photo spot",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Bellagio+Conservatory+3600+Las+Vegas+Blvd+S",
          untilAt: "2026-12-28T11:30:00-08:00"
        },
        {
          when: "Morning",
          title: "Photo spot: Bellagio lobby glass flower ceiling",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Bellagio+Hotel+Lobby+Glass+Flower+Ceiling+3600+Las+Vegas+Blvd+S"
        },
        {
          when: "Afternoon",
          title: "Lunch"
        },
        {
          when: "Afternoon",
          title: "Rideshare to The Venetian and The Palazzo",
          detail: "Indoor walk, then rideshare back",
          mapUrl: "https://www.google.com/maps/dir/?api=1&origin=The+Venetian+Resort+Las+Vegas&destination=The+Palazzo+Las+Vegas&travelmode=walking"
        },
        {
          when: "Afternoon",
          title: "Photo spot: painted sky canal",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Grand+Canal+Shoppes+The+Venetian+Las+Vegas"
        },
        {
          when: "Evening",
          title: "Dinner"
        },
        {
          when: "Late evening",
          title: "Bellagio fountains",
          detail: "View and photo spot",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Fountains+of+Bellagio+3600+Las+Vegas+Blvd+S"
        }
      ]
    },
    {
      date: "2026-12-29",
      title: "[PLACEHOLDER: day title]",
      rows: [
        {
          when: "Morning",
          title: "Coffee"
        },
        {
          when: "Morning",
          title: "Rideshare to the Wynn and Encore holiday displays",
          detail: "Photo spot",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Wynn+Las+Vegas+3131+Las+Vegas+Blvd+S"
        },
        {
          when: "Afternoon",
          title: "Lunch"
        },
        {
          when: "Afternoon",
          title: "Rest at the hotel"
        },
        {
          at: "2026-12-29T16:45:00-08:00",
          when: "16:45 Las Vegas",
          title: "WestJet check-in opens",
          detail: "For WS 1091 home, departing Dec 30",
          ticketNote: true
        },
        {
          when: "Evening",
          title: "Dinner"
        },
        {
          when: "Evening",
          title: "Rideshare to the Fremont Street Experience light show",
          detail: "Photo spot",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Fremont+Street+Experience+Las+Vegas"
        },
        {
          when: "Late evening",
          title: "Rideshare back to the hotel"
        }
      ]
    },
    {
      date: "2026-12-30",
      title: "Departure",
      rows: [
        {
          when: "Morning",
          title: "Slow breakfast and last coffee walk"
        },
        {
          when: "Morning",
          title: "Photo spot: hotel lobby and Eiffel Tower base",
          mapUrl: "https://www.google.com/maps/search/?api=1&query=Eiffel+Tower+Replica+Paris+Las+Vegas+3655+Las+Vegas+Blvd+S"
        },
        {
          at: "2026-12-30T11:00:00-08:00",
          when: "11:00 Las Vegas",
          title: "Check out of Paris",
          detail: "Bags held at the bell desk",
          untilAt: "2026-12-30T13:15:00-08:00"
        },
        {
          at: "2026-12-30T13:15:00-08:00",
          when: "13:15 Las Vegas",
          title: "Leave for the airport",
          detail: "Pick up bags at the bell desk first",
          weatherPlace: "las",
          untilAt: "2026-12-30T16:45:00-08:00"
        },
        {
          at: "2026-12-30T16:45:00-08:00",
          when: "16:45 Las Vegas",
          title: "WestJet WS 1091: Las Vegas to Calgary",
          detail: "From Terminal 3 · arrives Calgary 21:45",
          flight: { airline: "WestJet", number: "WS 1091", from: "Las Vegas", to: "Calgary", note: "Departs from Terminal 3" },
          weatherPlace: "las",
          arrivalWeatherPlace: "yyc",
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
