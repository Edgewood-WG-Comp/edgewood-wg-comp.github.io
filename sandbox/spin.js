/* SOS Crew loading spinner: a flag, rifle or sabre (picked at random) spinning while a page or a save is waiting.
 *   sosSpin(text)      → HTML for an inline spinner (used for "Loading\u2026" spots)
 *   any API call that takes longer than a moment shows a small spinner pill at the bottom of the screen.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved. */
(function () {
  // Each prop is drawn around its spin point (0,0) in a 100×100 box. Original drawings.
  var PROPS = {
    // Spins clockwise, so the silk is drawn on the left of the pole: it trails the pole like a real spin (Nov 25, guard director)
    flag: '<g transform="scale(-.8,.8)"><rect x="-3" y="-44" width="6" height="88" rx="3" fill="#D4D4D8"/><circle cx="0" cy="44" r="4" fill="#A1A1AA"/><circle cx="0" cy="-44" r="4" fill="#A1A1AA"/>' +
      '<path d="M3 -42 C 22 -46, 30 -30, 44 -36 L 44 -6 C 30 0, 22 -16, 3 -12 Z" fill="#C8102E"/><path d="M3 -27 C 22 -31, 30 -15, 44 -21 L 44 -6 C 30 0, 22 -16, 3 -12 Z" fill="#F4F4F5"/></g>',
    rifle: '<g transform="rotate(-8)"><path d="M-44 -6 L 24 -6 L 46 -3 L 46 4 L 22 4 L 15 15 L 1 15 L 6 4 L -44 4 Z" fill="#FFFFFF" stroke="#1B1B1E" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="-32" y="-6" width="6" height="10" fill="#C8102E"/><rect x="-8" y="-6" width="6" height="10" fill="#C8102E"/><rect x="31" y="-5" width="5" height="9" fill="#F4F4F5"/>' +
      '<path d="M8 -6 L 8 -11 L 14 -11" fill="none" stroke="#1B1B1E" stroke-width="3" stroke-linecap="round"/><path d="M-40 4 Q -12 22 18 4" fill="none" stroke="#15803D" stroke-width="2.5"/></g>',
    sabre: '<g transform="rotate(10)"><path d="M-12 -2 C 6 -5, 26 -7, 46 -14 C 30 -3, 10 3, -12 3 Z" fill="#E5E7EB" stroke="#9CA3AF" stroke-width="1.5"/>' +
      '<rect x="-16" y="-9" width="4" height="18" rx="2" fill="#F4F4F5"/><rect x="-36" y="-3" width="20" height="6" rx="3" fill="#C8102E"/>' +
      '<path d="M-16 -8 C -28 -16, -38 -10, -38 -3" fill="none" stroke="#F4F4F5" stroke-width="2.5"/><circle cx="-38" cy="0" r="3.5" fill="#F4F4F5"/></g>'
  };
  var NAMES = Object.keys(PROPS), last = '';
  function pick() { var n; do { n = NAMES[Math.floor(Math.random() * NAMES.length)]; } while (n === last && NAMES.length > 1); last = n; return n; }
  function svg(size) {
    var n = pick();
    return '<svg class="sos-spin sos-' + n + '" width="' + size + '" height="' + size + '" viewBox="-50 -50 100 100" aria-hidden="true"><g class="sos-rot">' + PROPS[n] + '</g></svg>';
  }
  var css = '.sos-load{display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--sub,#5F5F68);font-size:14px;padding:18px 0}' +
    '.sos-rot{transform-origin:0 0;animation:sosSpin 1.1s cubic-bezier(.45,.05,.55,.95) infinite}' +
    '.sos-flag .sos-rot{animation-duration:1.3s}.sos-sabre .sos-rot{animation-duration:.9s}' +
    '@keyframes sosSpin{from{transform:rotate(0)}to{transform:rotate(360deg)}}' +
    '.sos-flag{animation:sosToss 2.6s ease-in-out infinite}@keyframes sosToss{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}' +
    '#sos-busy{position:fixed;left:50%;bottom:18px;transform:translate(-50%,20px);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:9999;' +
    'background:#111113;color:#fff;border-radius:18px;padding:6px 16px 6px 8px;max-width:min(92vw,420px);display:flex;align-items:center;gap:8px;font:600 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)}' +
    '#sos-busy svg{flex:0 0 auto}#sos-busy.on{opacity:1;transform:translate(-50%,0)}' +
    '@media (prefers-reduced-motion:reduce){.sos-rot,.sos-flag{animation:none}}';
  function inject() {
    if (document.getElementById('sos-spin-css')) return;
    var st = document.createElement('style'); st.id = 'sos-spin-css'; st.textContent = css; document.head.appendChild(st);
  }
  /* Act as (admins): ?as=<kind>:<code>&asl=<label> opens this tab as someone else. Kept in this tab only; a banner says so. */
  (function () {
    try {
      var m = location.search.match(/[?&]as=(fam|guide|lead|track|unit):([A-Za-z0-9]+)/), l = location.search.match(/[?&]asl=([^&]*)/), me = location.search.match(/[?&]asme=([A-Za-z0-9-]+)/);
      if (m) {   // asme (Dec 14): the person a guide link acts as (station screens are per person)
        sessionStorage.setItem('sosActAs', JSON.stringify({ kind: m[1], code: m[2].toUpperCase(), me: me ? me[1].toUpperCase() : '', label: l ? decodeURIComponent(l[1].replace(/\+/g, ' ')) : m[2] }));
        history.replaceState(null, '', location.pathname + location.hash);
      }
      var a = JSON.parse(sessionStorage.getItem('sosActAs') || 'null');
      window.sosActAs = function (kinds) { return a && (!kinds || kinds.indexOf(a.kind) >= 0) ? a : null; };
      if (a) {
        var bar = function () {
          if (document.getElementById('sos-as')) return;
          var d = document.createElement('div'); d.id = 'sos-as';
          d.style.cssText = 'position:sticky;top:0;z-index:9998;background:#B91C1C;color:#fff;font:600 14px system-ui,sans-serif;padding:8px 12px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap';
          d.innerHTML = '<span>Acting as <b></b> · changes are real</span><button style="border:0;border-radius:99px;padding:4px 12px;font:inherit;cursor:pointer">Stop</button>';
          d.querySelector('b').textContent = a.label;
          d.querySelector('button').onclick = function () { sessionStorage.removeItem('sosActAs'); try { window.close(); } catch (e) {} location.href = 'admin.html'; };
          document.body.insertBefore(d, document.body.firstChild);
        };
        if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
      }
    } catch (e) { window.sosActAs = function () { return null; }; }
  })();
  window.sosSpin = function (text) { return '<div class="sos-load">' + svg(64) + '<div>' + (text || 'Loading\u2026') + '</div></div>'; };
  // the page's own "Loading\u2026" placeholder
  function fillPlaceholders() {
    inject();
    Array.prototype.forEach.call(document.querySelectorAll('p.loading'), function (p) { p.outerHTML = window.sosSpin(p.textContent.trim()); });
  }
  fillPlaceholders();   // the placeholder sits above this script in the page
  // a small spinner pill whenever a call to the server takes more than a moment
  var pending = 0, timer = null, pill = null;
  function show() {
    inject();
    if (!pill) { pill = document.createElement('div'); pill.id = 'sos-busy'; pill.setAttribute('role', 'status'); document.body.appendChild(pill); }
    pill.innerHTML = svg(30) + '<span>Working\u2026</span>'; pill.offsetWidth; pill.className = 'on';
  }
  function hide() { if (pill) pill.className = ''; }
  var api = (window.SOS && window.SOS.API) || '';
  /* Calls to the server: a spinner pill if it takes a moment, and when the server is busy (Google's limits, a dropped connection,
   * a page that isn't our JSON) quietly try again a few times instead of showing an error. */
  var BUSY = 'Lots of traffic right now. Lots of guards are doing drop spins. Retrying\u2026';
  var WAIT = [1500, 3000, 5000, 8000, 10000];
  function say(t) { if (pill) { var sp = pill.querySelector('span'); if (sp) sp.textContent = t; } }
  if (window.fetch) {
    var f0 = window.fetch;
    window.fetch = function (url, opt) {
      var u = String(url && url.url || url || '');
      var mine = (api && u.indexOf(api) === 0) || /\/api$/.test(u) || u.indexOf('script.google.com') >= 0;
      if (!mine) return f0.apply(this, arguments);
      var body = opt && typeof opt.body === 'string' ? opt.body : '';
      if (body && window.sosActAs && sosActAs()) {   // acting as someone: send the admin's sign-in so the server notes it was an admin, on their behalf
        try { var pre = (window.SOS && window.SOS.ENV === 'LIVE') ? '' : 'sbx_', at = localStorage.getItem(pre + 'sosAdminTok') || sessionStorage.getItem(pre + 'sosAdminTok') || '';
          var jb = JSON.parse(body); if (jb.action !== 'config' && at) { jb.actingAdmin = at; body = JSON.stringify(jb); opt = Object.assign({}, opt, { body: body }); arguments[1] = opt; } } catch (e) {}
      }
      var quiet = /"action":"(board|ping)"|"_bg":1/.test(body);   // the board's 15-second refresh and quiet re-checks: no pill
      // Dec 2026 (from the Hub): a read that hangs is given up after 45 s and tried again, so a dead request can't spin forever.
      // Changes are never cut off (the server may still be saving it; a second try could do it twice).
      var act = (body.match(/"action":"(\w+)"/) || [])[1] || '', read = /^(config|ping|family|day|board|lead|admin(Who|Day|Family|Short|Flags|Hat|Shirts|Bg|Setup|Access|Units|Search|ActAs))$/.test(act);
      var self = this, args = arguments, tries = 0;
      if (!quiet) { pending++; if (!timer) timer = setTimeout(function () { timer = null; if (pending) show(); }, 350); }
      function done() { if (quiet) return; pending = Math.max(0, pending - 1); if (!pending) { clearTimeout(timer); timer = null; hide(); } }
      function again() {
        if (tries >= WAIT.length) return null;
        if (!quiet) { show(); say(BUSY); }
        return new Promise(function (res) { setTimeout(res, WAIT[tries++]); }).then(attempt);
      }
      function ok(text) { return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json' } }); }
      function attempt() {
        var ac = read && typeof AbortController !== 'undefined' ? new AbortController() : null, tmo = 0;
        if (ac) { args[1] = Object.assign({}, args[1] || {}, { signal: ac.signal }); tmo = setTimeout(function () { try { ac.abort(); } catch (e) {} }, 45000); }
        return f0.apply(self, args).then(function (r) {
          return r.text().then(function (text) {
            clearTimeout(tmo);
            var j = null; try { j = JSON.parse(text); } catch (e) {}
            if (j && !j.busy) return ok(text);
            return again() || ok(JSON.stringify({ error: 'Still really busy. Give it a minute and try again.' }));
          });
        }).catch(function () { clearTimeout(tmo); return again() || ok(JSON.stringify({ error: 'Can\'t reach SOS Crew right now. Check your connection and try again.' })); });
      }
      return attempt().then(function (r) { done(); return r; }, function (e) { done(); throw e; });
    };
  }
})();
