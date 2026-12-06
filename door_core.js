/* Navi Door's rules, kept apart from the camera so they can be tested in plain node (tools/door.test.mjs). What a scan answer
   shows (green VALID, amber ALREADY USED, red INVALID), what an HTTP failure says, whether a decoded QR is a LetsNavi ticket at
   all, the 3-second repeat filter, and the counters for this door session. The server decides every admission; nothing here
   admits anyone. The QR format mirrors navi_backend/src/navi/domain/ticket_codes.py: `navi:ticket:<ticket id>:<8-char code>`. */
(() => {
  'use strict';
  const QR_PREFIX = 'navi:ticket:';
  const CODE_LENGTH = 8;
  const MAX_PAYLOAD = 200; // ScanRequest.qr_payload max_length
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // RFC 4648 base32 (A-Z, 2-7). The backend upper-cases before comparing, so lower case still scans.
  const CODE = new RegExp(`^[A-Za-z2-7]{${CODE_LENGTH}}$`);

  /* The ticket id and code in a decoded QR, or null when it is not a LetsNavi ticket's. Same split as the backend's parse_qr:
     the prefix, then everything up to the last ':' is the ticket id. The backend writes canonical ids and codes, so anything
     else cannot be one of ours and is refused here without a network call. */
  function parseQr(text) {
    if (typeof text !== 'string') return null;
    const t = text.trim();
    if (!t || t.length > MAX_PAYLOAD || !t.startsWith(QR_PREFIX)) return null;
    const rest = t.slice(QR_PREFIX.length), cut = rest.lastIndexOf(':');
    if (cut < 0) return null;
    const ticketId = rest.slice(0, cut), code = rest.slice(cut + 1).trim();
    if (!UUID.test(ticketId) || !CODE.test(code)) return null;
    return { ticketId: ticketId.toLowerCase(), code: code.toUpperCase(), payload: t };
  }
  const looksLikeTicket = text => parseQr(text) !== null;

  /* ---- what the door shows */
  const REASONS = {
    wrong_event: 'This ticket is for a different event.',
    other_organiser: 'This ticket was sold by another organiser.',
    refunded: 'This ticket was refunded.',
    cancelled: 'This ticket was cancelled.',
    expired_code: 'Old code. Ask them to reopen the ticket in LetsNavi.',
    invalid_code: 'This is not a LetsNavi ticket.',
  };
  const typeName = r => (r && r.ticket && typeof r.ticket.ticket_type_name === 'string') ? r.ticket.ticket_type_name : '';

  /* "Used at 8:42 PM" today, "Used Dec 3, 8:42 PM" another day, in the scanner's own time (or `tz`, for tests). */
  function usedLine(iso, now, tz) {
    const t = new Date(iso);
    if (!iso || isNaN(t)) return 'This ticket was scanned in before.';
    const n = now == null ? new Date() : new Date(now), z = tz ? { timeZone: tz } : {};
    const dayOf = d => d.toLocaleDateString('en-US', { year: 'numeric', month: 'numeric', day: 'numeric', ...z });
    const time = t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...z });
    if (dayOf(t) === dayOf(n)) return `Used at ${time}`;
    return `Used ${t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...z })}, ${time}`;
  }

  /* A 200 answer from POST /api/tickets/scans -> {tone, title, line, detail}. Green only when the result and `admitted` agree. */
  function view(r, now, tz) {
    const result = r && r.result;
    if (result === 'admitted' && r.admitted === true)
      return { tone: 'valid', title: 'VALID', line: 'Let them in', detail: typeName(r), result };
    if (result === 'already_used')
      return { tone: 'used', title: 'ALREADY USED', line: usedLine(r.ticket && r.ticket.used_at, now, tz), detail: typeName(r), result };
    if (result === 'admitted')
      return { tone: 'invalid', title: 'NOT CONFIRMED', line: 'The scan was not confirmed. Scan the ticket again.', detail: '', result, retry: true };
    if (Object.prototype.hasOwnProperty.call(REASONS, result))
      return { tone: 'invalid', title: 'INVALID', line: REASONS[result], detail: result === 'refunded' || result === 'cancelled' ? typeName(r) : '', result };
    const msg = r && typeof r.message === 'string' && r.message.trim() ? r.message.trim().slice(0, 160) : 'This ticket could not be checked. Scan it again.';
    return { tone: 'invalid', title: 'INVALID', line: msg, detail: '', result: typeof result === 'string' ? result : 'unknown' };
  }

  /* A decoded QR that is not a LetsNavi ticket: shown at once, nothing sent. */
  const localInvalid = () => ({ tone: 'invalid', title: 'INVALID', line: REASONS.invalid_code, detail: 'Ask for the QR code on their LetsNavi ticket.', result: 'not_navi', local: true });

  /* Any answer that is not a 200: what happened and what to do. `retry` lets the same code be scanned again at once; `halt`
     stops scanning until the person acts (sign in, or leave a door they cannot scan for); `wait` is how long to hold, in ms. */
  function httpView(status, body, retryAfter) {
    const s = +status || 0;
    if (s === 401) return { tone: 'invalid', title: 'SIGN IN', line: 'Sign in to scan tickets.', detail: 'You were signed out. Sign in again, then reopen Navi Door.', http: s, halt: 'signin' };
    if (s === 403) return { tone: 'invalid', title: 'NOT ALLOWED', line: 'You can’t scan for this event', detail: 'Only the team of a business selling tickets for this event can scan them.', http: s, halt: 'forbidden' };
    if (s === 429) {
      const secs = Math.min(30, Math.max(2, Math.round(+retryAfter) || 5));
      return { tone: 'invalid', title: 'SLOW DOWN', line: 'Too many scans at once. Wait a moment, then scan again.', detail: `Scanning again in ${secs} seconds.`, http: s, retry: true, wait: secs * 1000 };
    }
    if (s === 0) return { tone: 'invalid', title: 'NOT CHECKED', line: 'No connection. The ticket was not checked.', detail: 'Check the signal, then scan it again.', http: s, retry: true };
    if (s >= 500) return { tone: 'invalid', title: 'NOT CHECKED', line: 'LetsNavi could not check this ticket.', detail: 'Scan it again in a moment.', http: s, retry: true };
    if (s === 404) return { tone: 'invalid', title: 'NOT CHECKED', line: 'This event was not found.', detail: 'Close Navi Door and open it again from the event.', http: s, halt: 'missing' };
    if (s === 422) return { tone: 'invalid', title: 'INVALID', line: 'That code could not be read. Scan it again.', detail: '', http: s, retry: true };
    const d = body && body.detail;
    return { tone: 'invalid', title: 'NOT CHECKED', line: typeof d === 'string' && d.trim() ? d.trim().slice(0, 160) : 'The ticket was not checked. Scan it again.', detail: '', http: s, retry: true };
  }

  /* The same decoded text is ignored while it keeps being seen within `ms` of the last sighting (UX only: a phone held still
     should not flash the same answer again; the server stays the authority). `mark` restarts the window, e.g. when scanning
     resumes after a result; `forget` lets a code that failed to send be scanned again at once. */
  function makeDeduper(ms = 3000) {
    const last = new Map();
    const prune = now => { for (const [k, at] of last) if (now - at >= ms) last.delete(k); };
    return {
      seen(text, now = Date.now()) {
        prune(now);
        const dup = last.has(text);
        last.set(text, now);
        return dup;
      },
      mark(text, now = Date.now()) { if (text) last.set(text, now); },
      forget(text) { last.delete(text); },
      reset() { last.clear(); },
      size() { return last.size; },
    };
  }

  /* Counters for one door session. HTTP failures are not scans and are not counted. */
  function makeCounters(start) {
    const c = { admitted: 0, used: 0, invalid: 0 };
    if (start) for (const k of Object.keys(c)) c[k] = Math.max(0, Math.floor(+start[k] || 0));
    return {
      add(v) {
        if (!v || v.http != null) return this.snapshot();
        if (v.tone === 'valid') c.admitted++; else if (v.tone === 'used') c.used++; else if (v.tone === 'invalid') c.invalid++;
        return this.snapshot();
      },
      snapshot() { return { ...c, total: c.admitted + c.used + c.invalid }; },
    };
  }

  const isEventId = id => typeof id === 'string' && UUID.test(id);

  window.NAVI_DOORCORE = { QR_PREFIX, CODE_LENGTH, parseQr, looksLikeTicket, view, localInvalid, httpView, usedLine, makeDeduper, makeCounters, isEventId, REASONS };
})();
