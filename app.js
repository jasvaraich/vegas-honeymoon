/* Our American trip: envelope, scratch card and the app screens.
 * All content comes from content.js. All dates are judged in Las Vegas time. */
(function () {
  'use strict';

  var C = window.CONTENT;
  // Preview mode: ?preview=1, #preview, or four quick taps on the header line.
  // The tap trigger survives hosts that drop the query and the hash.
  var PREVIEW_FLAG = 'america.previewOn';
  var OLD_PREVIEW_FLAG = 'honeymoon.previewOn';
  function flagOn() {
    try {
      return localStorage.getItem(PREVIEW_FLAG) === '1' ||
        localStorage.getItem(OLD_PREVIEW_FLAG) === '1';
    } catch (e) { return false; }
  }
  var PREVIEW = new URLSearchParams(window.location.search).get('preview') === '1' ||
    window.location.hash === '#preview' || flagOn();
  var STORE_KEY = PREVIEW ? 'america.preview.v1' : 'america.v1';
  // Old key from before the rename, read so her saved progress carries over.
  var OLD_STORE_KEY = PREVIEW ? 'honeymoon.preview.v1' : 'honeymoon.v1';
  var HOLD_MS = 1200;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var partsFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  var longFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
  var shortFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  var stampFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });

  var state = load();
  var activeTab = 'now';
  var lastDay = '';
  var holding = null;
  var rollTimer = null;
  var canvas = null, ctx = null, dpr = 1;
  var drawing = false, lastPt = null;

  /* ---------- helpers ---------- */

  function $(sel) { return document.querySelector(sel); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  // Anything still in [PLACEHOLDER ...] is hidden from her until filled in.
  function isPlaceholder(s) {
    return typeof s === 'string' && s.indexOf('[PLACEHOLDER') === 0;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function art(id, cls) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', cls || 'art');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function defaults() {
    return { envelopeOpened: false, scratched: false, stamps: {}, simNow: null };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY) || localStorage.getItem(OLD_STORE_KEY);
      return Object.assign(defaults(), JSON.parse(raw) || {});
    } catch (e) {
      return defaults();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      localStorage.removeItem(OLD_STORE_KEY);
    } catch (e) { /* storage blocked */ }
  }

  /* ---------- time (Las Vegas) ---------- */

  function now() {
    return PREVIEW && state.simNow ? state.simNow : Date.now();
  }

  function partsOf(ms) {
    var out = {};
    partsFmt.formatToParts(new Date(ms)).forEach(function (p) { out[p.type] = p.value; });
    return out;
  }

  function vegasDay(ms) {
    var p = partsOf(ms);
    return p.year + '-' + p.month + '-' + p.day;
  }

  function dayOpen(date, ms) {
    if ((C.openDays || []).indexOf(date) !== -1) return true;
    return vegasDay(ms) >= date;
  }

  function fmtLong(date) {
    return longFmt.format(new Date(date + 'T12:00:00Z'));
  }

  // Noon UTC keeps a bare date on its own calendar day, the way fmtLong does.
  function fmtShort(date) {
    return shortFmt.format(new Date(date + 'T12:00:00Z'));
  }

  function fmtStamp(iso) {
    return stampFmt.format(new Date(Date.parse(iso)));
  }

  function allRows() {
    var out = [];
    C.days.forEach(function (day) {
      day.rows.forEach(function (r) {
        if (r.at) out.push({ at: r.at, when: r.when, title: r.title, detail: r.detail, ticket: r.ticket, flight: r.flight, ticketNote: r.ticketNote, untilAt: r.untilAt, weatherPlace: r.weatherPlace, arrivalWeatherPlace: r.arrivalWeatherPlace, mapUrl: r.mapUrl, day: day });
      });
    });
    return out.sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
  }

  /* ---------- Right Now ---------- */

  // A row runs until its own untilAt, else until the next plan starts,
  // and the last row of all until midnight at the end of its day.
  function planEnd(row, i, rows) {
    if (row.untilAt) return Date.parse(row.untilAt);
    if (rows[i + 1]) return Date.parse(rows[i + 1].at);
    return Date.parse(row.day.date + 'T23:59:59' + C.vegasOffset);
  }

  // The three rows the Now tab shows: the one just before, the one happening
  // now, and the one after.
  function livePlans(t, rowsIn) {
    var rows = rowsIn || allRows();
    var out = { last: null, current: null, next: null, done: false };
    var i;
    for (i = 0; i < rows.length; i++) {
      if (Date.parse(rows[i].at) > t) { out.next = rows[i]; break; }
      var end = planEnd(rows[i], i, rows);
      if (t < end) {
        out.current = rows[i];
        out.current.startsAt = Date.parse(rows[i].at);
        out.current.endsAt = end;
        break;
      }
    }
    if (i === rows.length) out.done = rows.length > 0;
    if (i > 0) out.last = rows[i - 1];
    return out;
  }

  var liveSig = '';
  var liveClocks = [];
  var liveBar = null;
  var liveRows = [];

  function rowKey(r) { return r ? r.at + '|' + r.title : ''; }

  // Rows for one Las Vegas day, timed ones only: these are what the list and
  // the sheet can show, because only a timed row can be judged as happening.
  function dayRows(date) {
    var day = null;
    C.days.forEach(function (d) { if (d.date === date) day = d; });
    if (!day) return [];
    return day.rows.filter(function (r) { return r.at && !isPlaceholder(r.title); })
      .map(function (r) {
        return {
          at: r.at, when: r.when, title: r.title, detail: r.detail, ticket: r.ticket,
          untilAt: r.untilAt, weatherPlace: r.weatherPlace, arrivalWeatherPlace: r.arrivalWeatherPlace,
          mapUrl: r.mapUrl, day: day
        };
      })
      .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
  }

  // A plan is named by its hour and where it happens, so the sheet has
  // something exact to say even when the row carries no "at".
  function clockOf(iso) {
    var d = new Date(iso);
    var h = d.getUTCHours(), m = d.getUTCMinutes();
    return pad(h) + ':' + pad(m);
  }

  // The wall-clock time already written in an ISO string, without converting
  // it to the phone's zone. A flight's at and untilAt carry the airport's hour.
  function isoClock(iso) {
    var m = /T(\d{2}:\d{2})/.exec(iso || '');
    return m ? m[1] : '';
  }

  function whenLine(row) {
    var time = row.when ? row.when : clockOf(row.at) + ' Las Vegas';
    return time + ' \u00B7 ' + fmtLong(row.day.date);
  }

  // A row's distance, in the words she needs, not in seconds.
  function relative(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return 'now';
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60);
    var rest = m % 60;
    return rest ? h + 'h ' + (rest < 10 ? '0' : '') + rest : h + 'h';
  }

  // The hairline under the hero: how much of the plan is behind her.
  function setBar(frac) {
    if (liveBar) liveBar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, frac)).toFixed(4) + ')';
  }

  // A one-line row for a plan that is not happening: earlier today, or next.
  function liveRow(row, kind) {
    var node = el('button', 'now-row' + (kind === 'done' ? ' done' : ''));
    node.type = 'button';
    node.appendChild(el('span', 'now-dot'));
    node.appendChild(el('span', 'now-label', kind === 'done' ? 'Earlier' : 'Next'));
    node.appendChild(el('span', 'now-title', row.title));
    if (kind === 'next') {
      var value = el('span', 'now-val');
      node.appendChild(value);
      liveClocks.push({ node: value, row: row, kind: kind });
    }
    node.addEventListener('click', function () { openSheet(row, kind); });
    return node;
  }

  // The hero is the plan happening now, so it is paper rather than a row: ivory
  // already means "live" everywhere else in this app.
  function heroCard(row) {
    var card = el('article', 'hero');
    var top = el('div', 'hero-top');
    top.appendChild(el('span', 'eyebrow', 'Happening now'));
    card.appendChild(top);

    var button = el('button', 'hero-btn');
    button.type = 'button';
    button.appendChild(el('span', 'hero-title', row.title));
    card.appendChild(button);
    button.addEventListener('click', function () { openSheet(row, 'current'); });

    var rail = el('div', 'hero-bar');
    liveBar = el('span', 'hero-bar-fill');
    rail.appendChild(liveBar);
    card.appendChild(rail);
    return card;
  }

  function sealedRow(row, kind) {
    var node = el('button', 'now-row');
    node.type = 'button';
    node.appendChild(el('span', 'now-dot'));
    node.appendChild(el('span', 'now-label', kind === 'next' ? 'Next' : 'Later'));
    node.appendChild(el('span', 'now-title', 'A sealed plan'));
    node.addEventListener('click', function () { openSheet(row, 'sealed'); });
    return node;
  }

  // The rest of today, as one quiet row, when no plan is timed right now.
  function dayRow(date, count) {
    var node = el('button', 'now-row');
    node.type = 'button';
    node.appendChild(el('span', 'now-dot'));
    node.appendChild(el('span', 'now-label', 'Later'));
    node.appendChild(el('span', 'now-title', 'The rest of ' + (date === vegasDay(now()) ? 'today' : fmtLong(date))));
    node.appendChild(el('span', 'now-val', count + (count === 1 ? ' plan' : ' plans') + ' \u203A'));
    node.addEventListener('click', function () {
      showTab('plans');
      // Scrolling to the day waits for the list to be rebuilt by showTab.
      setTimeout(function () {
        var cards = document.querySelectorAll('.day-card');
        for (var i = 0; i < cards.length; i++) {
          if (cards[i].textContent.indexOf(fmtLong(date)) !== -1) {
            cards[i].scrollIntoView({ block: 'start', behavior: 'smooth' });
            break;
          }
        }
      }, 0);
    });
    return node;
  }

  function updateClocks(t) {
    liveClocks.forEach(function (c) {
      c.node.textContent = 'in ' + relative(Date.parse(c.row.at) - t);
    });
    if (liveRows.hero) {
      var span = liveRows.hero.endsAt - liveRows.hero.startsAt;
      setBar(span > 0 ? (t - liveRows.hero.startsAt) / span : 0);
    }
  }

  function renderNow() {
    var t = now();
    var rows = allRows();
    // Placeholder rows are not plans until they are filled in.
    rows = rows.filter(function (r) { return !isPlaceholder(r.title); });
    var live = livePlans(t, rows);
    var nextOpen = live.next ? dayOpen(live.next.day.date, t) : false;
    // Nothing timed is happening right now, but today still has plans later.
    var today = vegasDay(t);
    var fallback = null;
    if (!live.current && !live.next) {
      var left = dayRows(today).filter(function (r) { return Date.parse(r.at) > t; });
      if (left.length) fallback = { date: today, count: left.length };
    }
    var sig = [rowKey(live.last), rowKey(live.current), rowKey(live.next), nextOpen ? '1' : '0',
      fallback ? fallback.date + ':' + fallback.count : ''].join('|');

    if (sig !== liveSig) {
      liveSig = sig;
      liveClocks = [];
      liveBar = null;
      liveRows = [];
      var box = $('#now-live');
      box.textContent = '';
      if (live.current) {
        liveRows.hero = live.current;
        box.appendChild(heroCard(live.current));
      }
      if (live.last) box.appendChild(liveRow(live.last, 'done'));
      if (fallback) box.appendChild(dayRow(fallback.date, fallback.count));
      if (live.next) box.appendChild(nextOpen ? liveRow(live.next, 'next') : sealedRow(live.next, 'next'));
      $('#now-done').hidden = !live.done;
    }
    updateClocks(t);
  }

  /* ---------- The sheet: one plan, everything about it ---------- */

  var sheetRow = null;
  var sheetDrag = null;
  var SHEET_DRAG_START_PX = 6;
  var SHEET_CLOSE_PX = 72;

  // Only web links open in a new tab; app links such as Apple Wallet
  // (shoebox://) hand off from this one.
  function isWebLink(href) {
    return /^https?:\/\//i.test(href || '');
  }

  function sheetAction(label, href, aria) {
    var link = el('a', 'sheet-action', label);
    link.href = href;
    if (isWebLink(href)) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    if (aria) link.setAttribute('aria-label', aria);
    link.appendChild(el('span', 'sheet-action-arrow', '\u203A'));
    return link;
  }

  function openSheet(row, kind) {
    var actions = $('#sheet-actions');
    sheetRow = row;
    $('#sheet-eyebrow').textContent =
      kind === 'current' ? 'Happening now' : kind === 'next' ? 'Next' : kind === 'done' ? 'Earlier' : 'Sealed';
    $('#sheet-title').textContent = kind === 'sealed' ? 'A sealed plan' : row.title;

    var when = $('#sheet-when');
    if (kind === 'sealed') {
      when.textContent = 'Opens at midnight, Las Vegas time, on ' + fmtLong(row.day.date);
    } else {
      when.textContent = whenLine(row);
      if (kind === 'current') when.textContent += ' \u00B7 ' + relative(row.endsAt - now()) + ' left';
    }

    var detail = $('#sheet-detail');
    detail.textContent = kind === 'sealed' ? '' : (row.detail || '');
    detail.hidden = !detail.textContent;

    actions.textContent = '';
    var weather = $('#sheet-weather');
    weather.textContent = '';
    if (kind !== 'sealed') {
      appendForecast(weather, [forecastReading(row.weatherPlace || 'vegas', row.day, row.at, row.when)]);
      if (row.ticket && row.ticket.url) {
        actions.appendChild(sheetAction(row.ticket.label || 'Tickets', row.ticket.url));
      }
      if (row.mapUrl) {
        actions.appendChild(sheetAction('Open in Google Maps', row.mapUrl, 'Open ' + row.title + ' in Google Maps'));
      }
    }
    actions.hidden = !actions.children.length;

    showSheet();
  }

  function resetSheet() {
    var sheet = $('#sheet');
    sheet.style.transform = '';
    sheet.style.transition = '';
    sheet.style.animation = '';
    sheet.scrollTop = 0;
  }

  // Every sheet opens at the very top, even after one was left partway down.
  // preventScroll stops focusing Close from pulling the sheet to the bottom.
  function showSheet() {
    var sheet = $('#sheet');
    resetSheet();
    $('#sheet-wrap').hidden = false;
    document.body.classList.add('sheet-open');
    $('#sheet-close').focus({ preventScroll: true });
    sheet.scrollTop = 0;
  }

  function closeSheet() {
    $('#sheet-wrap').hidden = true;
    document.body.classList.remove('sheet-open');
    sheetDrag = null;
    resetSheet();
    sheetRow = null;
  }

  // Swipe down from the top of the sheet to close it. Once the content is
  // scrolled away from its top, an upward or downward swipe is just scrolling.
  function sheetTouchStart(e) {
    if (e.touches.length !== 1) return;
    if ($('#sheet').scrollTop > 0) return;
    sheetDrag = { y: e.touches[0].clientY, t: Date.now(), dy: 0, moved: false };
  }

  function sheetTouchMove(e) {
    if (!sheetDrag || e.touches.length !== 1) return;
    var sheet = $('#sheet');
    var dy = e.touches[0].clientY - sheetDrag.y;
    if (!sheetDrag.moved) {
      // A small wobble is still a tap, so links and buttons keep their clicks.
      if (dy > -SHEET_DRAG_START_PX && dy < SHEET_DRAG_START_PX) return;
      // An upward swipe belongs to the content, not the sheet.
      if (dy <= 0) {
        sheetDrag = null;
        return;
      }
    }
    if (dy < 0) dy = 0;
    if (e.cancelable) e.preventDefault();
    sheetDrag.moved = true;
    sheetDrag.dy = dy;
    sheet.style.animation = 'none';
    sheet.style.transition = 'none';
    sheet.style.transform = 'translateY(' + dy + 'px)';
  }

  function sheetTouchEnd(closeIfFar) {
    if (!sheetDrag) return;
    var drag = sheetDrag;
    sheetDrag = null;
    var flicked = Date.now() - drag.t < 260 && drag.dy > 36;
    if (closeIfFar && drag.moved && (drag.dy >= SHEET_CLOSE_PX || flicked)) {
      closeSheet();
      return;
    }
    if (!drag.moved) return;
    var sheet = $('#sheet');
    sheet.style.transition = 'transform .22s ease';
    sheet.style.transform = '';
    setTimeout(function () {
      if (sheetDrag) return;
      sheet.style.transition = '';
      sheet.style.transform = '';
    }, 240);
  }

  // How many of the ticket rows actually have somewhere to go.
  function ticketCount() {
    return (C.tickets || []).filter(function (t) { return t && t.url; }).length;
  }

  function bindSheet() {
    $('#sheet-scrim').addEventListener('click', closeSheet);
    $('#sheet-close').addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#sheet-wrap').hidden) closeSheet();
    });
    var sheet = $('#sheet');
    sheet.addEventListener('touchstart', sheetTouchStart, { passive: true });
    sheet.addEventListener('touchmove', sheetTouchMove, { passive: false });
    sheet.addEventListener('touchend', function () { sheetTouchEnd(true); });
    sheet.addEventListener('touchcancel', function () { sheetTouchEnd(false); });
  }

  /* ---------- Stay and tickets, opened from their rows ---------- */

  function openStay() {
    $('#sheet-eyebrow').textContent = 'Stay';
    $('#sheet-title').textContent = C.destination.hotel;
    $('#sheet-when').textContent = C.destination.address;
    $('#sheet-detail').textContent = '';
    $('#sheet-detail').hidden = true;
    $('#sheet-weather').textContent = '';
    var actions = $('#sheet-actions');
    actions.textContent = '';
    actions.appendChild(sheetAction('Open in Apple Maps', 'https://maps.apple.com/?ll=' +
      C.destination.lat + ',' + C.destination.lng + '&q=' + encodeURIComponent(C.destination.hotel),
      'Open the hotel in Apple Maps'));
    if (C.destination.hotelUrl) {
      actions.appendChild(sheetAction('Hotel details', C.destination.hotelUrl));
    }
    actions.hidden = false;
    showSheet();
  }

  // Ticketed plans and the airport notes that belong with them. Both come
  // straight from the itinerary, so Tickets never disagrees with Plans.
  function ticketedRows() {
    return allRows().filter(function (r) { return r.ticket && !isPlaceholder(r.title); });
  }

  function ticketNoteRows() {
    return allRows().filter(function (r) { return r.ticketNote && !isPlaceholder(r.title); });
  }

  // One line with a visual arrow and a spoken "to" for screen readers.
  function arrowLine(cls, from, to) {
    var line = el('p', cls);
    line.appendChild(el('span', '', from));
    line.appendChild(el('span', 'ticket-flight-word', ' to '));
    var arrow = el('span', 'ticket-flight-arrow', '\u2192');
    arrow.setAttribute('aria-hidden', 'true');
    line.appendChild(arrow);
    line.appendChild(el('span', '', to));
    return line;
  }

  function ticketFlightCard(row) {
    var item = el('li', 'ticket-flight');
    var meta = el('div', 'ticket-flight-meta');
    var f = row.flight;
    if (f) {
      meta.appendChild(el('span', 'ticket-flight-date',
        fmtShort(row.day.date) + (f.airline ? ' \u00B7 ' + f.airline : '')));
      if (f.number) meta.appendChild(el('span', 'ticket-flight-code', f.number));
      item.appendChild(meta);
      item.appendChild(arrowLine('ticket-flight-route', f.from, f.to));
      var depart = isoClock(row.at);
      var arrive = isoClock(row.untilAt);
      if (depart && arrive) item.appendChild(arrowLine('ticket-flight-times', depart, arrive));
      if (f.note) item.appendChild(el('p', 'ticket-flight-note', f.note));
    } else {
      meta.appendChild(el('span', 'ticket-flight-date', fmtShort(row.day.date)));
      meta.appendChild(el('span', 'ticket-flight-when', row.when || clockOf(row.at)));
      item.appendChild(meta);
      item.appendChild(el('p', 'ticket-flight-title', row.title));
      if (row.detail) item.appendChild(el('p', 'ticket-flight-detail', row.detail));
    }
    if (row.ticket.url) item.appendChild(sheetAction(row.ticket.label || 'Tickets', row.ticket.url));
    return item;
  }

  function ticketFact(label, title, text) {
    var fact = el('div', 'ticket-fact');
    fact.appendChild(el('p', 'ticket-fact-label', label));
    if (title) fact.appendChild(el('p', 'ticket-fact-title', title));
    if (text) fact.appendChild(el('p', 'ticket-fact-text', text));
    return fact;
  }

  function ticketSection(label) {
    var section = el('section', 'ticket-section');
    section.appendChild(el('p', 'eyebrow', label));
    return section;
  }

  function ticketDocLink(t) {
    var link = el('a', 'sheet-action ticket-doc');
    link.href = t.url;
    if (isWebLink(t.url)) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    var body = el('span', 'ticket-doc-body');
    body.appendChild(el('span', 'ticket-doc-label', t.label));
    if (t.detail) body.appendChild(el('span', 'ticket-doc-detail', t.detail));
    link.appendChild(body);
    link.appendChild(el('span', 'sheet-action-arrow', '\u203A'));
    return link;
  }

  function openTickets() {
    var actions = $('#sheet-actions');
    var flights = ticketedRows();
    var notes = ticketNoteRows();
    var links = (C.tickets || []).filter(function (t) { return t && t.url; });

    $('#sheet-eyebrow').textContent = 'Tickets';
    $('#sheet-title').textContent = flights.length && links.length ? 'Flights & passes'
      : flights.length ? 'Flights'
      : links.length ? 'Documents' : 'No tickets yet';
    $('#sheet-when').textContent = C.destination.dates || '';
    $('#sheet-detail').textContent = '';
    $('#sheet-detail').hidden = true;
    $('#sheet-weather').textContent = '';
    actions.textContent = '';

    if (flights.length) {
      var flightSection = ticketSection('Flights');
      var flightList = el('ol', 'ticket-flights');
      flights.forEach(function (row) { flightList.appendChild(ticketFlightCard(row)); });
      flightSection.appendChild(flightList);
      actions.appendChild(flightSection);
    }

    var facts = [];
    if (C.baggageNote) facts.push(ticketFact('Baggage', '', C.baggageNote));
    notes.forEach(function (row) {
      facts.push(ticketFact(fmtShort(row.day.date) + ' \u00B7 ' + (row.when || clockOf(row.at)), row.title, row.detail || ''));
    });
    if (facts.length) {
      var factSection = ticketSection('Good to know');
      var factList = el('div', 'ticket-facts');
      facts.forEach(function (fact) { factList.appendChild(fact); });
      factSection.appendChild(factList);
      actions.appendChild(factSection);
    }

    if (links.length) {
      var docsSection = ticketSection('Documents');
      links.forEach(function (t) { docsSection.appendChild(ticketDocLink(t)); });
      actions.appendChild(docsSection);
    }

    actions.hidden = !actions.children.length;
    showSheet();
  }

  // The Tickets sheet is built from the itinerary: flights first, then what
  // matters before the airport, then the airline links and passes.

  /* ---------- Activity weather ---------- */

  var FORECAST_DAYS = 16;
  var DAY_MS = 86400000;
  var forecastCache = {};

  function loadForecast(key, place) {
    var entry = forecastCache[key];
    if (entry && Date.now() < entry.expiresAt) return entry.promise;

    var params = new URLSearchParams({
      latitude: place.lat,
      longitude: place.lng,
      hourly: 'temperature_2m,weather_code,is_day',
      timezone: 'auto',
      timeformat: 'unixtime',
      forecast_days: FORECAST_DAYS
    });
    entry = { expiresAt: Date.now() + 30 * 60 * 1000 };
    forecastCache[key] = entry;
    entry.promise = fetch('https://api.open-meteo.com/v1/forecast?' + params).then(function (res) {
      if (!res.ok) throw new Error('Forecast request failed');
      return res.json();
    }).then(function (data) {
      var hourly = data.hourly;
      if (!hourly || !['time', 'temperature_2m', 'weather_code', 'is_day'].every(function (field) {
        return Array.isArray(hourly[field]);
      })) throw new Error('Missing hourly forecast');
      return hourly;
    }).catch(function () {
      entry.expiresAt = Date.now() + 60 * 1000;
      return null;
    });
    return entry.promise;
  }

  // Return the icon and a description for the reading's accessible label.
  function weatherCondition(code, isDay) {
    if (code === 0 || code === 1) return [isDay === 0 ? 'moon' : 'sun', code === 0 ? 'Clear' : 'Mostly clear'];
    if (code === 2) return [isDay === 0 ? 'partly-cloudy-night' : 'partly-cloudy', 'Partly cloudy'];
    if (code === 3) return ['cloud', 'Overcast'];
    if (code === 45 || code === 48) return ['fog', 'Fog'];
    if (code === 51 || code === 53 || code === 55) return ['rain', 'Drizzle'];
    if (code === 56 || code === 57) return ['rain', 'Freezing drizzle'];
    if (code === 66 || code === 67) return ['rain', 'Freezing rain'];
    if (code >= 61 && code <= 65) return ['rain', 'Rain'];
    if (code >= 71 && code <= 77) return ['snow', 'Snow'];
    if (code >= 80 && code <= 82) return ['rain', 'Rain showers'];
    if (code === 85 || code === 86) return ['snow', 'Snow showers'];
    if (code >= 95) return ['storm', 'Thunderstorms'];
    return null;
  }

  function weatherSummary(hourly, start, hours) {
    if (!hourly) return null;
    var temperatures = [];
    var condition = null;
    var closest = Infinity;
    var midpoint = start + (hours - 1) * 1800;
    for (var hour = start; hour < start + hours * 3600; hour += 3600) {
      var i = hourly.time.indexOf(hour);
      if (i === -1) continue;
      var temp = hourly.temperature_2m[i];
      if (Number.isFinite(temp)) temperatures.push(Math.round(temp));
      var sample = weatherCondition(hourly.weather_code[i], hourly.is_day[i]);
      var distance = Math.abs(hour - midpoint);
      if (sample && distance < closest) {
        condition = sample;
        closest = distance;
      }
    }
    if (!temperatures.length) return null;
    return { low: Math.min.apply(null, temperatures), high: Math.max.apply(null, temperatures), condition: condition };
  }

  // One reading for a plan, as data: nothing is drawn until every reading for
  // the row has loaded, so a flight always shows departure before arrival.
  function forecastReading(key, day, at, when) {
    var place = C.weatherPlaces[key];
    if (!place) return Promise.resolve(null);

    // Untimed plans use a local part-of-day range instead of a guessed start time.
    var period = (when || '').toLowerCase().match(/^(late evening|morning|afternoon|evening)\b/);
    var windowHours = period ? { morning: [6, 12], afternoon: [12, 18], evening: [18, 24], 'late evening': [21, 24] }[period[1]] : [0, 24];
    var localMidnight = Date.parse(day.date + 'T00:00:00' + place.offset);
    var startMs = at ? Date.parse(at) : localMidnight + windowHours[0] * 3600000;
    var hours = at ? 1 : windowHours[1] - windowHours[0];
    var start = Math.floor(startMs / 3600000) * 3600;
    var offsetMs = Date.parse('1970-01-01T00:00:00' + place.offset);
    var dayDistance = Math.floor((startMs - offsetMs) / DAY_MS) - Math.floor((Date.now() - offsetMs) / DAY_MS);
    if (dayDistance < 0 || dayDistance >= FORECAST_DAYS) return Promise.resolve(null);

    return loadForecast(key, place).then(function (hourly) {
      var summary = weatherSummary(hourly, start, hours);
      if (!summary) return null;
      var low = String(summary.low).replace('-', '−');
      var high = String(summary.high).replace('-', '−');
      // Degrees only: the unit is spelled out for her screen reader instead.
      var range = low === high ? high + '°' : low + '° / ' + high + '°';
      var spoken = low === high ? summary.high : summary.low + ' to ' + summary.high;
      var label = place.label + ': ' + spoken + ' degrees Celsius';
      if (summary.condition) label += ', ' + summary.condition[1];
      return { place: place, range: range, condition: summary.condition, label: label };
    });
  }

  // A quiet line of weather under a plan. Two readings are a departure and an
  // arrival, so each one carries its place to tell them apart.
  // Open-Meteo asks for a credit; it is only owed once one of its readings is
  // actually on screen, so the footer appears with the first line of weather.
  var weatherSource = null;
  var weatherSourceBox = null;

  function showWeatherSource() {
    if (!weatherSourceBox) weatherSourceBox = $('#panel-plans');
    if (weatherSource || !weatherSourceBox) return;
    weatherSource = el('p', 'weather-source');
    weatherSource.appendChild(document.createTextNode('Weather by '));
    var link = el('a', '', 'Open-Meteo');
    link.href = 'https://open-meteo.com/';
    link.target = '_blank';
    link.rel = 'noopener';
    weatherSource.appendChild(link);
    weatherSourceBox.appendChild(weatherSource);
  }

  function appendForecast(body, readings) {
    Promise.all(readings).then(function (loaded) {
      var found = loaded.filter(Boolean);
      if (!found.length) return;
      showWeatherSource();
      var named = found.length > 1;
      var line = el('div', 'step-weather');
      found.forEach(function (item, i) {
        if (i) line.appendChild(el('span', 'weather-sep', '·'));
        var reading = el('span', 'weather-reading');
        if (item.condition) reading.appendChild(art('weather-' + item.condition[0], 'weather-icon'));
        if (named) reading.appendChild(el('span', 'weather-place', item.place.label));
        reading.appendChild(el('span', 'weather-temp', item.range));
        reading.setAttribute('role', 'img');
        reading.setAttribute('aria-label', item.label);
        reading.title = item.label;
        line.appendChild(reading);
      });
      body.appendChild(line);
    });
  }

  /* ---------- Plans ---------- */

  function dayCard(day, t, isToday) {
    var open = dayOpen(day.date, t);
    var card = el('article', 'day-card' + (open ? '' : ' sealed') + (isToday ? ' today' : ''));
    var head = el('div', 'day-head');
    head.appendChild(el('p', 'eyebrow', fmtLong(day.date) + (isToday ? ' · Today' : '')));
    head.appendChild(el('h3', '', open
      ? (isPlaceholder(day.title) ? 'Our day' : day.title)
      : 'A sealed day'));
    card.appendChild(head);

    if (!open) {
      var note = el('div', 'sealed-note');
      note.appendChild(art('wax-seal', 'art seal-small'));
      note.appendChild(el('p', '', 'Sealed. Opens at midnight, Las Vegas time.'));
      card.appendChild(note);
      return card;
    }

    var rows = day.rows.filter(function (r) { return !isPlaceholder(r.title); });
    if (!rows.length) {
      card.appendChild(el('p', 'sub', 'More details coming soon.'));
      return card;
    }
    var list = el('ol', 'timeline');
    rows.forEach(function (r) {
      var li = el('li', 'step');
      li.appendChild(el('span', 'when', r.when || ''));
      var body = el('div', 'step-body');
      var heading = el('div', 'step-heading');
      heading.appendChild(el('p', 'step-title', r.title));
      if (r.mapUrl) {
        var map = el('a', 'step-map');
        map.href = r.mapUrl;
        map.target = '_blank';
        map.rel = 'noopener';
        map.setAttribute('aria-label', 'Open ' + r.title + ' in Google Maps');
        map.appendChild(art('map-pin', 'step-map-icon'));
        heading.appendChild(map);
      }
      body.appendChild(heading);
      if (r.detail) body.appendChild(el('p', 'step-detail', r.detail));
      var readings = [forecastReading(r.weatherPlace || 'vegas', day, r.at, r.when)];
      if (r.arrivalWeatherPlace && r.untilAt) {
        readings.push(forecastReading(r.arrivalWeatherPlace, day, r.untilAt, ''));
      }
      appendForecast(body, readings);
      li.appendChild(body);
      list.appendChild(li);
    });
    card.appendChild(list);
    return card;
  }

  function renderItinerary() {
    var t = now();
    var today = vegasDay(t);
    var list = $('#itinerary-list');
    list.textContent = '';
    // Drop the weather credit with the lines it was standing for.
    if (weatherSource && weatherSourceBox && weatherSource.parentNode === weatherSourceBox) {
      weatherSourceBox.removeChild(weatherSource);
    }
    weatherSource = null;
    var todays = C.days.filter(function (d) { return d.date === today; });
    var others = C.days.filter(function (d) { return d.date !== today; });
    todays.concat(others).forEach(function (day) {
      list.appendChild(dayCard(day, t, day.date === today));
    });
  }

  /* ---------- Passport ---------- */

  function collect(id) {
    state.stamps[id] = new Date(now()).toISOString();
    save();
    react('firsts', 'cheer');
    stampCollected();
    renderPassport();
  }

  function bindHold(card, id) {
    var disc = card.querySelector('.stamp-disc');
    var start = 0;
    var raf = 0;

    function frame() {
      var p = Math.min(1, (performance.now() - start) / HOLD_MS);
      disc.style.setProperty('--p', p.toFixed(3));
      if (p >= 1) {
        cancelAnimationFrame(raf);
        holding = null;
        collect(id);
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function begin(e) {
      if (e.button || holding) return;
      holding = id;
      start = performance.now();
      raf = requestAnimationFrame(frame);
      react('firsts', 'lean');
      armStampSound();   // inside the touch, so the thud can fire when it lands
    }

    function abort() {
      if (holding !== id) return;
      cancelAnimationFrame(raf);
      holding = null;
      disarmStampSound();
      disc.style.setProperty('--p', '0');
      document.getElementById('chars-firsts').classList.remove('lean');
    }

    card.addEventListener('pointerdown', begin);
    card.addEventListener('pointerup', abort);
    card.addEventListener('pointerleave', abort);
    card.addEventListener('pointercancel', abort);
    card.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function renderPassport() {
    var t = now();
    var list = $('#stamp-list');
    list.textContent = '';

    C.stamps.forEach(function (s) {
      var collectedAt = state.stamps[s.id];
      var status = collectedAt ? 'collected' : (t >= Date.parse(s.unlockAt) ? 'ready' : 'locked');
      var card = el('div', 'stamp ' + status);
      var disc = el('div', 'stamp-disc');
      if (status === 'collected') {
        disc.appendChild(art('passport-stamp', 'art stamp-art'));
      } else {
        disc.appendChild(el('span', '', status === 'ready' ? 'Hold' : 'Not yet'));
      }
      card.appendChild(disc);

      var info = el('div', 'stamp-info');
      info.appendChild(el('h3', '', s.title));
      var note = status === 'collected' ? 'Collected ' + fmtStamp(collectedAt)
        : status === 'ready' ? 'Press and hold to collect'
        : 'Opens ' + fmtStamp(s.unlockAt);
      info.appendChild(el('p', '', note));
      card.appendChild(info);

      list.appendChild(card);
      if (status === 'ready') bindHold(card, s.id);
    });
  }

  /* ---------- Date dice ---------- */

  // The die shows 1 to 6 pips.
  var DIE_DOTS = [
    [],
    [[2, 2]],
    [[1, 1], [3, 3]],
    [[1, 1], [2, 2], [3, 3]],
    [[1, 1], [1, 3], [3, 1], [3, 3]],
    [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
    [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]]
  ];
  var dieFace = 1;

  function drawDie(n) {
    dieFace = n;
    var die = $('#die');
    die.textContent = '';
    DIE_DOTS[n].forEach(function (p) {
      var pip = el('span', 'pip');
      pip.style.gridArea = p[0] + ' / ' + p[1];
      die.appendChild(pip);
    });
  }

  function renderDie() { drawDie(dieFace); }

  function roll() {
    var faces = (C.dice || []).filter(function (x) {
      return x && String(x).trim() && !isPlaceholder(String(x));
    });
    var out = $('#dice-result');
    if (!faces.length) {
      out.textContent = 'Our adventures are still being planned. Roll again soon.';
      return;
    }
    var btn = $('#dice-btn'), die = $('#die'), count = 0;
    var win = Math.floor(Math.random() * faces.length);
    clearInterval(rollTimer);
    btn.disabled = true;
    die.classList.remove('roll');
    void die.offsetWidth;
    die.classList.add('roll');
    // The die lands on the chosen adventure's number.
    setTimeout(function () { drawDie((win % 6) + 1); }, 600);
    react('dice', 'wobble');

    rollTimer = setInterval(function () {
      count++;
      out.textContent = faces[Math.floor(Math.random() * faces.length)];
      if (count >= 14) {
        clearInterval(rollTimer);
        out.textContent = faces[win];
        die.classList.remove('roll');
        btn.disabled = false;
        react('dice', 'hop');
      }
    }, 100);
  }

  /* ---------- Memories ---------- */

  function promptFor(key) {
    var keys = Object.keys(C.prompts || {}).sort();
    if (!keys.length) return 'Prompts are coming soon.';
    if (C.prompts[key]) return C.prompts[key];
    if (key < keys[0]) return 'Your first prompt opens on ' + fmtLong(keys[0]) + '.';
    var latest = keys.filter(function (k) { return k <= key; }).pop();
    return C.prompts[latest];
  }

  function renderMemories() {
    var album = $('#album-btn');
    if (C.album && C.album.url) {
      album.href = C.album.url;
      album.textContent = C.album.label;
      album.removeAttribute('aria-disabled');
    } else {
      album.removeAttribute('href');
      album.textContent = 'Album link coming soon';
      album.setAttribute('aria-disabled', 'true');
    }
    $('#prompt').textContent = promptFor(vegasDay(now()));
  }

  /* ---------- Tabs and live refresh ---------- */

  var RENDER = {
    now: renderNow,
    plans: renderItinerary,
    firsts: renderPassport,
    dice: function () {},
    memories: renderMemories
  };

  function showTab(name) {
    activeTab = name;
    document.querySelectorAll('.panel').forEach(function (p) {
      p.hidden = p.id !== 'panel-' + name;
    });
    document.querySelectorAll('.tabs button').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    RENDER[name]();
    lastDay = vegasDay(now());
    react(name, 'nudge');
    window.scrollTo(0, 0);
  }

  function tick() {
    var t = now();
    if (activeTab === 'now') {
      renderNow();
      return;
    }
    if (activeTab === 'firsts') {
      if (!holding) renderPassport();
      return;
    }
    // Days and prompts only change at midnight, so do not rebuild a list on every second.
    var day = vegasDay(t);
    if (day !== lastDay) {
      lastDay = day;
      RENDER[activeTab]();
    }
  }

  /* ---------- Envelope ---------- */

  function resetEnvelope() {
    $('#envelope').classList.remove('open');
    $('#seal').disabled = false;
    $('#envelope-next').hidden = true;
    $('#env-hint').hidden = false;
  }

  function openEnvelope() {
    var seal = $('#seal');
    if (seal.disabled) return;
    seal.disabled = true;
    $('#env-hint').hidden = true;
    $('#envelope').classList.add('open');
    react('envelope', 'cheer');
    setTimeout(function () { $('#envelope-next').hidden = false; }, 1400);
  }

  /* ---------- Scratch card ---------- */

  function paintFoil() {
    canvas = $('#foil');
    var box = canvas.parentNode;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.clientWidth * dpr);
    canvas.height = Math.round(box.clientHeight * dpr);
    canvas.classList.remove('gone');
    $('#scratch-hint').textContent = 'Use your finger to scratch the gold';
    $('#scratch-next').hidden = true;

    ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#EFDCA0');
    g.addColorStop(0.5, '#C9A227');
    g.addColorStop(1, '#E2C87F');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 253, 240, 0.24)';
    ctx.lineWidth = 2 * dpr;
    for (var x = -h; x < w; x += 14 * dpr) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    ctx.fillStyle = '#1C6E5A';
    ctx.font = 'italic ' + (20 * dpr) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('scratch here', w / 2, h / 2);
  }

  function scratchAt(e) {
    var r = canvas.getBoundingClientRect();
    var p = {
      x: (e.clientX - r.left) * canvas.width / r.width,
      y: (e.clientY - r.top) * canvas.height / r.height
    };
    var from = lastPt || p;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 36 * dpr;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18 * dpr, 0, Math.PI * 2);
    ctx.fill();
    lastPt = p;
  }

  function checkReveal() {
    var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    var clear = 0, total = 0;
    for (var i = 3; i < data.length; i += 32) {
      total++;
      if (data[i] < 128) clear++;
    }
    if (clear / total >= 0.5) reveal();
  }

  function reveal() {
    canvas.classList.add('gone');
    react('scratch', 'hop');
    state.scratched = true;
    save();
    $('#scratch-hint').textContent = 'Your destination is revealed';
    $('#scratch-next').hidden = false;
  }

  function endScratch() {
    if (!drawing) return;
    drawing = false;
    lastPt = null;
    document.getElementById('chars-scratch').classList.remove('lean');
    checkReveal();
  }

  function bindScratch() {
    var foil = $('#foil');
    foil.addEventListener('pointerdown', function (e) {
      if (!ctx || foil.classList.contains('gone')) return;
      e.preventDefault();
      drawing = true;
      lastPt = null;
      foil.setPointerCapture(e.pointerId);
      react('scratch', 'lean');
      scratchAt(e);
    });
    foil.addEventListener('pointermove', function (e) { if (drawing) scratchAt(e); });
    foil.addEventListener('pointerup', endScratch);
    foil.addEventListener('pointercancel', endScratch);
  }

  /* ---------- Bubu and Dudu's giggle ---------- */

  // Only assets/giggle.mp3 sounds like Budu and Dudu, so every tap plays that one
  // recording. The other giggles found online were other people's voices and did
  // not match her, so variety comes from playing this same voice a little higher
  // or lower and faster or slower each time, the way one character's laugh is
  // never quite the same twice.
  var GIGGLE_SRC = 'assets/giggle.mp3';
  var GIGGLE_VOLUME = 0.6;
  var giggleVoices = [];
  var giggleStep = 0;
  var actx = null;   // shared with the hearts shimmer; see audioCtx()

  // The giggle also runs through a gain node: Audio.volume is ignored on an
  // iPhone, so without this it plays at full strength and drowns the shimmer.
  function startGiggle(voice) {
    var ac = audioCtx();
    if (ac && voice.giggleBuffer) {
      var node = ac.createBufferSource();
      node.buffer = voice.giggleBuffer;
      node.playbackRate.value = 0.95 + Math.random() * 0.13;   // 0.95 to 1.08
      var gain = ac.createGain();
      gain.gain.value = GIGGLE_VOLUME;
      node.connect(gain);
      gain.connect(ac.destination);
      node.start(0);
      return;
    }
    // No Web Audio, or a tap before the file finished decoding: play a plain
    // element instead. Its volume will be ignored on an iPhone, but it keeps
    // the first tap from being silent.
    if (!voice.element) {
      voice.element = new Audio(GIGGLE_SRC);
      voice.element.preload = 'auto';
    }
    try {
      voice.element.currentTime = 0;
      var played = voice.element.play();
      if (played && played.catch) played.catch(function () { /* sound stayed off */ });
    } catch (e) { /* no audio on this device */ }
  }

  function primeGiggle() {
    if (giggleVoices.length) return;
    for (var i = 0; i < 4; i++) giggleVoices.push({ giggleBuffer: null });
    var ac = audioCtx();
    if (!ac) return;
    fetch(GIGGLE_SRC)
      .then(function (r) { return r.arrayBuffer(); })
      .then(function (data) { return ac.decodeAudioData(data); })
      .then(function (buf) {
        giggleVoices.forEach(function (v) { v.giggleBuffer = buf; });
      })
      .catch(function () { /* falls back to a plain element */ });
  }

  // iOS only allows sound to start from a touch, so this is called inside the tap.
  function giggle() {
    primeGiggle();
    var voice = giggleVoices[giggleStep % giggleVoices.length];
    giggleStep++;
    startGiggle(voice);
  }

  /* ---------- Stamp sound ---------- */

  // assets/stamp.mp3: the thud of a passport stamp, played when she finishes
  // holding a stamp to collect it. It goes through a gain node like the others,
  // because an iPhone ignores Audio.volume.
  //
  // The collection happens at the end of a requestAnimationFrame countdown, not
  // inside the touch itself, and iOS only lets audio start from a touch. So the
  // press opens the context and the sound is armed then: the buffer is decoded
  // and the node created during the hold, and the collect only starts it.
  var STAMP_SRC = 'assets/stamp.mp3';
  var STAMP_VOLUME = 0.5;
  var stampBuffer = null;
  var stampArmed = null;   // a decoded, ready-to-start source created on the press

  function primeStamp() {
    var ac = audioCtx();
    if (!ac || stampBuffer) return;
    fetch(STAMP_SRC)
      .then(function (r) { return r.arrayBuffer(); })
      .then(function (data) { return ac.decodeAudioData(data); })
      .then(function (buf) { stampBuffer = buf; })
      .catch(function () { /* falls back to a plain element */ });
  }

  // Called from pointerdown, inside the gesture, so the context is unlocked and
  // the source is ready before the countdown finishes.
  function armStampSound() {
    var ac = audioCtx();
    if (!ac) return;
    disarmStampSound();
    if (!stampBuffer) {
      primeStamp();
      return;
    }
    stampArmed = ac.createBufferSource();
    stampArmed.buffer = stampBuffer;
  }

  // A hold that was let go early must not fire later.
  function disarmStampSound() {
    if (!stampArmed) return;
    try { stampArmed.disconnect(); } catch (e) { /* not connected yet */ }
    stampArmed = null;
  }

  function stampCollected() {
    var ac = audioCtx();
    if (ac && stampArmed) {
      var gain = ac.createGain();
      gain.gain.value = STAMP_VOLUME;
      stampArmed.connect(gain);
      gain.connect(ac.destination);
      try { stampArmed.start(0); } catch (e) { /* already started */ }
      stampArmed = null;
      return;
    }
    disarmStampSound();
    // No Web Audio, or a hold finished before the file decoded: play a plain
    // element. It will be at full volume on an iPhone, but it is not silent.
    try {
      var el = new Audio(STAMP_SRC);
      el.preload = 'auto';
      var played = el.play();
      if (played && played.catch) played.catch(function () { /* sound stayed off */ });
    } catch (e) { /* no audio on this device */ }
  }

  /* ---------- Hearts sound ---------- */

  // A long shimmering object, assets/shimmering-object.mp3 (43 seconds, so it
  // loops without a seam). One sound under the whole gesture rather than one per
  // heart, and it follows the speed of her finger: quick swipes make it brighter
  // and faster, slow ones let it settle back, like a chime being swept past.
  //
  // The level goes through a Web Audio gain node, NOT Audio.volume. On an iPhone
  // Safari ignores the volume of an audio element and always plays it at full,
  // which is why turning it down did nothing. A gain node is the only way to
  // actually make it quiet.
  var HEART_VOLUME = 0.06;      // resting level, soft but present
  var HEART_VOLUME_FAST = 0.12; // brighter on a quick sweep
  var HEART_RATE_SLOW = 0.9;
  var HEART_RATE_FAST = 1.25;
  var HEART_FADE_MS = 2600;     // long, slow decay once she stops
  var heartBuffer = null;
  var heartNode = null;
  var heartGain = null;
  var heartFade = null;
  var heartSpeed = 0;           // smoothed finger speed, px per ms
  var lastMoveAt = 0;
  var lastMovePt = null;

  // The one shared audio context. iOS only lets it start from a touch.
  function audioCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) {
      try { actx = new AC(); } catch (e) { return null; }
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  // Fetch and decode the shimmer once, so later touches start it instantly.
  function primeHearts() {
    var ac = audioCtx();
    if (!ac || heartBuffer) return;
    fetch('assets/shimmering-object.mp3')
      .then(function (r) { return r.arrayBuffer(); })
      .then(function (data) { return ac.decodeAudioData(data); })
      .then(function (buf) { heartBuffer = buf; })
      .catch(function () { /* decoded on the first touch instead */ });
  }

  function startHeartShimmer(ac) {
    if (heartNode) { try { heartNode.stop(); } catch (e) { /* already stopped */ } }
    heartNode = ac.createBufferSource();
    heartNode.buffer = heartBuffer;
    // Loop it, so however long she keeps swiping the shimmer never runs out
    // part-way through the gesture.
    heartNode.loop = true;
    heartNode.playbackRate.value = HEART_RATE_SLOW;
    heartGain = ac.createGain();
    heartGain.gain.value = 0;
    heartNode.connect(heartGain);
    heartGain.connect(ac.destination);
    heartNode.start(0);
    // Ease in rather than snapping on at the touch.
    heartGain.gain.setTargetAtTime(HEART_VOLUME, ac.currentTime, 0.12);
  }

  // Swipe speed, in pixels per millisecond, smoothed so the sound glides
  // instead of twitching with every pointer event.
  function noteSwipeSpeed(e) {
    var t = performance.now();
    if (!lastMovePt) { lastMovePt = { x: e.clientX, y: e.clientY, t: t }; return; }
    var dt = Math.max(1, t - lastMoveAt);
    var dx = e.clientX - lastMovePt.x;
    var dy = e.clientY - lastMovePt.y;
    var v = Math.sqrt(dx * dx + dy * dy) / dt;
    heartSpeed = heartSpeed * 0.75 + v * 0.25;   // smoothed
    lastMoveAt = t;
    lastMovePt = { x: e.clientX, y: e.clientY, t: t };
  }

  // Map the smoothed speed onto rate and level: still at a standstill, lively
  // on a fast sweep. 0 px/ms is slow, 1.5 px/ms and up is as fast as it goes.
  function applySwipeSpeed(ac) {
    if (!heartNode || !heartGain) return;
    var k = Math.min(1, heartSpeed / 1.5);
    var now = ac.currentTime;
    heartNode.playbackRate.setTargetAtTime(
      HEART_RATE_SLOW + (HEART_RATE_FAST - HEART_RATE_SLOW) * k, now, 0.15);
    heartGain.gain.setTargetAtTime(
      HEART_VOLUME + (HEART_VOLUME_FAST - HEART_VOLUME) * k, now, 0.2);
  }

  // On the touch: start the shimmer, or bring it back up if it is still ringing.
  function heartsSoundOn() {
    var ac = audioCtx();
    if (!ac) return;
    clearTimeout(heartFade);
    heartFade = null;
    if (heartNode && heartGain) {
      heartGain.gain.cancelScheduledValues(ac.currentTime);
      heartGain.gain.setTargetAtTime(HEART_VOLUME, ac.currentTime, 0.12);
      return;
    }
    if (heartBuffer) {
      startHeartShimmer(ac);
      return;
    }
    // A touch before the file was decoded: decode now, then play.
    fetch('assets/shimmering-object.mp3')
      .then(function (r) { return r.arrayBuffer(); })
      .then(function (data) { return ac.decodeAudioData(data); })
      .then(function (buf) {
        heartBuffer = buf;
        startHeartShimmer(ac);
      })
      .catch(function () { /* sound stayed off */ });
  }

  // Called on every move along the swipe, after the speed is measured.
  function heartsSoundSwipe(e) {
    noteSwipeSpeed(e);
    applySwipeSpeed(actx);
  }

  // On release: let the shimmer sink away slowly, slowing as it goes, rather
  // than stopping. This is the long tail she hears after lifting her finger.
  function heartsSoundOff() {
    var ac = actx;
    if (!ac || !heartGain || heartFade) return;
    var now = ac.currentTime;
    var secs = HEART_FADE_MS / 1000;
    heartGain.gain.cancelScheduledValues(now);
    heartGain.gain.setValueAtTime(Math.max(0.0001, heartGain.gain.value), now);
    // Two-stage decay: a gentle fall, then a long whisper to nothing.
    heartGain.gain.exponentialRampToValueAtTime(0.004, now + secs * 0.45);
    heartGain.gain.exponentialRampToValueAtTime(0.0001, now + secs);
    if (heartNode) {
      heartNode.playbackRate.cancelScheduledValues(now);
      heartNode.playbackRate.setValueAtTime(heartNode.playbackRate.value, now);
      heartNode.playbackRate.linearRampToValueAtTime(HEART_RATE_SLOW, now + secs);
    }
    heartFade = setTimeout(function () {
      heartFade = null;
      if (heartNode) { try { heartNode.stop(); } catch (e) { /* already stopped */ } }
      heartNode = null;
      heartGain = null;
      heartSpeed = 0;
      lastMovePt = null;
    }, HEART_FADE_MS + 100);
  }

  /* ---------- Bubu and Dudu ---------- */

  function renderGuides() {
    Object.keys(C.guides || {}).forEach(function (screen) {
      var box = document.getElementById('chars-' + screen);
      if (!box) return;
      (C.guides[screen] || []).forEach(function (g, i) {
        var img = document.createElement('img');
        img.className = 'guide guide-' + (g.size || 'small');
        img.src = g.src;
        img.alt = g.alt || 'Bubu and Dudu';
        img.draggable = false;
        if (i) img.style.animationDelay = (i * 0.7).toFixed(1) + 's';
        box.appendChild(img);
      });
    });
  }

  // One-shot reaction on a screen's pair: cheer, hop, wobble, nudge, sway or lean.
  function react(screen, name) {
    var box = document.getElementById('chars-' + screen);
    if (!box) return;
    box.classList.remove(name);
    void box.offsetWidth;
    box.classList.add(name);
    setTimeout(function () { box.classList.remove(name); }, 1400);
  }

  // Gold, baby pink and rose, each with its own drift and spin. Pink rather
  // than green: hearts are never green in nature, and on the felt pink is the
  // one colour that lifts off it.
  var HEART_COLORS = ['var(--gold)', '#F5B7C6', '#E88AA3'];
  var lastHeart = 0;

  // Hearts are placed inside the pair's own box, so x and y are relative to it.
  function heart(box, x, y) {
    var node = el('span', 'heart', '\u2665');
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.color = HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];
    node.style.fontSize = (14 + Math.random() * 12).toFixed(0) + 'px';
    node.style.animationDuration = (1.3 + Math.random() * 0.6).toFixed(2) + 's';
    node.style.setProperty('--dx', ((Math.random() - 0.5) * 70).toFixed(0) + 'px');
    node.style.setProperty('--dy', (-40 - Math.random() * 60).toFixed(0) + 'px');
    node.style.setProperty('--rot', ((Math.random() - 0.5) * 70).toFixed(0) + 'deg');
    box.appendChild(node);
    setTimeout(function () { node.remove(); }, 2000);
  }

  function localPoint(box, e) {
    var r = box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // A tap raises three hearts in a small fan.
  function heartsAt(box, e) {
    var p = localPoint(box, e);
    [0, 1, 2].forEach(function (i) {
      setTimeout(function () { heart(box, p.x + (i - 1) * 10, p.y); }, i * 90);
    });
  }

  // A swipe leaves a trail, one heart at a time.
  function heartTrail(box, e) {
    var t = performance.now();
    if (t - lastHeart < 70) return;
    lastHeart = t;
    var p = localPoint(box, e);
    heart(box, p.x, p.y);
  }

  /* ---------- Screens and routing ---------- */

  function showScreen(name) {
    ['envelope', 'scratch', 'app'].forEach(function (n) {
      $('#screen-' + n).hidden = n !== name;
    });
  }

  function route() {
    if (!state.envelopeOpened) {
      showScreen('envelope');
      resetEnvelope();
      return;
    }
    if (!state.scratched) {
      showScreen('scratch');
      paintFoil();
      return;
    }
    showScreen('app');
    showTab(activeTab);
  }

  /* ---------- Preview mode (?preview=1) ---------- */

  function setupPreview() {
    $('#preview-close').addEventListener('click', function () {
      try {
        localStorage.removeItem(PREVIEW_FLAG);
        localStorage.removeItem(OLD_PREVIEW_FLAG);
      } catch (e) { /* ignore */ }
      window.location.reload();
    });

    // Four quick taps on the small line above her name turn preview mode on.
    var taps = 0, tapTimer = 0;
    document.querySelector('.app-head .eyebrow').addEventListener('click', function () {
      taps++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(function () { taps = 0; }, 900);
      if (taps < 4) return;
      taps = 0;
      try { localStorage.setItem(PREVIEW_FLAG, '1'); } catch (e) { /* ignore */ }
      window.location.reload();
    });

    if (!PREVIEW) return;
    $('#preview-bar').hidden = false;
    var input = $('#preview-time');

    function syncInput() {
      var p = partsOf(now());
      input.value = p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
    }

    input.addEventListener('change', function () {
      var v = input.value;
      if (!v) return;
      state.simNow = Date.parse((v.length === 16 ? v + ':00' : v) + C.vegasOffset);
      save();
      route();
    });
    $('#preview-real').addEventListener('click', function () {
      state.simNow = null;
      save();
      syncInput();
      route();
    });
    $('#preview-skip').addEventListener('click', function () {
      state.envelopeOpened = true;
      state.scratched = true;
      save();
      route();
    });
    $('#preview-reset').addEventListener('click', function () {
      try {
        localStorage.removeItem(STORE_KEY);
        localStorage.removeItem(OLD_STORE_KEY);
      } catch (e) { /* ignore */ }
      state = load();
      syncInput();
      route();
    });
    syncInput();
  }

  /* ---------- Start ---------- */

  function init() {
    $('#dear').textContent = 'Dear ' + C.wifeName + ',';
    $('#opening').textContent = C.opening;
    $('#seal').appendChild(art('wax-seal', 'art'));
    $('#seal').addEventListener('click', openEnvelope);
    $('#envelope-next').addEventListener('click', function () {
      state.envelopeOpened = true;
      save();
      route();
    });

    $('#dest-city').textContent = C.destination.city;
    $('#dest-dates').textContent = C.destination.dates;
    $('#dest-hotel').textContent = C.destination.hotel;
    $('#scratch-next').addEventListener('click', route);
    bindScratch();

    $('#app-title').textContent = C.wifeName + ' & ' + C.senderName;
    $('#stay-row-title').textContent = C.destination.hotel;
    var flightTotal = ticketedRows().length;
    var docTotal = ticketCount();
    var ticketSummary = [];
    if (flightTotal) ticketSummary.push(flightTotal + (flightTotal === 1 ? ' flight' : ' flights'));
    if (docTotal) ticketSummary.push(docTotal + (docTotal === 1 ? ' link' : ' links'));
    $('#tickets-row-title').textContent = ticketSummary.length ? ticketSummary.join(' \u00B7 ') : 'Flights and passes';
    $('#tickets-row-val').textContent = '\u203A';
    $('#now-stay-row').addEventListener('click', openStay);
    $('#now-tickets-row').addEventListener('click', openTickets);
    bindSheet();

    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.dataset.tab); });
    });
    $('#dice-btn').addEventListener('click', roll);

    document.querySelectorAll('.characters').forEach(function (box) {
      var pressing = false;

      box.addEventListener('pointerdown', function (e) {
        if (!e.target.classList.contains('guide')) return;
        pressing = true;
        lastHeart = 0;
        heartSpeed = 0;
        lastMovePt = null;
        lastMoveAt = performance.now();
        heartsAt(box, e);
        heartsSoundOn();
        giggle();
      });
      box.addEventListener('pointermove', function (e) {
        if (!pressing || !e.target.classList.contains('guide')) return;
        heartTrail(box, e);
        // Follow the speed of her finger, and keep the shimmer alive for as long
        // as the touch lasts.
        heartsSoundSwipe(e);
      });
      box.addEventListener('pointerup', function () { pressing = false; heartsSoundOff(); });
      box.addEventListener('pointercancel', function () { pressing = false; heartsSoundOff(); });
      box.addEventListener('pointerleave', function () { pressing = false; heartsSoundOff(); });
    });
    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('paused', document.hidden);
    });

    setupPreview();
    primeGiggle();
    primeHearts();
    primeStamp();
    renderGuides();
    renderDie();
    route();
    setInterval(tick, 1000);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
    }
  }

  init();
})();
