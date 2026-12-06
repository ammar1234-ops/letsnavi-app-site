/* Navi Tickets in Atlas, the pure part (4 Dec 2026, ticketing spec §1 B, C, E): prices from cents, what a ticket type's state says,
   how many can be chosen, what an order's status means on screen, when to ask again about a paid order, one Idempotency-Key per
   checkout attempt, the door code's countdown, the host's sales sums, the host forms' checks and the host API's refusals as sentences.
   No DOM and no fetch here, so tools/tickets.test.mjs runs it in plain node. tickets.js, host.js and wallet.js draw from it. */
(function (root) {
  'use strict';
  const MAX_PER_ORDER = 10;          // CreateOrderRequest.quantity le=10 (backend domain/tickets.py)
  const MIN_PAID_CENTS = 50;         // Stripe's smallest USD charge; the backend refuses a paid type below it
  const MAX_PRICE_CENTS = 1000000;   // CreateTicketTypeRequest.price_cents le=1_000_000
  const MAX_CAPACITY = 100000;
  const CODE_WINDOW_S = 30;          // the door code's window (domain/ticket_codes.py)
  const int = v => { const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : 0; };
  const when = v => { if (v == null || v === '') return NaN; const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? t : NaN; };

  /* ---- money. All money is whole cents in the lower-case ISO currency given (contract). */
  function money(cents, currency) {
    const c = int(cents), cur = String(currency || 'usd').toUpperCase();
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(c / 100);
    } catch (e) { return (cur === 'USD' ? '$' : cur + ' ') + (c % 100 ? (c / 100).toFixed(2) : String(c / 100)); }
  }
  /* A ticket's price as a buyer reads it: "Free" for nothing. */
  const price = (cents, currency) => int(cents) <= 0 ? 'Free' : money(cents, currency);
  /* "12.50", "$12", "12" typed by a host, in cents; null when it is not a price. */
  function parsePrice(s) {
    const t = String(s == null ? '' : s).trim().replace(/^\$\s*/, '').replace(/,/g, '');
    if (t === '') return null;
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    const [d, f = ''] = t.split('.');
    return int(d) * 100 + int((f + '00').slice(0, 2));
  }
  /* Cents back into what a host types: 1250 -> "12.50", 1200 -> "12". */
  const priceInput = cents => { const c = int(cents); return c % 100 ? (c / 100).toFixed(2) : String(c / 100); };

  /* ---- a ticket type, as GET /api/events/{id}/tickets gives it: on_sale, remaining, sales_end_at, max_per_person */
  /* {state, text, canBuy}. state: on_sale | few_left | sold_out | ended | not_yet. A type can be on sale with nothing remaining. */
  function typeState(t, now) {
    const x = t || {}, n = now == null ? Date.now() : now, left = Math.max(0, int(x.remaining)), end = when(x.sales_end_at);
    if (!x.on_sale) {
      if (Number.isFinite(end) && end <= n) return { state: 'ended', text: 'Sales have ended', canBuy: false };
      return { state: 'not_yet', text: 'Not on sale yet', canBuy: false };
    }
    if (left <= 0) return { state: 'sold_out', text: 'Sold out', canBuy: false };
    if (left <= 10) return { state: 'few_left', text: left === 1 ? 'Only 1 left' : `Only ${left} left`, canBuy: true };
    return { state: 'on_sale', text: `${left.toLocaleString('en-US')} left`, canBuy: true };
  }
  /* The most one order can take: 1..min(10, max_per_person, remaining); 0 when none can be bought. */
  function qtyMax(t) {
    const x = t || {}, per = int(x.max_per_person) > 0 ? int(x.max_per_person) : MAX_PER_ORDER;
    return Math.max(0, Math.min(MAX_PER_ORDER, per, int(x.remaining)));
  }
  const clampQty = (q, t) => { const hi = qtyMax(t); if (!hi) return 0; return Math.min(hi, Math.max(1, int(q) || 1)); };
  /* The sentence under the stepper when the top is reached, so the + that stops working says why. */
  function qtyLimitText(t) {
    const x = t || {}, hi = qtyMax(x), per = int(x.max_per_person) > 0 ? int(x.max_per_person) : MAX_PER_ORDER;
    if (!hi) return '';
    if (hi === int(x.remaining) && hi < Math.min(per, MAX_PER_ORDER)) return hi === 1 ? 'Only 1 is left.' : `Only ${hi} are left.`;
    if (hi === per && per < MAX_PER_ORDER) return `Up to ${per} per person.`;
    return `Up to ${hi} per order.`;
  }
  const isFree = t => !!(t && (t.is_free || int(t.price_cents) === 0));
  /* Types a buyer can see, the buyable ones first, cheapest first within each (the API already sends cheapest first). */
  function sortTypes(items, now) {
    return (items || []).map((t, i) => ({ t, i, b: typeState(t, now).canBuy ? 0 : 1 })).sort((a, b) => a.b - b.b || a.i - b.i).map(x => x.t);
  }

  /* ---- an order (GET /api/tickets/orders/{id}): what its status means on screen */
  const ORDER = {
    pending: { done: false, ok: false, title: 'Waiting for your payment', text: 'Your seats are held while you pay.' },
    confirmed: { done: true, ok: true, title: 'You’re in', text: 'Your tickets are in your Wallet.' },
    expired: { done: true, ok: false, title: 'Your hold ran out', text: 'The seats were released before the payment arrived. Nothing was charged; start again to buy.' },
    failed: { done: true, ok: false, title: 'The payment did not go through', text: 'Nothing was charged. Try again.' },
    refund_due: { done: true, ok: false, title: 'Refund on its way', text: 'Your payment arrived after the seats were gone. The full amount is being refunded to your card.' },
    refunded: { done: true, ok: false, title: 'Refunded', text: 'This order was refunded in full. No tickets were issued.' }
  };
  function orderView(order) {
    const s = order && order.status, v = ORDER[s];
    return v ? { state: s, ...v } : { state: 'unknown', done: false, ok: false, title: 'Checking your order', text: 'This is taking longer than usual.' };
  }
  /* When to ask again about a paid order after Stripe's sheet said yes: soon at first (the webhook usually lands in seconds), then
     slower; null once two minutes have gone, when the page says the tickets will appear in Wallet instead of spinning forever. */
  function pollDelay(attempt, elapsedMs) {
    if (elapsedMs >= 120000) return null;
    const a = Math.max(0, int(attempt));
    return a < 5 ? 1500 : a < 15 ? 3000 : 5000;
  }
  /* The seat hold's countdown, "9:41", and whether it is gone. */
  function holdLeft(holdExpiresAt, now) {
    const end = when(holdExpiresAt), n = now == null ? Date.now() : now;
    if (!Number.isFinite(end)) return { ms: null, text: '', over: false };
    const ms = Math.max(0, end - n), s = Math.ceil(ms / 1000);
    return { ms, text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, over: ms <= 0 };
  }
  const isTestKey = pk => /^pk_test_/.test(String(pk || ''));

  /* ---- one Idempotency-Key per checkout attempt. The same choice retried (a dropped connection, a double tap) sends the same key, so
     the backend returns the first order and holds nothing more; a different choice, or starting again after a final answer, gets a
     new one. rand: () => a random string (injected so tests are repeatable). Keys are 8 to 128 characters (contract). */
  function keyKeeper(rand) {
    const r = rand || (() => Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 10));
    let cur = null, of = '';
    return {
      key(typeId, qty) { const want = `${typeId}|${int(qty)}`; if (!cur || of !== want) { cur = ('web-tk-' + r()).slice(0, 128); of = want; } return cur; },
      reset() { cur = null; of = ''; },
      get current() { return cur; }
    };
  }

  /* ---- checkout refusals (POST /api/tickets/orders) as what the buyer reads */
  function detailOf(j) {
    const d = j && j.detail;
    if (typeof d === 'string' && d) return d;
    if (d && typeof d.message === 'string' && d.message) return d.message;
    if (Array.isArray(d) && d[0] && d[0].msg) return String(d[0].msg).replace(/^Value error, /, '');
    return '';
  }
  function orderRefusal(status, j) {
    const d = detailOf(j);
    switch (status) {
      case 0: return 'LetsNavi can’t be reached right now. Nothing was charged; try again in a moment.';
      case 401: return 'Sign in to get tickets.';
      case 404: return 'These tickets are no longer available.';
      case 409: return d || 'These tickets can’t be bought right now.';
      case 422: return d || 'That order was not accepted. Check the number of tickets.';
      case 429: return 'Too many tries. Wait a minute and try again.';
      case 502: return 'Payments could not be reached. Nothing was charged; try again.';
      case 503: return d || 'Paid tickets can’t be bought here yet.';
      default: return d || 'That did not go through. Nothing was charged; try again.';
    }
  }

  /* ---- the door code (GET /api/tickets/{id}/code): {expires_at, seconds_left}. The device clock may be wrong, so the deadline is
     counted from when the answer arrived plus the server's seconds_left; expires_at is used only when seconds_left is missing.
     A little grace after the deadline, so the next ask lands in the new window and gets the new code. */
  const GRACE_MS = 400;
  function codeClock(code, receivedAt) {
    const c = code || {}, at = receivedAt == null ? Date.now() : receivedAt;
    let left = Number(c.seconds_left);
    if (!Number.isFinite(left) || left < 0) { const e = when(c.expires_at); left = Number.isFinite(e) ? Math.max(0, (e - at) / 1000) : CODE_WINDOW_S; }
    left = Math.min(left, CODE_WINDOW_S * 3);
    const deadline = at + left * 1000, span = Math.max(left, CODE_WINDOW_S) * 1000;
    return {
      deadline,
      refreshAt: deadline + GRACE_MS,
      // whole seconds still shown, never below 0
      secondsLeft: now => Math.max(0, Math.ceil((deadline - now) / 1000)),
      // how much of the window is left, 1 -> 0, for the ring
      fraction: now => Math.max(0, Math.min(1, (deadline - now) / span)),
      // ms until the next ask; at least 1 s so a server that answers 0 is not asked in a tight loop
      delay: now => Math.max(1000, deadline + GRACE_MS - now)
    };
  }

  /* ---- the host's sales and check-ins (GET /api/host/events/{id}/summary) */
  const pct = (part, whole) => { const w = int(whole); return w > 0 ? Math.max(0, Math.min(100, Math.round(int(part) / w * 100))) : 0; };
  const typesOf = s => (s && (s.ticket_types || s.types || s.items)) || [];
  /* Totals as the backend gives them, else summed from the types. */
  function summaryTotals(s) {
    const t = s && s.totals;
    const sum = k => typesOf(s).reduce((a, x) => a + Math.max(0, int(x[k])), 0);
    const pick = k => t && t[k] != null ? int(t[k]) : sum(k);
    const out = { capacity: pick('capacity'), sold: pick('sold'), held: pick('held'), remaining: pick('remaining'), checked_in: pick('checked_in'), gross_cents: pick('gross_cents') };
    out.checkin_pct = pct(out.checked_in, out.sold);
    out.sold_pct = pct(out.sold, out.capacity);
    return out;
  }
  /* The currency of the summary: its own, else the first type's, else usd. */
  const summaryCurrency = s => String((s && s.currency) || (typesOf(s)[0] && typesOf(s)[0].currency) || 'usd');
  /* One line under the progress bar: "42 of 120 checked in · 35%". */
  function checkinLine(tot) {
    const t = tot || {};
    if (!int(t.sold)) return 'No tickets sold yet.';
    return `${int(t.checked_in).toLocaleString('en-US')} of ${int(t.sold).toLocaleString('en-US')} checked in · ${pct(t.checked_in, t.sold)}%`;
  }
  const SCAN = { admitted: 'Let in', already_used: 'Already used', wrong_event: 'Wrong event', other_organiser: 'Another seller', refunded: 'Refunded', cancelled: 'Cancelled', expired_code: 'Old code', invalid_code: 'Not a ticket', invalid: 'Not valid' };
  const scanWord = r => SCAN[r] || String(r || '').replace(/_/g, ' ');
  const scanOk = r => r === 'admitted';

  /* ---- host forms */
  const CATEGORY_FALLBACK = ['Nightlife', 'Food and Drink', 'Arts and Culture', 'Music', 'Comedy', 'Entertainment', 'Gaming', 'Festivals', 'Sports', 'Outdoor', 'Travel', 'College', 'Hobbies', 'Family'];
  const TITLE_MIN = 3, TITLE_MAX = 140, DESC_MAX = 2000, TYPE_NAME_MAX = 80;
  /* "2026-12-20T19:30" from <input type=datetime-local>, read in the device's own time zone, as an ISO instant; null when empty or bad. */
  function localToIso(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(s || '').trim());
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    // a time the clocks skip (spring forward) comes back as another wall time: refuse it rather than move the event
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3] || d.getHours() !== +m[4] || d.getMinutes() !== +m[5]) return null;
    return d.toISOString();
  }
  /* An ISO instant back into the datetime-local input's text, in the device's time zone. */
  function isoToLocal(iso) {
    const t = when(iso); if (!Number.isFinite(t)) return '';
    const d = new Date(t), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  const httpsUrl = s => { const t = String(s || '').trim(); if (!t) return ''; try { const u = new URL(t); return u.protocol === 'https:' && u.hostname && !u.username && !u.password ? u.href : null; } catch (e) { return null; } };
  /* f: {business_id, title, description, starts_local, ends_local, category, image_url}. Returns {ok, errors: {field: sentence}, body}
     with body ready for POST /api/host/events (or PATCH, with only what is set). */
  function validateEvent(f, opts) {
    const o = opts || {}, now = o.now == null ? Date.now() : o.now, cats = o.categories && o.categories.length ? o.categories : CATEGORY_FALLBACK;
    const x = f || {}, errors = {}, body = {};
    if (!o.editing || x.business_id != null) { if (!x.business_id) errors.business_id = 'Choose which business is hosting.'; else body.business_id = String(x.business_id); }
    const title = String(x.title || '').trim().replace(/\s+/g, ' ');
    if (title.length < TITLE_MIN) errors.title = `Give the event a name of at least ${TITLE_MIN} characters.`;
    else if (title.length > TITLE_MAX) errors.title = `Keep the name under ${TITLE_MAX} characters.`;
    else body.title = title;
    const desc = String(x.description || '').trim();
    if (desc.length > DESC_MAX) errors.description = `Keep the description under ${DESC_MAX.toLocaleString('en-US')} characters.`;
    else body.description = desc || null;
    const start = localToIso(x.starts_local), end = x.ends_local ? localToIso(x.ends_local) : null;
    if (!start) errors.starts_at = 'Choose when the event starts.';
    else if (Date.parse(start) <= now && !(o.editing && o.started)) errors.starts_at = 'The start has to be in the future.';
    else body.starts_at = start;
    if (x.ends_local && !end) errors.ends_at = 'That end time is not a real time.';
    else if (end && start && Date.parse(end) <= Date.parse(start)) errors.ends_at = 'The end has to be after the start.';
    else body.ends_at = end;
    if (!x.category || cats.indexOf(x.category) < 0) errors.category = 'Choose a category.'; else body.category = x.category;
    const img = httpsUrl(x.image_url);
    if (img === null) errors.image_url = 'Use an image link that starts with https://.'; else body.image_url = img || null;
    return { ok: !Object.keys(errors).length, errors, body };
  }
  /* f: {name, price (typed dollars), capacity, max_per_person, sales_start_local, sales_end_local}. opts: {now, eventEndsAt,
     eventStartsAt, sold, held (editing: capacity can't go below them), editing, canTakePayments}. Body for POST/PATCH ticket types. */
  function validateTicketType(f, opts) {
    const o = opts || {}, x = f || {}, errors = {}, body = {};
    const name = String(x.name || '').trim().replace(/\s+/g, ' ');
    if (!name) errors.name = 'Name the ticket, like General admission.';
    else if (name.length > TYPE_NAME_MAX) errors.name = `Keep the name under ${TYPE_NAME_MAX} characters.`;
    else body.name = name;
    if (!o.editing) {
      const cents = parsePrice(x.price);
      if (cents == null) errors.price = 'Type a price like 12.50, or 0 for free.';
      else if (cents !== 0 && cents < MIN_PAID_CENTS) errors.price = 'A paid ticket has to cost at least $0.50. Use 0 for free.';
      else if (cents > MAX_PRICE_CENTS) errors.price = 'That price is too high for one ticket.';
      else if (cents > 0 && o.canTakePayments === false) errors.price = 'Set up payments for this business before selling paid tickets. Free tickets work now.';
      else { body.price_cents = cents; body.currency = 'usd'; }
    }
    const cap = Number(x.capacity), floor = Math.max(1, int(o.sold) + int(o.held));
    if (!Number.isInteger(cap) || cap < 1) errors.capacity = 'Capacity is a whole number, 1 or more.';
    else if (cap > MAX_CAPACITY) errors.capacity = `Capacity can be at most ${MAX_CAPACITY.toLocaleString('en-US')}.`;
    else if (o.editing && cap < floor) errors.capacity = `${floor.toLocaleString('en-US')} are already sold or held, so capacity can’t go below that.`;
    else body.capacity = cap;
    if (x.max_per_person !== '' && x.max_per_person != null) {
      const per = Number(x.max_per_person);
      if (!Number.isInteger(per) || per < 1 || per > MAX_PER_ORDER) errors.max_per_person = `Per person is 1 to ${MAX_PER_ORDER}.`;
      else body.max_per_person = per;
    }
    const ss = x.sales_start_local ? localToIso(x.sales_start_local) : null, se = x.sales_end_local ? localToIso(x.sales_end_local) : null;
    if (x.sales_start_local && !ss) errors.sales_start_at = 'That start of sales is not a real time.';
    if (x.sales_end_local && !se) errors.sales_end_at = 'That end of sales is not a real time.';
    if (ss && se && Date.parse(ss) >= Date.parse(se)) errors.sales_end_at = 'Sales have to end after they start.';
    const evEnd = when(o.eventEndsAt) || when(o.eventStartsAt);
    if (se && Number.isFinite(evEnd) && Date.parse(se) > evEnd) errors.sales_end_at = 'Sales can’t end after the event does.';
    if (ss && Number.isFinite(evEnd) && Date.parse(ss) >= evEnd) errors.sales_start_at = 'Sales have to start before the event ends.';
    // a window left empty is not sent: the backend keeps a set window (it can be moved, never cleared) and opens one left unset
    if (!errors.sales_start_at && ss) body.sales_start_at = ss;
    if (!errors.sales_end_at && se) body.sales_end_at = se;
    return { ok: !Object.keys(errors).length, errors, body };
  }

  /* ---- host API refusals (spec §4: 401 signed out, 403 not a host of that business, 404 an event the caller can't see,
     409 a rule refusal with a sentence, 422 validation) */
  function hostRefusal(status, j, fallback) {
    const d = detailOf(j);
    switch (status) {
      case 0: return 'LetsNavi can’t be reached right now. Try again in a moment.';
      case 401: return 'Sign in to host events.';
      case 403: return 'Only owners and managers of a verified business can do that.';
      case 404: return 'That event isn’t one of yours, or it no longer exists.';
      case 409: return d || 'That can’t be done right now.';
      case 422: return d || 'Some of that is not accepted. Check the fields and try again.';
      case 429: return 'Too many tries. Wait a minute and try again.';
      case 502: return 'Stripe could not be reached. Try again in a moment.';
      case 503: return d || 'This is not available on LetsNavi yet.';
      default: return d || fallback || 'That did not work. Try again.';
    }
  }
  /* An event's hosting status as a word and whether it can be published or cancelled. */
  /* HostEvent.source: navi_host (made here, the host's to edit) or listing (a provider's event the business sells tickets for, whose
     status is null and whose details are not the host's to change; only its tickets are). */
  const EVENT_STATUS = { draft: 'Draft', published: 'Published', cancelled: 'Cancelled' };
  function eventActions(ev) {
    const s = ev && ev.status, mine = !!ev && ev.source !== 'listing' && !!s;
    return { word: EVENT_STATUS[s] || 'Listing', canPublish: mine && s === 'draft', canCancel: mine && (s === 'draft' || s === 'published'), canEdit: mine && s !== 'cancelled',
      canAddTickets: !!ev && s !== 'cancelled' && ev.event_status !== 'cancelled' };
  }
  /* The event's ticket types (HostEvent.ticket_types: the editable fields) with their sales from the summary (TypeSummary, keyed by
     ticket_type_id: checked_in and gross_cents, and the freshest sold, held, remaining). A type only in the summary still shows. */
  function mergeTypes(types, summary) {
    const by = new Map(typesOf(summary).map(x => [String(x.ticket_type_id || x.id), x])), seen = new Set(), out = [];
    for (const t of types || []) {
      const s = by.get(String(t.id)) || {}; seen.add(String(t.id));
      out.push({ ...t, sold: s.sold != null ? s.sold : t.sold, held: s.held != null ? s.held : t.held, remaining: s.remaining != null ? s.remaining : t.remaining,
        checked_in: int(s.checked_in), gross_cents: int(s.gross_cents), active: t.active != null ? t.active : s.active });
    }
    for (const [id, s] of by) if (!seen.has(id)) out.push({ id, name: s.name, price_cents: s.price_cents, currency: s.currency, capacity: s.capacity, sold: s.sold, held: s.held,
      remaining: s.remaining, checked_in: int(s.checked_in), gross_cents: int(s.gross_cents), active: s.active });
    return out;
  }

  const api = {
    MAX_PER_ORDER, MIN_PAID_CENTS, CODE_WINDOW_S, CATEGORY_FALLBACK,
    money, price, parsePrice, priceInput,
    typeState, qtyMax, clampQty, qtyLimitText, isFree, sortTypes,
    orderView, pollDelay, holdLeft, isTestKey, keyKeeper, orderRefusal, detailOf,
    codeClock,
    pct, summaryTotals, summaryCurrency, typesOf, checkinLine, scanWord, scanOk,
    localToIso, isoToLocal, httpsUrl, validateEvent, validateTicketType, hostRefusal, eventActions, mergeTypes
  };
  root.NAVI_TICKETCORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
