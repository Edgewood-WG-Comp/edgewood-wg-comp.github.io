/* SOS Crew – the In charge screen on the admin page: who runs which position, as a tree. Every position opens to show its people.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * sosTree(o): o.app (page root), o.call (server request), o.tree() (the adminTree answer, or null when another screen is
 * open), o.canEdit(), o.drawn() (a drag ended), o.reload(). Returns { html, loaded, busy, dragging }.
 * Mouse: drag a position. Touch: press and hold, then drag. Tap a position to open it: its people, and a list to move it.
 * A change shows at once and is saved in the background, one at a time; the screen reloads if one is refused. */
(function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  window.sosTree = function (o) {
    var app = o.app, open = {}, edit = null, drag = null, press = null, undo = [], chain = Promise.resolve(), pending = 0, stale = false, skipClick = false, toast = null, toastT = 0;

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

    // ---------- drawing
    function people(x) {
      return x.shifts.map(function (s) {
        return (x.shifts.length > 1 ? '<div class="tlab">' + esc(new Date(s.date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' }) + ' · ' + s.label) + '</div>' : '') +
          (s.people.length ? '<ul>' + s.people.map(function (p) { return '<li>' + esc(p.name) + (p.type === 'Student' ? ' <i>student</i>' : '') + (p.post ? ' <i>' + esc(p.post) + '</i>' : '') + (p.status === 'Signed up' ? '' : ' <i>' + esc(p.status) + '</i>') + '</li>'; }).join('') + '</ul>' : '<p>Nobody assigned yet.</p>');
      }).join('');
    }
    function card(x) {
      var f = filled(x), on = !!open[x.station], boss = bossOf(x);
      return '<div class="tpos' + (on ? ' on' : '') + '" data-st="' + esc(x.station) + '"><button type="button" class="tbtn" data-t="open" aria-expanded="' + on + '"><span>' + esc(x.station) + '</span><b class="spn ' + (f.n > f.of ? 'over' : f.n === f.of ? 'full' : f.n ? 'part' : 'none') + '">' + f.n + '/' + f.of + '</b><i class="tarr" aria-hidden="true"></i></button>' +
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
        '<p class="muted">Tap a position to see its people.' + (o.canEdit() ? ' Drag it under the person who runs it; on a phone, press and hold first. Only admins see this screen.' : '') + '</p>' +
        (r ? '<section class="troot" data-box="' + esc(r.id) + '">' + head(r) + zone(r.id, 'Positions that report straight to ' + r.name) + '</section>' + (kids(r.id).length ? '<div class="tstem"></div><div class="trow">' + kids(r.id).map(function (p) { return box(p, 'tcol'); }).join('') + '</div>' : '') +
          (o.canEdit() ? '<button type="button" class="tlink add" data-t="add" data-id="' + esc(r.id) + '">+ Add a name under ' + esc(r.name) + '</button>' : '') :
          '<p><b>Nobody is in the tree yet.</b> ' + (o.canEdit() ? '<button type="button" class="sm" data-t="add" data-id="">Add the person at the top</button>' : '') + '</p>') +
        '<section class="ttray" data-box=""><h3>' + (left.length ? 'Not placed yet: ' + left.length + ' of ' + all.length : 'All ' + all.length + ' positions are placed') + '</h3>' + zone('', 'Drop a position here to take it back out.') + '</section>' +
        (toast ? '<div class="abar ' + (toast.kind || '') + '" role="status"><span>' + esc(toast.text) + '</span></div>' : '') + form();
    }
    function draw() {
      var el = document.getElementById('tree'); if (!el || !o.tree() || drag) return;
      var z = el.querySelector('.ttray .tzone'), top = z ? z.scrollTop : 0, f = document.activeElement, st = f && f.closest && f.closest('.tpos') ? f.closest('.tpos').getAttribute('data-st') : '';
      el.innerHTML = inner();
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
      if (!undoing) undo.push(back);
      ops.forEach(apply); pending++; draw();
      chain = chain.then(function () { return o.call({ action: 'adminTreeSave', ops: ops }); }).then(function (r) {
        pending--;
        if (r && r.error) { say(r.error, 'err'); stale = true; undo = []; }
        if (stale && !pending) { stale = false; o.reload(); }
        draw();
      });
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
      var el = press.el, r = el.getBoundingClientRect(), g = el.cloneNode(true); clearTimeout(press.t); press = null;
      drag = { el: el, ghost: g, x: x, y: y, dx: x - r.left, dy: y - r.top, slot: document.createElement('div'), zone: null }; drag.slot.className = 'tslot';
      g.classList.add('ghost'); g.style.width = r.width + 'px'; document.body.appendChild(g); el.classList.add('lifted'); document.documentElement.classList.add('adragging');
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
      aim(); requestAnimationFrame(scroll);
    }
    function aim() {
      drag.ghost.style.transform = 'translate(' + (drag.x - drag.dx) + 'px,' + (drag.y - drag.dy) + 'px)';
      var at = document.elementFromPoint(drag.x, drag.y), b = at && at.closest('#tree [data-box]'), z = b && b.querySelector('.tzone');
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
      if (drop && d.zone && o.tree()) { var st = d.el.getAttribute('data-st'); if (position(st)) place(st, d.zone.getAttribute('data-zone'), d.before); }
      draw(); o.drawn();
    }
    app.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('#tree .tbtn'); if (!b || !o.canEdit() || e.button > 0 || !e.isPrimary || drag) return;
      press = { el: b.closest('.tpos'), x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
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
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !o.tree()) return; if (drag) end(false); else if (edit) { edit = null; draw(); } });
    app.addEventListener('contextmenu', function (e) { if (e.target.closest('#tree .tbtn') && (drag || press)) e.preventDefault(); });

    // ---------- tapping
    function ask(x) { edit = x; draw(); var i = document.getElementById('tname'); i.focus(); i.select(); }
    app.addEventListener('click', function (e) {
      if (!o.tree() || !e.target.closest('#tree')) return;
      if (skipClick) { skipClick = false; return; }
      var b = e.target.closest('[data-t]'), a = b && b.getAttribute('data-t'), id = b && b.getAttribute('data-id'), st;
      if (a === 'open') { st = b.closest('.tpos').getAttribute('data-st'); open[st] = !open[st]; draw(); }
      else if (a === 'all') { var l = o.tree().positions, any = l.some(function (x) { return open[x.station]; }); open = {}; if (!any) l.forEach(function (x) { open[x.station] = true; }); draw(); }
      else if (a === 'undo') { var u = undo.pop(); if (u) save(u, true); }
      else if (a === 'add') ask({ id: '', boss: id });
      else if (a === 'edit') ask({ id: id, boss: up(person(id)) });
      else if (a === 'close' || e.target.classList.contains('askbg')) { edit = null; draw(); }
      else if (a === 'remove') remove(person(edit.id));
    });
    app.addEventListener('change', function (e) { if (o.tree() && e.target.getAttribute('data-t') === 'boss') place(e.target.closest('.tpos').getAttribute('data-st'), e.target.value); });
    app.addEventListener('submit', function (e) { if (e.target.id === 'tform') { e.preventDefault(); submit(); } });

    return {
      html: function () { return '<div class="card" id="tree">' + inner() + '</div>'; },
      loaded: function () { if (edit && edit.id && !person(edit.id)) edit = null; },
      busy: function () { return !!drag || pending > 0; },
      dragging: function () { return !!drag; },
      editing: function () { return !!edit; }
    };
  };
})();
