/* SOS Crew – the Assign board on the admin page: every spot is a card, everyone on it is a pill to drag.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * sosAssign(o): o.app (page root), o.call (server request), o.board() (the adminBoard answer, or null when another screen is
 * open), o.canEdit(), o.drawn() (a drag ended), o.reload(). Returns { html, loaded, busy, dragging }.
 * Mouse: drag a pill. Touch: press and hold, then drag. Or tap a pill, then "Move here" (also works from the keyboard).
 * A move shows at once; the server is told in the background, one move at a time, and the board reloads if one is refused. */
(function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  /** What a student is called on the admin screens: Guard or Percussion from their group, else Student. */
  window.sosStudent = function (group) { return [/guard/i.test(group) && 'Guard', /percussion/i.test(group) && 'Percussion'].filter(Boolean).join(', ') || 'Student'; };
  window.sosAssign = function (o) {
    var app = o.app, q = '', sel = null, drag = null, press = null, byUid = {}, uid = 0, chain = Promise.resolve(), pending = 0, toast = null, toastT = 0, skipClick = false, stale = false, asks = {};

    function counted(p) { return p.status === 'Signed up' || p.status === 'Checked in'; }
    function shiftOf(p) { return o.board().shifts.filter(function (s) { return s.people.indexOf(p) >= 0; })[0] || null; }
    function spotsOf(pid) { return o.board().shifts.filter(function (s) { return s.people.some(function (p) { return p.personId === pid && counted(p); }); }); }
    /** Stations this person is on at the same time as this shift. */
    function clashes(p, s) { return spotsOf(p.personId).filter(function (x) { return x !== s && x.start < s.end && s.start < x.end; }); }
    function byName(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }
    function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

    // ---------- spots people checked (Dec 26): ★ = on a spot they checked; "Anywhere" = happy to help anywhere
    function wants(pid) { var w = o.board().wants; return (w && w[pid]) || []; }
    function saidOn(pid, s) { var m = o.board().said; return ((m && m[pid]) || {})[s.id] || ''; }   // Dec 28: the comment they left with a checked spot
    function wantsIt(p, s) { return wants(p.personId).indexOf(s.id) >= 0; }
    function wantNames(p) { var w = wants(p.personId), seen = {}, l = o.board().shifts.filter(function (s) { return w.indexOf(s.id) >= 0 && !seen[s.station] && (seen[s.station] = 1); }).map(function (s) { return s.station; }).sort(); return w.indexOf('ANY') >= 0 ? l.concat('Anywhere') : l; }
    function brief(l, n) { return l.slice(0, n).join(', ') + (l.length > n ? ' +' + (l.length - n) : ''); }
    /** Everyone who checked this spot and isn't on it: people with no spot that day first. */
    function askers(s) {
      var d = o.board(), seen = {}, out = [], add = function (p, placed) { if (seen[p.personId] || !wantsIt(p, s)) return; seen[p.personId] = 1; out.push({ name: p.name, placed: placed, said: saidOn(p.personId, s) }); };
      s.people.forEach(function (p) { if (counted(p)) seen[p.personId] = 1; });
      d.pool.forEach(function (p) { add(p, ''); });
      d.shifts.forEach(function (x) { if (x !== s) x.people.forEach(function (p) { if (counted(p)) add(p, x.station); }); });
      return out;
    }
    // ---------- drawing
    function pill(p, s) {
      if (!p.uid) p.uid = ++uid; byUid[p.uid] = p;
      var two = s && counted(p) ? clashes(p, s) : [], fixed = !o.canEdit() || (s && !counted(p));
      var wn = o.board().interest ? wantNames(p) : [], star = s && counted(p) && wantsIt(p, s);
      var tip = [p.type, p.group, p.family, !s && p.was ? 'was on ' + p.was : '', two.length ? 'also on ' + two.map(function (x) { return x.station; }).join(', ') : '', s && p.status !== 'Signed up' ? p.status : '', wn.length ? 'checked: ' + wn.join(', ') : ''].filter(String).join(' · ');
      return '<button type="button" class="apill' + (p.type === 'Student' ? ' stu' : '') + (two.length ? ' two' : '') + (fixed ? ' fixed' : '') + (sel === p ? ' sel' : '') + (hit(p) ? '' : ' dim') + '" data-uid="' + p.uid + '" title="' + esc(tip) + '"' + (fixed ? ' tabindex="-1"' : ' aria-pressed="' + (sel === p) + '"') + '>' +
        (star ? '<i class="star" aria-label="checked this spot">★</i>' : '') + esc(p.name) + (p.type === 'Student' ? '<i>' + sosStudent(p.group) + '</i>' : '') + (two.length ? '<i class="w2">' + (two.length + 1) + ' spots</i>' : '') + (s && p.status === 'Checked in' ? '<i>in ✓</i>' : '') + (s && p.status === 'No-show' ? '<i>no-show</i>' : '') + (!s && p.was ? '<i>was ' + esc(p.was) + '</i>' : '') + (!s && wn.length ? '<i class="wn">★ ' + esc(brief(wn, 2)) + '</i>' : '') + '</button>';
    }
    function hit(p) { return !q || p.name.toLowerCase().indexOf(q.toLowerCase()) >= 0; }
    function card(s, many) {
      var n = s.people.filter(counted).length, open = s.spots - n, kids = s.people.filter(function (p) { return counted(p) && p.type === 'Student'; }).length;
      var rule = [many ? s.label : '', s.who === 'Anyone' ? '' : s.who === 'Assigned' ? 'Coordinators fill this' : s.who, s.adults ? 'at least ' + plural(s.adults, 'adult') : '', s.notes].filter(String).join(' · ');
      var short = s.adults && n - kids < s.adults && open < s.adults - (n - kids);
      var ask = o.board().interest ? askers(s) : [], free = ask.filter(function (x) { return !x.placed; });
      return '<section class="spot ' + (sel && wantsIt(sel, s) ? 'want ' : '') + (open < 0 ? 'over' : open === 0 ? 'full' : n ? 'part' : 'none') + '" data-drop="' + esc(s.id) + '"><div class="sphead"><h3>' + esc(s.station) + '</h3><b class="spn">' + n + '/' + s.spots + '</b></div>' +
        (rule ? '<div class="sprule">' + esc(rule) + '</div>' : '') +
        '<div class="spills">' + s.people.slice().sort(byName).map(function (p) { return pill(p, s); }).join('') +
        (open > 0 ? '<span class="aopen">' + open + ' open</span>' : open < 0 ? '<span class="aover">' + -open + ' too many</span>' : '') + '</div>' +
        s.people.filter(function (p) { return counted(p) && saidOn(p.personId, s); }).map(function (p) { return '<div class="sprule said">' + esc(p.name) + ': “' + esc(saidOn(p.personId, s)) + '”</div>'; }).join('') +
        (short ? '<div class="sprule warn">Needs more adults</div>' : '') +
        (s.hat.length ? '<div class="sprule">In the hat: ' + esc(s.hat.join(', ')) + '</div>' : '') +
        (ask.length ? '<details class="sprule ask"' + (asks[s.id] ? ' open' : '') + ' data-ask="' + esc(s.id) + '"><summary>★ ' + ask.length + ' more checked this' + (free.length ? ' · ' + free.length + ' without a spot' : '') + (ask.some(function (x) { return x.said; }) ? ' · ' + plural(ask.filter(function (x) { return x.said; }).length, 'comment') : '') + '</summary>' + ask.map(function (x) { return '<div>' + esc(x.name) + (x.placed ? ' <span>on ' + esc(x.placed) + '</span>' : ' <b>no spot</b>') + (x.said ? '<div class="said">“' + esc(x.said) + '”</div>' : '') + '</div>'; }).join('') + '</details>' : '') +
        (sel && s.people.indexOf(sel) < 0 ? '<button type="button" class="sm here" data-a="here">Move here</button>' : '') + '</section>';
    }
    /** The cards, grouped under whoever is in charge of them once the tree has someone in it (Admin › In charge). */
    function spots(list, draw) {
      var g = o.board().groups || [], used = [], grid = function (l, more) { return '<div class="aspots">' + l.map(draw).join('') + (more || '') + '</div>'; };
      if (!g.length) return grid(list);
      var parts = g.map(function (x) {
        var l = [], own = Object.keys(x.notes || {}).map(function (st) { return '<section class="spot own"><div class="sphead"><h3>' + esc(st) + '</h3><b class="spn">no volunteers</b></div><div class="sprule">' + esc(x.notes[st]) + '</div></section>'; }).join('');
        x.stations.forEach(function (st) { list.forEach(function (s) { if (s.station.trim().toLowerCase() === st.trim().toLowerCase() && used.indexOf(s) < 0) { l.push(s); used.push(s); } }); });
        return l.length || own ? '<section class="agroup' + (x.depth > 1 ? ' deep' : '') + '"><h2>' + esc(x.name) + (x.up ? '<small>reports to ' + esc(x.up) + '</small>' : '') + '</h2>' + grid(l, own) + '</section>' : '';
      }).join(''), left = list.filter(function (s) { return used.indexOf(s) < 0; });
      return '<div class="agroups">' + parts + (left.length ? '<section class="agroup nobody"><h2>Nobody in charge yet</h2>' + grid(left) + '</section>' : '') + '</div>';
    }
    function inner() {
      var d = o.board(), all = {}, two = {}, open = 0, over = 0, count = {};
      var queue = d.pool.filter(function (p) { return p.was; }), rest = d.pool.filter(function (p) { return !p.was; });
      var keen = d.interest ? rest.filter(function (p) { return wantNames(p).length; }) : []; if (d.interest) rest = rest.filter(function (p) { return keen.indexOf(p) < 0; });
      byUid = {};
      d.shifts.forEach(function (s) {
        count[s.station] = (count[s.station] || 0) + 1;
        var n = 0; s.people.forEach(function (p) { if (!counted(p)) return; n++; all[p.personId] = 1; if (clashes(p, s).length) two[p.personId] = 1; });
        open += Math.max(0, s.spots - n); over += Math.max(0, n - s.spots);
      });
      var twoN = Object.keys(two).length, list = d.shifts.slice().sort(function (a, b) { return a.station === b.station ? a.start - b.start : a.station < b.station ? -1 : 1; });
      return '<div class="asum"><b>' + plural(Object.keys(all).length, 'person').replace('persons', 'people') + '</b> ' + (d.interest ? 'on a spot' : 'signed up') + ' · <b>' + open + '</b> open · <b>' + over + '</b> too many' + (twoN ? ' · <b class="w2t">' + twoN + '</b> on two spots at once' : '') + '</div>' +
        (o.canEdit() ? '<p class="muted ahow">Drag a name to another spot, or tap it and then tap <b>Move here</b>. On a phone, press and hold to drag. Nobody is emailed.' + (d.interest ? ' <b>★</b> marks a spot the person checked. While you\'re moving someone, the spots they checked are outlined in green.' : '') + '</p>' : '') +
        '<div class="aboard">' + spots(list, function (s) { return card(s, count[s.station] > 1); }) +
        '<aside class="apool" data-drop="">' +
        '<input id="aq" type="search" placeholder="Find a name" aria-label="Find a name" value="' + esc(q) + '">' +
        (sel && shiftOf(sel) ? '<button type="button" class="sm here" data-a="here">Take off their spot</button>' : '') +
        '<div class="sphead"><h3>To place</h3><b class="spn' + (queue.length ? ' has' : '') + '">' + queue.length + '</b></div>' +
        '<div class="spills aqueue">' + (queue.length ? queue.map(function (p) { return pill(p, null); }).join('') : '<span class="ahint">' + (o.canEdit() ? 'Drag someone here to take them off their spot. They wait here until you place them.' : 'Nobody is waiting.') + '</span>') + '</div>' +
        (d.interest ? '<div class="sphead"><h3>Checked spots, not assigned</h3><b class="spn' + (keen.length ? ' has' : '') + '">' + keen.length + '</b></div><div class="spills akeen">' + (keen.length ? keen.map(function (p) { return pill(p, null); }).join('') : '<span class="ahint">Everyone who checked a spot has one.</span>') + '</div>' : '') +
        '<div class="sphead"><h3>' + (d.interest ? 'Haven\'t checked any' : 'Not signed up') + '</h3><b class="spn">' + rest.length + '</b></div>' +
        '<div class="spills arest">' + (rest.length ? rest.map(function (p) { return pill(p, null); }).join('') : '<span class="muted">Everyone else has a spot.</span>') + '</div></aside></div>' + bar();
    }
    function bar() {
      if (sel) return '<div class="abar" role="status"><span>Moving <b>' + esc(sel.name) + '</b></span><button type="button" class="sm" data-a="cancel">Cancel</button></div>';
      if (toast) return '<div class="abar ' + (toast.kind || '') + '" role="status"><span>' + esc(toast.text) + '</span>' + (toast.undo ? '<button type="button" class="sm" data-a="undo">Undo</button>' : '') + '</div>';
      return '';
    }
    function draw() {
      var el = document.getElementById('assign'); if (!el || !o.board()) return;
      var pools = ['.arest', '.akeen'], tops = pools.map(function (c) { var x = el.querySelector(c); return x ? x.scrollTop : 0; }), typing = document.activeElement && document.activeElement.id === 'aq';
      el.innerHTML = inner();
      pools.forEach(function (c, i) { var x = el.querySelector(c); if (x) x.scrollTop = tops[i]; });
      if (typing) { var i = document.getElementById('aq'); i.focus(); i.setSelectionRange(q.length, q.length); }
    }
    function say(text, kind, undo) { toast = { text: text, kind: kind, undo: undo }; clearTimeout(toastT); toastT = setTimeout(function () { toast = null; if (!drag) draw(); }, kind === 'err' ? 15000 : 12000); }

    // ---------- moving. to = a shift, or null for the no-spot list
    function send(job, after) {
      pending++;
      chain = chain.then(job).then(function (r) {
        pending--;
        if (r && r.error) { say(r.error, 'err'); stale = true; }
        else if (after) after(r || {});
        if (stale && !pending) { stale = false; o.reload(); }
        if (!drag) draw();
      });
    }
    function move(p, to, undoing) {
      var d = o.board(), from = shiftOf(p); sel = null;
      if (from === to) return draw();
      if (to && to.people.some(function (x) { return x.personId === p.personId; })) { say(p.name + ' is already on ' + to.station + '.', 'err'); return draw(); }
      if (from) from.people.splice(from.people.indexOf(p), 1); else d.pool.splice(d.pool.indexOf(p), 1);
      if (to) { if (!from) p.status = 'Signed up'; p.was = ''; to.people.push(p); to.hat = to.hat.filter(function (n) { return n !== p.name; }); }
      else if (!spotsOf(p.personId).length) { p.was = from.station; d.pool.push(p); d.pool.sort(byName); }
      // taking someone off one of two spots can't be undone by dragging back from the list, so there's no Undo for that
      var undo = undoing || (!to && d.pool.indexOf(p) < 0) ? null : function () { move(p, from, true); };
      say(undoing ? 'Put back.' : p.name + (to ? ' is on ' + to.station + '.' : ' is off ' + from.station + '.'), '', undo);
      draw();
      if (from && to) send(function () { return o.call({ action: 'adminMove', signupId: p.signupId, shiftId: to.id }); }, function (r) { if (r.note) say(p.name + ' is on ' + to.station + ', which is meant for: ' + r.note + '.', 'warn', undo); });
      else if (to) send(function () { return o.call({ action: 'adminClaim', shiftId: to.id, personId: p.personId, override: true, overfill: true }).then(function (r) { if (r.id) p.signupId = r.id; return r; }); });
      else send(function () { return o.call({ action: 'adminCancel', signupId: p.signupId }).then(function (r) { if (!r.error) p.signupId = ''; return r; }); });
    }
    function dropOn(p, el) { var id = el.getAttribute('data-drop'), to = id ? o.board().shifts.filter(function (s) { return s.id === id; })[0] : null; move(p, to || null); }

    // ---------- dragging
    function start(e) {
      drag = { p: press.p, el: press.el, x: e.clientX, y: e.clientY, over: null }; clearTimeout(press.t); press = null; sel = null;
      var r = drag.el.getBoundingClientRect(), g = drag.ghost = drag.el.cloneNode(true);
      drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; g.classList.add('ghost'); g.style.width = r.width + 'px'; document.body.appendChild(g);
      Array.prototype.forEach.call(document.querySelectorAll('#assign .spot'), function (c) { if (wants(drag.p.personId).indexOf(c.getAttribute('data-drop')) >= 0) c.classList.add('want'); });
      drag.el.classList.add('lifted'); document.documentElement.classList.add('adragging');
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (x) {}
      place(); requestAnimationFrame(scroll);
    }
    function place() {
      drag.ghost.style.transform = 'translate(' + (drag.x - drag.dx) + 'px,' + (drag.y - drag.dy) + 'px) rotate(2deg)';
      var at = document.elementFromPoint(drag.x, drag.y), over = at && at.closest('[data-drop]');
      if (over !== drag.over) { if (drag.over) drag.over.classList.remove('hot'); if (over) over.classList.add('hot'); drag.over = over; }
    }
    function scroll() {
      if (!drag) return;
      var h = window.innerHeight, edge = 80, v = drag.y < edge ? drag.y - edge : drag.y > h - edge ? drag.y - (h - edge) : 0;
      if (v) { window.scrollBy(0, v / 5); place(); }
      requestAnimationFrame(scroll);
    }
    function end(drop) {
      var d = drag; if (press) { clearTimeout(press.t); press = null; } if (!d) return;
      drag = null; d.ghost.remove(); d.el.classList.remove('lifted'); if (d.over) d.over.classList.remove('hot'); document.documentElement.classList.remove('adragging');
      skipClick = true; setTimeout(function () { skipClick = false; }, 50);
      if (drop && d.over && o.board()) dropOn(d.p, d.over); else draw();
      o.drawn();
    }
    app.addEventListener('pointerdown', function (e) {
      var el = o.board() && e.target.closest('#assign .apill'); if (!el || el.classList.contains('fixed') || e.button > 0 || !e.isPrimary || drag) return;
      press = { el: el, p: byUid[el.getAttribute('data-uid')], x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (press.touch) press.t = setTimeout(function () { if (press) start({ clientX: press.x, clientY: press.y }); }, 280);
    });
    document.addEventListener('pointermove', function (e) {
      if (drag) { drag.x = e.clientX; drag.y = e.clientY; return place(); }
      if (!press) return;
      if (Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) < 7) return;
      if (press.touch) { clearTimeout(press.t); press = null; } else start(e);   // a finger that moves right away is scrolling
    });
    document.addEventListener('pointerup', function () { end(true); });
    document.addEventListener('pointercancel', function () { end(false); });
    document.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (drag) end(false); else if (sel) { sel = null; draw(); } });
    app.addEventListener('contextmenu', function (e) { if (e.target.closest('.apill') && (drag || press)) e.preventDefault(); });
    app.addEventListener('dragstart', function (e) { if (e.target.closest && e.target.closest('.apill')) e.preventDefault(); });

    // ---------- tapping, and finding a name
    app.addEventListener('toggle', function (e) { var id = e.target.getAttribute && e.target.getAttribute('data-ask'); if (id) asks[id] = e.target.open; }, true);
    app.addEventListener('click', function (e) {
      if (!o.board() || !e.target.closest('#assign')) return;
      if (skipClick) { skipClick = false; return; }
      var b = e.target.closest('[data-a]'), a = b && b.getAttribute('data-a'), el = e.target.closest('.apill');
      if (a === 'cancel') { sel = null; draw(); }
      else if (a === 'undo') { var u = toast && toast.undo; toast = null; if (u) u(); }
      else if (a === 'here') { if (sel) dropOn(sel, b.closest('[data-drop]')); }
      else if (el && !el.classList.contains('fixed')) { var p = byUid[el.getAttribute('data-uid')]; sel = sel === p ? null : p; draw(); }
    });
    app.addEventListener('input', function (e) {
      if (e.target.id !== 'aq') return; q = e.target.value.trim();
      Array.prototype.forEach.call(document.querySelectorAll('#assign .apill'), function (el) { el.classList.toggle('dim', !hit(byUid[el.getAttribute('data-uid')])); });
    });

    return {
      html: function () { return '<div class="card" id="assign">' + inner() + '</div>'; },
      loaded: function () { sel = null; },
      busy: function () { return !!drag || pending > 0; },
      dragging: function () { return !!drag; }
    };
  };
})();
