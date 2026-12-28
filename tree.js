/* SOS Crew – the In charge screen on the admin page: who runs which position, as a tree. Every position opens to show its people.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * sosTree(o): o.app (page root), o.call (server request), o.tree() (the adminTree answer, or null when another screen is
 * open), o.canEdit(), o.drawn() (a drag ended), o.reload(). Returns { html, loaded, busy, dragging }.
 * Mouse: drag a position or a volunteer. Touch: press and hold, then drag. Tap a position to open it: its people, and a list
 * to move it. Tap a volunteer, then "Move here". Volunteers move with the Assign board's requests, so both screens match.
 * A change shows at once and is saved in the background, one at a time; the screen reloads if one is refused. */
(function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  window.sosTree = function (o) {
    var app = o.app, open = {}, edit = null, drag = null, press = null, undo = [], chain = Promise.resolve(), pending = 0, stale = false, skipClick = false, toast = null, toastT = 0, q = '', sel = null, day = '';

    // ---------- the tree
    function person(id) { return o.tree().people.filter(function (p) { return p.id === id; })[0] || null; }
    function root() { return o.tree().people.filter(function (p) { return p.top; })[0] || null; }
    function byN(a, b) { return a.n - b.n || (a.id || a.station < b.id || b.station ? -1 : 1); }
    /** Who someone reports to. If that person is gone it's whoever is at the top, so nobody disappears. */
    function up(p) { var r = root(); return p.top ? '' : p.boss && person(p.boss) ? p.boss : r ? r.id : ''; }
    function kids(id) { return o.tree().people.filter(function (p) { return !p.top && up(p) === id; }).sort(byN); }
    /** Everyone at or below a person, with how deep they are. */
    function branch(p, d) { return [{ p: p, d: d }].concat.apply([{ p: p, d: d }], kids(p.id).map(function (k) { return branch(k, d + 1); })); }
    function everyone() { var r = root(); return r ? branch(r, 0) : []; }
    function bossOf(x) { return x.boss && person(x.boss) ? x.boss : ''; }
    function under(id) { var l = o.tree().positions.filter(function (x) { return bossOf(x) === id; }); return id ? l.sort(function (a, b) { return a.n - b.n; }) : l; }
    function position(st) { return o.tree().positions.filter(function (x) { return x.station === st; })[0] || null; }
    function counted(p) { return p.status === 'Signed up' || p.status === 'Checked in'; }
    function filled(x) { var n = 0, of = 0; x.shifts.forEach(function (s) { n += s.people.filter(counted).length; of += s.spots; }); return { n: n, of: of }; }

    // ---------- the volunteers. A pill is known by its person and the shift it's on ('' = the list of people without a spot)
    function shifts() { return [].concat.apply([], o.tree().positions.map(function (x) { return x.shifts; })); }
    function shift(id) { return shifts().filter(function (s) { return s.id === id; })[0] || null; }
    function stationOf(id) { var x = o.tree().positions.filter(function (y) { return y.shifts.some(function (s) { return s.id === id; }); })[0]; return x ? x.station : ''; }
    function on(s, pid) { return s.people.filter(function (p) { return p.personId === pid; })[0] || null; }
    function clashes(pid, s) { return shifts().filter(function (x) { var p = x !== s && x.date === s.date && x.start < s.end && s.start < x.end && on(x, pid); return p && counted(p); }); }
    function wants(pid) { return o.tree().interest && o.tree().wants[pid] || []; }
    function wantNames(pid) { var w = wants(pid), l = o.tree().positions.filter(function (x) { return x.shifts.some(function (s) { return s.date === day && w.indexOf(s.id) >= 0; }); }).map(function (x) { return x.station; }).sort(); return w.indexOf('ANY') >= 0 ? l.concat('Anywhere') : l; }
    function days() { var n = {}; shifts().forEach(function (s) { n[s.date] = (n[s.date] || 0) + 1; }); return n; }
    function dayName(d) { return new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' }); }
    function hit(name) { return !q || name.toLowerCase().indexOf(q.toLowerCase()) >= 0; }
    function pill(p, s) {
      var was = !s && (o.tree().was[day] || {})[p.personId], two = s && counted(p) ? clashes(p.personId, s) : [], w = s ? [] : wantNames(p.personId), fixed = !o.canEdit() || (s && !counted(p)), me = sel && sel.pid === p.personId && sel.from === (s ? s.id : '');
      var tip = [p.type, p.group, p.family, two.length ? 'also on ' + two.map(function (x) { return stationOf(x.id); }).join(', ') : '', w.length ? 'checked: ' + w.join(', ') : ''].filter(String).join(' · ');
      return '<button type="button" class="apill' + (p.type === 'Student' ? ' stu' : '') + (two.length ? ' two' : '') + (fixed ? ' fixed' : '') + (me ? ' sel' : '') + (hit(p.name) ? '' : ' dim') + '" data-pid="' + esc(p.personId) + '" data-from="' + esc(s ? s.id : '') + '" title="' + esc(tip) + '"' + (fixed ? ' tabindex="-1"' : ' aria-pressed="' + !!me + '"') + '>' +
        (s && counted(p) && wants(p.personId).indexOf(s.id) >= 0 ? '<i class="star" aria-label="checked this spot">★</i>' : '') + esc(p.name) + (p.type === 'Student' ? '<i>' + sosStudent(p.group) + '</i>' : '') + (s && p.post ? '<i>' + esc(p.post) + '</i>' : '') + (two.length ? '<i class="w2">' + (two.length + 1) + ' spots</i>' : '') + (s && p.status !== 'Signed up' ? '<i>' + esc(p.status) + '</i>' : '') +
        (was ? '<i>was ' + esc(was) + '</i>' : '') + (w.length ? '<i class="wn">★ ' + esc(w.slice(0, 2).join(', ') + (w.length > 2 ? ' +' + (w.length - 2) : '')) + '</i>' : '') + '</button>';
    }
    /** Everyone with no spot on the chosen day, in the Assign board's three groups. */
    function pool() {
      var n = days(), ds = Object.keys(n).sort(), busy = {}, was, g = { to: [], keen: [], rest: [] };
      if (!n[day]) day = ds.slice().sort(function (a, b) { return n[b] - n[a]; })[0] || '';
      was = o.tree().was[day] || {};
      shifts().forEach(function (s) { if (s.date === day) s.people.forEach(function (p) { busy[p.personId] = 1; }); });
      o.tree().everyone.forEach(function (p) { if (!busy[p.personId]) g[was[p.personId] ? 'to' : wantNames(p.personId).length ? 'keen' : 'rest'].push(p); });
      var part = function (title, l, cls, hint) { return '<div class="sphead"><h3>' + title + '</h3><b class="spn' + (l.length && cls !== 'arest' ? ' has' : '') + '">' + l.length + '</b></div><div class="spills ' + cls + '">' + (l.length ? l.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }).map(function (p) { return pill(p, null); }).join('') : '<span class="ahint">' + hint + '</span>') + '</div>'; };
      return '<aside class="apool" data-pool="1" aria-label="People without a spot"><input id="tq" type="search" placeholder="Find a name" aria-label="Find a name" value="' + esc(q) + '">' +
        (ds.length > 1 ? '<div class="tdays">' + ds.map(function (d) { return '<button type="button" class="sm' + (d === day ? '' : ' ghost') + '" data-t="day" data-id="' + esc(d) + '" aria-pressed="' + (d === day) + '">No spot ' + esc(dayName(d).slice(0, 3)) + '</button>'; }).join('') + '</div>' : '') +
        (sel && sel.from ? '<button type="button" class="sm here" data-t="off">Take off their spot</button>' : '') +
        part('To place', g.to, 'aqueue', o.canEdit() ? 'Drag someone here to take them off their spot.' : 'Nobody is waiting.') +
        (o.tree().interest ? part('Checked spots, not assigned', g.keen, 'akeen', 'Everyone who checked a spot has one.') : '') +
        part(o.tree().interest ? 'Haven\'t checked any' : 'Not signed up', g.rest, 'arest', 'Everyone else has a spot.') + '</aside>';
    }

    // ---------- drawing
    function people(x) {
      if (!x.shifts.length) return '<p>' + esc(x.note) + '</p>';
      return x.shifts.map(function (s) {
        return '<div class="tshift" data-shift="' + esc(s.id) + '">' + (x.shifts.length > 1 ? '<div class="tlab">' + esc(new Date(s.date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' }) + ' · ' + s.label) + '</div>' : '') +
          (s.people.length ? '<div class="spills">' + s.people.map(function (p) { return pill(p, s); }).join('') + '</div>' : '<p>Nobody assigned yet.</p>') + (x.shifts.length > 1 ? here(s) : '') + '</div>';
      }).join('');
    }
    function here(s) { return sel && sel.from !== s.id ? '<button type="button" class="sm here" data-t="here" data-id="' + esc(s.id) + '">Move here</button>' : ''; }
    function wanted(x, pid) { return x.shifts.some(function (s) { return wants(pid).indexOf(s.id) >= 0; }); }
    function card(x) {
      var f = filled(x), on = !!open[x.station], boss = bossOf(x);
      return '<div class="tpos' + (on ? ' on' : '') + (sel && wanted(x, sel.pid) ? ' want' : '') + '" data-st="' + esc(x.station) + '"><button type="button" class="tbtn" data-t="open" aria-expanded="' + on + '"><span>' + esc(x.station) + '</span><b class="spn ' + (!x.shifts.length ? 'own' : f.n > f.of ? 'over' : f.n === f.of ? 'full' : f.n ? 'part' : 'none') + '">' + (x.shifts.length ? f.n + '/' + f.of : 'no volunteers') + '</b><i class="tarr" aria-hidden="true"></i></button>' + (x.shifts.length === 1 ? here(x.shifts[0]) : '') +
        (on ? '<div class="tppl">' + people(x) + (o.canEdit() ? '<label>In charge<select data-t="boss"><option value="">Not placed yet</option>' + everyone().map(function (e) { return '<option value="' + esc(e.p.id) + '"' + (e.p.id === boss ? ' selected' : '') + '>' + new Array(e.d + 1).join('&emsp;') + esc(e.p.name) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' : '') + '</div>';
    }
    function zone(id, hint) { var l = under(id); return '<div class="tzone" data-zone="' + esc(id) + '">' + (l.length ? l.map(card).join('') : '<span class="ahint">' + esc(hint) + '</span>') + '</div>'; }
    function head(p) { return '<div class="thd"><h3>' + esc(p.name) + (p.top ? '<small>Everyone below reports here</small>' : '') + '</h3>' + (o.canEdit() ? '<button type="button" class="tlink" data-t="edit" data-id="' + esc(p.id) + '" aria-label="Edit ' + esc(p.name) + '">Edit</button>' : '') + '</div>'; }
    function box(p, cls) {
      return '<section class="' + cls + '" data-box="' + esc(p.id) + '">' + head(p) + zone(p.id, o.canEdit() ? 'Drop positions here' : 'No positions') + kids(p.id).map(function (k) { return box(k, 'tsub'); }).join('') +
        (o.canEdit() ? '<button type="button" class="tlink add" data-t="add" data-id="' + esc(p.id) + '">+ Add a name under ' + esc(p.name) + '</button>' : '') + '</section>';
    }
    function form() {
      if (!edit) return '';
      var p = edit.id ? person(edit.id) : null, bad = p ? branch(p, 0).map(function (e) { return e.p.id; }) : [], r = root();
      return '<div class="askbg"><form class="askbox" id="tform" role="dialog" aria-modal="true" aria-label="' + (p ? 'Edit ' + esc(p.name) : 'Add a name') + '"><h3>' + (p ? 'Edit ' + esc(p.name) : 'Add a name') + '</h3>' +
        '<label for="tname">Name</label><input id="tname" maxlength="60" autocomplete="off" list="tnames" value="' + esc(p ? p.name : '') + '"><datalist id="tnames">' + o.tree().names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
        (r && !(p && p.top) ? '<label for="tboss">Reports to</label><select id="tboss">' + everyone().filter(function (e) { return bad.indexOf(e.p.id) < 0; }).map(function (e) { return '<option value="' + esc(e.p.id) + '"' + (e.p.id === edit.boss ? ' selected' : '') + '>' + new Array(e.d + 1).join('&emsp;') + esc(e.p.name) + '</option>'; }).join('') + '</select>' : '') +
        '<div class="row" style="margin-top:12px"><button class="sm" type="submit">Save</button><button class="sm ghost" type="button" data-t="close">Cancel</button>' + (p && !p.top ? '<button class="sm ghost" type="button" data-t="remove">Remove</button>' : '') + '</div></form></div>';
    }
    function inner() {
      var r = root(), left = under(''), all = o.tree().positions, any = all.some(function (x) { return open[x.station]; });
      return '<div class="ttop"><h2>Who\'s in charge</h2><div class="tbar"><button type="button" class="sm ghost" data-t="all">' + (any ? 'Close all' : 'Show everyone') + '</button>' +
        (o.canEdit() ? '<button type="button" class="sm ghost" data-t="undo"' + (undo.length ? '' : ' disabled') + '>Undo</button>' : '') + '</div></div>' +
        '<p class="muted">Tap a position to see its people.' + (o.canEdit() ? ' Drag a position under the person who runs it, or drag a volunteer onto a position. On a phone, press and hold first. This uses the same spots as the Assign screen, and nobody is emailed.' : '') + '</p><div class="aboard"><div class="tmain">' +
        (r ? '<section class="troot" data-box="' + esc(r.id) + '">' + head(r) + zone(r.id, 'Positions that report straight to ' + r.name) + '</section>' + (kids(r.id).length ? '<div class="tstem"></div><div class="trow">' + kids(r.id).map(function (p) { return box(p, 'tcol'); }).join('') + '</div>' : '') +
          (o.canEdit() ? '<button type="button" class="tlink add" data-t="add" data-id="' + esc(r.id) + '">+ Add a name under ' + esc(r.name) + '</button>' : '') :
          '<p><b>Nobody is in the tree yet.</b> ' + (o.canEdit() ? '<button type="button" class="sm" data-t="add" data-id="">Add the person at the top</button>' : '') + '</p>') +
        '<section class="ttray" data-box=""><h3>' + (left.length ? 'Not placed yet: ' + left.length + ' of ' + all.length : 'All ' + all.length + ' positions are placed') + '</h3>' + zone('', 'Drop a position here to take it back out.') + '</section></div>' + pool() + '</div>' +
        (sel ? '<div class="abar" role="status"><span>Moving <b>' + esc(sel.name) + '</b></span><button type="button" class="sm" data-t="cancel">Cancel</button></div>' : toast ? '<div class="abar ' + (toast.kind || '') + '" role="status"><span>' + esc(toast.text) + '</span></div>' : '') + form();
    }
    function draw() {
      var el = document.getElementById('tree'); if (!el || !o.tree() || drag) return;
      var z = el.querySelector('.ttray .tzone'), top = z ? z.scrollTop : 0, f = document.activeElement, st = f && f.closest && f.closest('.tpos') ? f.closest('.tpos').getAttribute('data-st') : '';
      var lists = ['.aqueue', '.akeen', '.arest'], tops = lists.map(function (c) { var y = el.querySelector(c); return y ? y.scrollTop : 0; }), typing = f && f.id === 'tq';
      el.innerHTML = inner();
      lists.forEach(function (c, i) { var y = el.querySelector(c); if (y) y.scrollTop = tops[i]; });
      if (typing) { f = document.getElementById('tq'); f.focus(); f.setSelectionRange(q.length, q.length); }
      z = el.querySelector('.ttray .tzone'); if (z) z.scrollTop = top;
      if (st && !edit) Array.prototype.forEach.call(el.querySelectorAll('.tpos'), function (c) { if (c.getAttribute('data-st') === st) c.querySelector('.tbtn').focus({ preventScroll: true }); });
    }
    function say(text, kind) { toast = { text: text, kind: kind }; clearTimeout(toastT); toastT = setTimeout(function () { toast = null; var b = document.querySelector('#tree .abar'); if (b) b.remove(); }, 9000); }

    // ---------- changing: op = { kind, id, set } like the server's
    function now(op) {
      if (op.kind === 'person') { var p = person(op.id); return p ? { name: p.name, boss: p.boss, top: p.top, n: p.n } : null; }
      var x = position(op.id); return { boss: bossOf(x), n: x.n };
    }
    function apply(op) {
      var t = o.tree(), s = op.set;
      if (op.kind === 'position') { var x = position(op.id); x.boss = s ? s.boss : ''; x.n = s ? s.n : 0; return; }
      t.people = t.people.filter(function (p) { return p.id !== op.id; });
      if (s) t.people.push({ id: op.id, name: s.name, boss: s.boss, top: !!s.top, n: s.n });
    }
    function save(ops, undoing) {
      var back = ops.map(function (x) { return { kind: x.kind, id: x.id, set: now(x) }; }).reverse();
      if (!undoing) undo.push(function () { save(back, true); });
      ops.forEach(apply); send(function () { return o.call({ action: 'adminTreeSave', ops: ops }); });
    }
    function send(job, after) {
      pending++; draw();
      chain = chain.then(job).then(function (r) {
        pending--;
        if (r && r.error) { say(r.error, 'err'); stale = true; undo = []; }
        else if (after) after(r || {});
        if (stale && !pending) { stale = false; o.reload(); }
        draw();
      });
    }
    /** Put a volunteer on another shift, or take them off (to = ''). from = '' when they have no spot that day. */
    function movePerson(pid, from, to, undoing) {
      var a = from ? shift(from) : null, b = to ? shift(to) : null, who = o.tree().everyone.filter(function (p) { return p.personId === pid; })[0], p = a ? on(a, pid) : who, was = o.tree().was; sel = null;
      if (!p || from === to || (to && !b)) return draw();
      if (b && on(b, pid)) { say(p.name + ' is already on ' + stationOf(to) + '.', 'err'); return draw(); }
      if (a) a.people.splice(a.people.indexOf(p), 1);
      else p = { signupId: '', personId: pid, name: who.name, type: who.type, group: who.group, post: '', status: 'Signed up' };
      if (b) { p.post = ''; b.people.push(p); b.people.sort(function (x, y) { return x.name.toLowerCase() < y.name.toLowerCase() ? -1 : 1; }); }
      else (was[a.date] = was[a.date] || {})[pid] = stationOf(from);
      if (!undoing) undo.push(function () { movePerson(pid, to, from, true); });
      say(undoing ? 'Put back.' : p.name + (b ? ' is on ' + stationOf(to) + '.' : ' is off ' + stationOf(from) + '.'));
      if (a && b) send(function () { return o.call({ action: 'adminMove', signupId: p.signupId, shiftId: to }); }, function (r) { if (r.note) say(p.name + ' is on ' + stationOf(to) + ', which is meant for: ' + r.note + '.', 'warn'); });
      else if (b) send(function () { return o.call({ action: 'adminClaim', shiftId: to, personId: pid, override: true, overfill: true }).then(function (r) { if (r.id) p.signupId = r.id; return r; }); });
      else send(function () { return o.call({ action: 'adminCancel', signupId: p.signupId }); });
    }
    /** before: the station it lands in front of; '' = last. */
    function place(st, boss, before) {
      if (boss === bossOf(position(st)) && before === undefined) return;
      var l = under(boss).filter(function (x) { return x.station !== st; }), i = l.length;
      if (before) l.forEach(function (x, j) { if (x.station === before) i = j; });
      var a = i ? l[i - 1].n : l.length ? l[0].n - 2 : 0, b = i < l.length ? l[i].n : a + 2;
      save([{ kind: 'position', id: st, set: { boss: boss, n: boss ? (a + b) / 2 : 0 } }]);
    }
    function submit() {
      var name = document.getElementById('tname').value.trim(), b = document.getElementById('tboss'), p = edit.id ? person(edit.id) : null, boss = b ? b.value : '';
      if (!name) return document.getElementById('tname').focus();
      edit = null;
      if (p) { if (p.name === name && (p.top || boss === up(p))) return draw(); return save([{ kind: 'person', id: p.id, set: { name: name, boss: p.top ? '' : boss, top: p.top, n: p.n } }]); }
      save([{ kind: 'person', id: 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), set: { name: name, boss: boss, top: !root(), n: Math.max.apply(null, [0].concat(o.tree().people.map(function (x) { return x.n; }))) + 1 } }]);
    }
    function remove(p) {
      edit = null;
      save(under(p.id).map(function (x) { return { kind: 'position', id: x.station, set: { boss: '', n: 0 } }; })
        .concat(kids(p.id).map(function (k) { return { kind: 'person', id: k.id, set: { name: k.name, boss: up(p), top: false, n: k.n } }; }), [{ kind: 'person', id: p.id, set: null }]));
    }

    // ---------- dragging (the same feel as the Assign board)
    function start(x, y) {
      var el = press.el, r = el.getBoundingClientRect(), g = el.cloneNode(true), pid = el.getAttribute('data-pid'); clearTimeout(press.t); press = null; sel = null;
      drag = { el: el, ghost: g, x: x, y: y, dx: x - r.left, dy: y - r.top, slot: document.createElement('div'), zone: null, pid: pid, from: el.getAttribute('data-from') }; drag.slot.className = 'tslot';
      g.classList.add('ghost'); g.style.width = r.width + 'px'; document.body.appendChild(g); el.classList.add('lifted'); document.documentElement.classList.add('adragging');
      if (pid) Array.prototype.forEach.call(document.querySelectorAll('#tree .tpos'), function (c) { if (wanted(position(c.getAttribute('data-st')), pid)) c.classList.add('want'); });
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
      aim(); requestAnimationFrame(scroll);
    }
    function aim() {
      drag.ghost.style.transform = 'translate(' + (drag.x - drag.dx) + 'px,' + (drag.y - drag.dy) + 'px)';
      var at = document.elementFromPoint(drag.x, drag.y), b = at && at.closest('#tree [data-box]'), z = b && b.querySelector('.tzone');
      if (drag.pid) {   // a volunteer lands on a position (or one shift of it), or on the list of people without a spot
        z = at && (at.closest('#tree .apool') || at.closest('#tree .tpos')); if (z && position(z.getAttribute('data-st')) && position(z.getAttribute('data-st')).shifts.length > 1) z = at.closest('.tshift') || z;
        if (z && z.classList.contains('tpos') && !position(z.getAttribute('data-st')).shifts.length) z = null;   // nobody of ours works there
        if (z !== drag.zone) { if (drag.zone) drag.zone.classList.remove('hot'); if (z) z.classList.add('hot'); drag.zone = z; }
        return;
      }
      if (z !== drag.zone) { if (drag.zone) drag.zone.classList.remove('hot'); if (z) z.classList.add('hot'); drag.zone = z; }
      if (!z || !z.getAttribute('data-zone')) { drag.slot.remove(); drag.before = undefined; return; }
      var next = Array.prototype.filter.call(z.querySelectorAll('.tpos'), function (c) { var r = c.getBoundingClientRect(); return c !== drag.el && drag.y < r.top + r.height / 2; })[0] || null;
      drag.before = next ? next.getAttribute('data-st') : '';
      if (drag.slot.parentNode !== z || drag.slot.nextSibling !== next) z.insertBefore(drag.slot, next);
    }
    function scroll() {
      if (!drag) return;
      var tray = document.querySelector('#tree .ttray').getBoundingClientRect(), low = Math.min(window.innerHeight, tray.top), v = drag.y < 80 ? drag.y - 80 : drag.y > low - 60 && drag.y < low ? drag.y - (low - 60) : 0;
      if (v) { window.scrollBy(0, v / 5); aim(); }
      requestAnimationFrame(scroll);
    }
    function end(drop) {
      if (press) { clearTimeout(press.t); press = null; } var d = drag; if (!d) return;
      drag = null; d.ghost.remove(); d.slot.remove(); d.el.classList.remove('lifted'); if (d.zone) d.zone.classList.remove('hot'); document.documentElement.classList.remove('adragging');
      skipClick = true; setTimeout(function () { skipClick = false; }, 50);
      if (drop && d.zone && o.tree() && d.pid) dropPerson(d);
      else if (drop && d.zone && o.tree()) { var st = d.el.getAttribute('data-st'); if (position(st)) place(st, d.zone.getAttribute('data-zone'), d.before); }
      draw(); o.drawn();
    }
    function dropPerson(d) {
      var z = d.zone, id = z.getAttribute('data-shift'), x = position(z.getAttribute('data-st'));
      if (z.classList.contains('apool')) return d.from ? movePerson(d.pid, d.from, '') : null;
      if (!id && x.shifts.length > 1) { open[x.station] = true; return say(x.station + ' has more than one shift. Drop them on the one you want.', 'warn'); }
      movePerson(d.pid, d.from, id || x.shifts[0].id);
    }
    app.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('#tree .tbtn, #tree .apill:not(.fixed)'); if (!b || !o.canEdit() || e.button > 0 || !e.isPrimary || drag) return;
      press = { el: b.classList.contains('apill') ? b : b.closest('.tpos'), x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (press.touch) press.t = setTimeout(function () { if (press) start(press.x, press.y); }, 280);
    });
    document.addEventListener('pointermove', function (e) {
      if (drag) { drag.x = e.clientX; drag.y = e.clientY; return aim(); }
      if (!press || Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) < 7) return;
      if (press.touch) { clearTimeout(press.t); press = null; } else start(e.clientX, e.clientY);   // a finger that moves right away is scrolling
    });
    document.addEventListener('pointerup', function () { end(true); });
    document.addEventListener('pointercancel', function () { end(false); });
    document.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !o.tree()) return; if (drag) end(false); else if (edit || sel) { edit = sel = null; draw(); } });
    app.addEventListener('contextmenu', function (e) { if (e.target.closest('#tree .tbtn, #tree .apill') && (drag || press)) e.preventDefault(); });

    // ---------- tapping
    function ask(x) { edit = x; draw(); var i = document.getElementById('tname'); i.focus(); i.select(); }
    app.addEventListener('click', function (e) {
      if (!o.tree() || !e.target.closest('#tree')) return;
      if (skipClick) { skipClick = false; return; }
      var b = e.target.closest('[data-t]'), a = b && b.getAttribute('data-t'), id = b && b.getAttribute('data-id'), st, pl = e.target.closest('.apill');
      if (pl) { if (pl.classList.contains('fixed')) return; st = { pid: pl.getAttribute('data-pid'), from: pl.getAttribute('data-from'), name: o.tree().everyone.concat(shifts().reduce(function (l, s) { return l.concat(s.people); }, [])).filter(function (p) { return p.personId === pl.getAttribute('data-pid'); })[0].name }; sel = sel && sel.pid === st.pid && sel.from === st.from ? null : st; return draw(); }
      if (a === 'open') { st = b.closest('.tpos').getAttribute('data-st'); open[st] = !open[st]; draw(); }
      else if (a === 'all') { var l = o.tree().positions, any = l.some(function (x) { return open[x.station]; }); open = {}; if (!any) l.forEach(function (x) { open[x.station] = true; }); draw(); }
      else if (a === 'undo') { var u = undo.pop(); if (u) u(); }
      else if (a === 'cancel') { sel = null; draw(); }
      else if (a === 'here') movePerson(sel.pid, sel.from, id);
      else if (a === 'off') movePerson(sel.pid, sel.from, '');
      else if (a === 'day') { day = id; draw(); }
      else if (a === 'add') ask({ id: '', boss: id });
      else if (a === 'edit') ask({ id: id, boss: up(person(id)) });
      else if (a === 'close' || e.target.classList.contains('askbg')) { edit = null; draw(); }
      else if (a === 'remove') remove(person(edit.id));
    });
    app.addEventListener('change', function (e) { if (o.tree() && e.target.getAttribute('data-t') === 'boss') place(e.target.closest('.tpos').getAttribute('data-st'), e.target.value); });
    app.addEventListener('input', function (e) { if (e.target.id !== 'tq' || !o.tree()) return; q = e.target.value.trim(); Array.prototype.forEach.call(document.querySelectorAll('#tree .apill'), function (el) { el.classList.toggle('dim', !hit(el.firstChild.nodeType === 3 ? el.firstChild.nodeValue : el.childNodes[1].nodeValue)); }); });
    app.addEventListener('submit', function (e) { if (e.target.id === 'tform') { e.preventDefault(); submit(); } });

    return {
      html: function () { return '<div class="card" id="tree">' + inner() + '</div>'; },
      loaded: function () { sel = null; if (edit && edit.id && !person(edit.id)) edit = null; },
      busy: function () { return !!drag || pending > 0; },
      dragging: function () { return !!drag; },
      editing: function () { return !!edit; }
    };
  };
})();
