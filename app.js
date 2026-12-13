/* Our American honeymoon: envelope, scratch card and the app screens.
 * All content comes from content.js. All dates are judged in Las Vegas time. */
(function () {
  'use strict';

  var C = window.CONTENT;
  // Preview mode: ?preview=1, #preview, or four quick taps on the header line.
  // The tap trigger survives hosts that drop the query and the hash.
  var PREVIEW_FLAG = 'honeymoon.previewOn';
  function flagOn() {
    try { return localStorage.getItem(PREVIEW_FLAG) === '1'; } catch (e) { return false; }
  }
  var PREVIEW = new URLSearchParams(window.location.search).get('preview') === '1' ||
    window.location.hash === '#preview' || flagOn();
  var STORE_KEY = PREVIEW ? 'honeymoon.preview.v1' : 'honeymoon.v1';
  var HOLD_MS = 1200;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var partsFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  var longFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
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
    return { envelopeOpened: false, scratched: false, stamps: {}, letterShown: false, simNow: null };
  }

  function load() {
    try {
      return Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE_KEY)) || {});
    } catch (e) {
      return defaults();
    }
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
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
    return vegasDay(ms) >= date;
  }

  function fmtLong(date) {
    return longFmt.format(new Date(date + 'T12:00:00Z'));
  }

  function fmtStamp(iso) {
    return stampFmt.format(new Date(Date.parse(iso)));
  }

  function fmtLeft(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    return d + 'd ' + pad(h) + 'h ' + pad(m) + 'm ' + pad(s % 60) + 's';
  }

  function allRows() {
    var out = [];
    C.days.forEach(function (day) {
      day.rows.forEach(function (r) {
        if (r.at) out.push({ at: r.at, when: r.when, title: r.title, detail: r.detail, ticket: r.ticket, untilAt: r.untilAt, day: day });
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

  function rowKey(r) { return r ? r.at + '|' + r.title : ''; }

  function liveCard(row, kind) {
    var isNow = kind === 'current';
    var card = el('article', 'live-card ' + (isNow ? 'current' : kind === 'next' ? 'next' : 'done'));
    card.appendChild(el('p', 'eyebrow', isNow ? 'Happening now' : kind === 'next' ? 'Next' : 'Earlier'));
    card.appendChild(el(isNow ? 'h2' : 'h3', '', row.title));
    card.appendChild(el('p', 'sub', (row.when ? row.when + ' · ' : '') + fmtLong(row.day.date)));
    if (row.detail) card.appendChild(el('p', 'detail', row.detail));
    if (kind !== 'last' && row.ticket && row.ticket.url) {
      var link = el('a', 'ticket-link', row.ticket.label || 'Tickets');
      link.href = row.ticket.url;
      link.target = '_blank';
      link.rel = 'noopener';
      card.appendChild(link);
    }
    if (kind !== 'last') {
      var clock = el('p', 'countdown', '');
      card.appendChild(clock);
      liveClocks.push({ node: clock, row: row, kind: kind });
    }
    return card;
  }

  function sealedCard(row) {
    var card = el('article', 'live-card next');
    card.appendChild(el('p', 'eyebrow', 'Next'));
    card.appendChild(el('h3', '', 'A sealed plan'));
    card.appendChild(el('p', 'sub', 'Opens at midnight, Las Vegas time, on ' + fmtLong(row.day.date)));
    var clock = el('p', 'countdown', '');
    card.appendChild(clock);
    liveClocks.push({ node: clock, row: row, kind: 'next' });
    return card;
  }

  function updateClocks(t) {
    liveClocks.forEach(function (c) {
      c.node.textContent = c.kind === 'current'
        ? fmtLeft(c.row.endsAt - t) + ' left'
        : 'in ' + fmtLeft(Date.parse(c.row.at) - t);
    });
  }

  function renderNow() {
    var t = now();
    var rows = allRows();
    // Placeholder rows are not plans until they are filled in.
    rows = rows.filter(function (r) { return !isPlaceholder(r.title); });
    var live = livePlans(t, rows);
    var nextOpen = live.next ? dayOpen(live.next.day.date, t) : false;
    var sig = [rowKey(live.last), rowKey(live.current), rowKey(live.next), nextOpen ? '1' : '0'].join('|');

    if (sig !== liveSig) {
      liveSig = sig;
      liveClocks = [];
      var box = $('#now-live');
      box.textContent = '';
      if (live.last) box.appendChild(liveCard(live.last, 'last'));
      if (live.current) box.appendChild(liveCard(live.current, 'current'));
      if (live.next) box.appendChild(nextOpen ? liveCard(live.next, 'next') : sealedCard(live.next));
      $('#now-done').hidden = !live.done;
    }
    updateClocks(t);
  }

  // Rows of links to the airline, the PDF and the Apple Wallet passes.
  function renderTickets() {
    var card = $('#tickets-card');
    var box = $('#ticket-links');
    var rows = (C.tickets || []).filter(function (t) { return t && t.url; });
    card.hidden = !rows.length && !C.baggageNote;
    $('#baggage-info').hidden = !C.baggageNote;
    box.textContent = '';
    rows.forEach(function (t) {
      var link = el('a', 'ticket-row');
      link.href = t.url;
      link.target = '_blank';
      link.rel = 'noopener';
      var body = el('span', 'ticket-row-body');
      body.appendChild(el('span', 'ticket-row-label', t.label));
      if (t.detail) body.appendChild(el('span', 'ticket-row-detail', t.detail));
      link.appendChild(body);
      link.appendChild(el('span', 'ticket-row-arrow', '\u203A'));
      box.appendChild(link);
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
      body.appendChild(el('p', 'step-title', r.title));
      if (r.detail) body.appendChild(el('p', 'step-detail', r.detail));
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
    }

    function abort() {
      if (holding !== id) return;
      cancelAnimationFrame(raf);
      holding = null;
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

  /* ---------- Letter ---------- */

  function renderLetter() {
    var t = now();
    var unlock = Date.parse(C.letter.unlockAt);
    var box = $('#letter-box');
    box.textContent = '';

    if (t < unlock) {
      box.className = 'letter locked';
      box.appendChild(art('wax-seal', 'art'));
      box.appendChild(el('p', '', 'This letter opens at midnight, Las Vegas time, on ' + fmtLong(vegasDay(unlock)) + '.'));
      box.appendChild(el('p', 'countdown', fmtLeft(unlock - t)));
      return;
    }

    box.className = 'letter';
    if (!state.letterShown) {
      state.letterShown = true;
      save();
      react('letter', 'sway');
    }
    box.appendChild(el('h3', '', C.letter.title));
    var paras = (C.letter.paragraphs || []).filter(function (p) { return !isPlaceholder(p); });
    if (!paras.length) paras = ['One more surprise is on its way.'];
    paras.forEach(function (p) { box.appendChild(el('p', '', p)); });
    box.appendChild(el('p', 'signature', C.letter.signature));
  }

  /* ---------- Tabs and live refresh ---------- */

  var RENDER = {
    now: renderNow,
    plans: renderItinerary,
    firsts: renderPassport,
    dice: function () {},
    memories: renderMemories,
    letter: renderLetter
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
    if (activeTab === 'letter') {
      renderLetter();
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
    g.addColorStop(0, '#F3E1A4');
    g.addColorStop(0.5, '#C9A24B');
    g.addColorStop(1, '#E9CE82');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2 * dpr;
    for (var x = -h; x < w; x += 14 * dpr) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    ctx.fillStyle = '#6B1E2E';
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

  // Hearts come in gold, burgundy and rose, each with its own drift and spin.
  var HEART_COLORS = ['var(--gold)', 'var(--burgundy)', '#D98A9A'];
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
      try { localStorage.removeItem(PREVIEW_FLAG); } catch (e) { /* ignore */ }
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
      try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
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
    $('#hotel-name').textContent = C.destination.hotel;
    $('#hotel-address').textContent = C.destination.address;
    $('#baggage').textContent = C.baggageNote;
    $('#baggage-info').addEventListener('click', function () {
      var note = $('#baggage-note');
      note.hidden = !note.hidden;
      this.setAttribute('aria-expanded', note.hidden ? 'false' : 'true');
    });
    renderTickets();
    $('#map-btn').href = 'https://maps.apple.com/?ll=' + C.destination.lat + ',' + C.destination.lng +
      '&q=' + encodeURIComponent(C.destination.hotel);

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
        heartsAt(box, e);
      });
      box.addEventListener('pointermove', function (e) {
        if (pressing && e.target.classList.contains('guide')) heartTrail(box, e);
      });
      box.addEventListener('pointerup', function () { pressing = false; });
      box.addEventListener('pointercancel', function () { pressing = false; });
      box.addEventListener('pointerleave', function () { pressing = false; });
    });
    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('paused', document.hidden);
    });

    setupPreview();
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
