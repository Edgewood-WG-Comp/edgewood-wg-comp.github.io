/* SOS Crew – family page: sign in with the family code, see what's owed, pick spots by day.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * Talks to the Apps Script web app at window.SOS.API. Holds no data; the family code is remembered only in this browser. */
(function () {
  'use strict';
  var C = window.SOS || {}, API = C.API, app = document.getElementById('app');
  var KEY = (C.ENV === 'LIVE' ? '' : 'sbx_') + 'sosCode', KEYME = (C.ENV === 'LIVE' ? '' : 'sbx_') + 'sosMe';   // sosMe (Dec 14): who this phone is signed in as, for station screens
  var S = { code: '', me: '', fam: null, day: null, date: '', msg: null, picking: '', busy: false, open: {}, filter: {}, onlyOpen: false, fopen: false, picks: {}, says: {}, pickFor: '' };   // picks (Dec 26): { person: { shift: true/false } } checked or unchecked but not saved yet; says (Dec 28): { person: { shift: comment } }

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  var AS = window.sosActAs ? sosActAs(['fam']) : null;   // admin acting as this family: don't touch this browser's own sign-in
  function put(k, v) { if (AS && (k === KEY || k === KEYME)) return; try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} }
  function label(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + (mi ? ':' + ('0' + mi).slice(-2) : '') + ' ' + ap; }
  function hhmm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function dayParts(iso) { var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); return { dow: d.toLocaleDateString('en-US', { weekday: 'short' }), md: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), long: d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }; }
  function tel(p) { var d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? '+1' + d : d; }
  function smsHref(phones, body) {
    var list = phones.map(tel).filter(String).join(','), ios = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
    return ios ? 'sms:/open?addresses=' + list + (body ? '&body=' + encodeURIComponent(body) : '') : 'sms:' + list + (body ? '?body=' + encodeURIComponent(body) : '');
  }
  function nameOf(pid) { var p = (S.fam.people || []).filter(function (x) { return x.id === pid; })[0]; return p ? p.first : pid; }

  /* A change (sign up, cancel, add someone…) asks the server to send the refreshed page back with its answer, so the
   * page updates in one trip instead of three (Dec 2026, from the Hub's lag fixes). refresh() uses it. */
  var CHANGES = /^(interestSave|claim|cancel|extra|extraCancel|addMember|setShirt|setStudentEmail|hatAdd|hatWithdraw|cantHelp|canHelp|askBack)$/;
  function call(d) {
    if (!API) return Promise.resolve({ error: 'This site is not connected yet.' });
    if (d.code && S.me && d.me === undefined) d.me = S.me;   // the family page shows station screens only for who this phone is signed in as
    var chg = CHANGES.test(d.action) && S.code;
    if (chg) { d.refresh = 1; d.pageDate = S.date || ''; S.pre = null; }
    return fetch(API, { method: 'POST', body: JSON.stringify(d) }).then(function (r) { return r.json(); })
      .then(function (r) { if (chg && r && r.page) { S.pre = r.page; delete r.page; } return r; })
      .catch(function () { return { error: 'Could not reach the server. Check your connection and try again.' }; });
  }
  function takePage(r) { S.fam = r; if (r.day) { S.day = r.day; S.date = r.day.date; } }

  // ---------- screens
  function header(sub) {
    var cf = S.fam || S.cfg || {}, name = cf.app || C.NAME || 'SOS Crew', ev = cf.event || C.EVENT || '';
    return (C.ENV !== 'LIVE' ? '<div class="sandbox">TEST SITE</div>' : '') +
      '<header><img class=\"logo\" src=\"img/logo-160.png\" alt=\"SOS Crew – Edgewood Winter Guard\" width=\"72\" height=\"72\"><div class="eyebrow">' + esc(ev) + '</div><h1>' + esc(name) + (S.fam && S.fam.admin ? ' <a class="adminpill' + (S.fam.admin.canEdit === false ? ' spot' : '') + '" href="admin.html">' + esc(S.fam.admin.name || 'Admin') + '</a>' : '') + '</h1><div class="hsub">' + esc(sub || 'Volunteer signup') + '</div></header>';
  }
  function footer() {
    var c = ((S.fam || S.cfg || {}).contact) || C.CONTACT;
    return '<footer><div class="pills"><a class="mappill" href="maps/"><svg class="mapico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8a7.2 7.2 0 0 0-7.2 7.2c0 5.3 7.2 13.2 7.2 13.2s7.2-7.9 7.2-13.2A7.2 7.2 0 0 0 12 1.8zm0 10a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z"/></svg><span>Event maps</span></a><a class="mappill" href="help/"><svg class="mapico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8a10.2 10.2 0 1 0 0 20.4 10.2 10.2 0 0 0 0-20.4zm.1 16.4a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm1.6-6.1c-.8.5-1 .8-1 1.5v.4h-1.9v-.5c0-1.3.4-2 1.5-2.7.8-.5 1.1-.9 1.1-1.5 0-.7-.6-1.2-1.4-1.2-.9 0-1.5.5-1.6 1.4H8.5c.1-2 1.6-3.2 3.6-3.2 2.1 0 3.4 1.1 3.4 2.8 0 1.2-.6 2-1.8 2.7z"/></svg><span>Help</span></a></div>Event questions? <a href="mailto:' + esc(c) + '">' + esc(c) + '</a> · Site help? <a href="mailto:nick.ely@gmail.com">nick.ely@gmail.com</a>' + (S.code ? ' · <button class="link" data-act="signout">Sign out</button>' : '') +
      ' · <button class="link" data-theme-toggle>Theme: ' + (window.sosTheme ? sosTheme.label() : 'Auto') + '</button>' +
      '<span class="legal">© 2026 NE Prints &amp; Design, LLC. All rights reserved.</span></footer>';
  }
  function banner() { return S.msg ? '<div class="banner ' + S.msg.kind + '">' + esc(S.msg.text) + '</div>' : ''; }
  // "Getting started" video link on the sign-in and family set-up screens (new tab keeps a half-filled form)
  function startLink() {
    return '<a class="startlink" href="help/getting-started/sign-in/" target="_blank" rel="noopener"><span class="startplay" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>' +
      '<span class="starttxt"><b>Getting started</b><span>New here? Watch the short video (1:55) on signing in and setting up your family.</span></span></a>';
  }

  function renderSignIn() {
    if (S.reg) return renderRegister();
    var gid = (S.cfg && S.cfg.googleClientId) || C.GOOGLE_CLIENT_ID;
    app.innerHTML = header('Sign in to pick your shifts') + banner() + startLink() +
      (S.choose ? '<div class="card"><h2>Which family?</h2>' + S.choose.map(function (c) { return '<button class="ghost" style="width:100%;margin-top:8px" data-act="usecode" data-code="' + esc(c.code) + '" data-me="' + esc(c.me || '') + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="card"><h2>Sign in</h2>' +
      (gid ? '<div id="gbtn" style="display:flex;justify-content:center;min-height:44px"></div><div class="or">or</div>' : '') +
      '<label for="em">Your email</label><input id="em" type="email" autocomplete="email" inputmode="email" value="' + esc(S.email || '') + '">' +
      '<div style="margin-top:12px"><button data-act="start" style="width:100%">Continue</button></div>' +
      '<p class="muted" style="margin-bottom:0">We\'ll email you a sign-in link. New to ' + esc((S.cfg && S.cfg.app) || C.NAME) + '? Enter your email and we\'ll get your family set up.</p></div>' +
      '<div class="card"><details><summary>Have a family code?</summary>' +
      '<label for="code">Family code</label><input id="code" autocapitalize="characters" placeholder="e.g. K7QM2P">' +
      '<div style="margin-top:12px"><button class="ghost" data-act="signin" style="width:100%">Open my family page</button></div></details></div>' + footer();
    if (gid) googleButton(gid);
  }
  function sizes() { return (S.fam && S.fam.shirtSizes) || (S.cfg && S.cfg.shirtSizes) || []; }
  function shirtOpts(sel) { return '<option value="">Shirt size…</option>' + sizes().map(function (x) { return '<option' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
  function groupOpts(sel) { return '<option value="">Group…</option>' + ((S.cfg && S.cfg.groups) || []).map(function (g) { return '<option' + (g === sel ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join(''); }
  /* Dec 28 (Nick): the server found a student who's already signed up, and saved nothing. Join that family, or register anyway. */
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function renderMatch() {
    var m = S.reg.match, who = andList(m.students), many = m.students.length > 1, one = m.families.length === 1;
    app.innerHTML = header('Set up your family') + banner() +
      '<div class="card"><h2>' + esc(who) + (many ? ' are' : ' is') + ' already signed up</h2><p class="muted">Someone in your family may have registered already. Nothing has been saved yet.</p>' +
      m.families.map(function (f) {
        return '<button data-act="regjoin" data-id="' + esc(f.id) + '" style="width:100%;margin-top:8px">Join ' + (one ? 'that family' : 'the family at ' + esc(f.emails[0] || f.id)) + '</button>' +
          '<div class="whosub" style="margin-top:6px">' + (f.emails.length ? 'We\'ll email ' + esc(andList(f.emails)) + ' to let you in. You\'ll share one family page.' : 'A coordinator will add you. You\'ll share one family page.') + '</div>';
      }).join('') +
      '<button class="ghost" data-act="reghome" style="width:100%;margin-top:16px">This is ' + (many ? 'their' : esc(who) + '\'s') + ' other home</button><div class="whosub" style="margin-top:6px">For two households. You get your own family page, and we\'ll ask the other home to share ' + (many ? 'the students' : esc(who)) + ' with you.</div>' +
      '<div style="text-align:center;margin-top:16px"><button class="link" data-act="regother">' + (many ? 'They\'re different students' : 'It\'s a different student') + ' with the same name</button></div>' +
      '<div style="text-align:center;margin-top:10px"><button class="link" data-act="regedit">Back</button></div></div>' + footer();
  }
  function sendRegister(choice, joinId) {
    var r0 = S.reg;
    return call({ action: 'register', choice: choice || '', joinId: joinId || '', email: r0.email, idToken: r0.idToken || '', first: r0.first, last: r0.last, phone: r0.phone, students: r0.type === 'Adult' ? [] : r0.kids, type: r0.type || 'Parent', connection: r0.type === 'Adult' ? r0.conn || '' : '', connectionDetail: r0.type === 'Adult' ? r0.connDetail || '' : '', isStudent: r0.isStudent, group: r0.group, shirt: r0.shirt, parent2: r0.type === 'Adult' ? {} : { first: r0.p2first, last: r0.p2last, email: r0.p2email, phone: r0.p2phone, shirt: r0.p2shirt } })
      .then(function (r) {
        if (r.error) { flash('err', r.error); render(); window.scrollTo(0, 0); return; }
        if (r.match) { S.reg.match = r.match; render(); window.scrollTo(0, 0); return; }
        S.reg = null;
        if (r.code) { flash('ok', 'Your family is set up. Pick your spots below.' + (r.note ? ' ' + r.note : '')); return loadFamily(r.code, r.me || ''); }
        flash('ok', r.msg); render(); window.scrollTo(0, 0);
      });
  }
  function renderRegister() {
    if (S.reg.match) return renderMatch();
    var r = S.reg;
    var kid = function (k, i) {
      return '<div class="kid" data-i="' + i + '"><div class="row"><div><label>Student first name</label><input class="kf" value="' + esc(k.first) + '"></div><div><label>Last name</label><input class="kl" value="' + esc(k.last) + '" placeholder="' + esc(r.last || '') + '"></div></div>' +
        '<div class="row"><div><label>Group</label><select class="kg">' + groupOpts(k.group) + '</select></div><div><label>Student\'s cell, if they have one (for texts)</label><input class="kp" type="tel" value="' + esc(k.phone || '') + '"></div></div>' +
        '<label>Student\'s own email, if they want to sign in (optional; not a school email)</label><input class="ke" type="email" value="' + esc(k.email || '') + '">' +
        (sizes().length ? '<label>Shirt size</label><select class="ks">' + shirtOpts(k.shirt) + '</select>' : '') + (i ? '<button class="link" data-act="kidrm" data-i="' + i + '">Remove</button>' : '') + '</div>';
    };
    app.innerHTML = header('Set up your family') + banner() + startLink() +
      '<div class="card"><h2>You</h2>' +
      '<label for="rtype">I am a</label><select id="rtype">' + [['Parent', 'Parent'], ['Student', 'Current student'], ['Adult', 'Other adult (grandparent, alum, friend)']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (r.type || 'Parent') ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      (r.type === 'Adult' ? '<div class="whosub">Helping a student\'s family? Ask them to add you from their family page instead, so your shifts count for them.</div>' + connFields('rc', r.conn, r.connDetail) : '') +
      (r.isStudent ? '<div class="whosub">Use a personal email: school email addresses can\'t get our sign-in links.</div><label for="rg">Your group</label><select id="rg">' + groupOpts(r.group) + '</select>' : '') +
      '<label for="rem">Email</label><input id="rem" type="email" value="' + esc(r.email) + '"' + (r.verified ? ' disabled' : '') + '>' +
      (r.verified ? '<div class="muted">Verified with Google</div>' : '') +
      '<div class="row"><div><label for="rf">First name</label><input id="rf" value="' + esc(r.first || '') + '" autocomplete="given-name"></div><div><label for="rl">Last name</label><input id="rl" value="' + esc(r.last || '') + '" autocomplete="family-name"></div></div>' +
      '<label for="rp">Cell phone (for texts)</label><input id="rp" type="tel" autocomplete="tel" value="' + esc(r.phone || '') + '">' +
      (sizes().length ? '<label for="rsz">Your shirt size</label><select id="rsz">' + shirtOpts(r.shirt) + '</select><div class="whosub">Every volunteer gets an event shirt. You can change sizes later on your family page.</div>' : '') +
      '</div>' +
      (r.type === 'Adult' ? '' : '<div class="card"><h2>' + (r.isStudent ? 'Brothers or sisters in the program (optional)' : 'Your students') + '</h2><p class="muted">Everyone in JH Band, HS Band, Winter Guard or Winter Percussion.</p>' + r.kids.map(kid).join('<hr>') +
      '<div style="margin-top:12px"><button class="ghost sm" data-act="kidadd">+ Another student</button></div></div>' +
      '<div class="card"><details' + (r.p2open ? ' open' : '') + '><summary>' + (r.isStudent ? 'Add a parent (optional)' : 'Add a second parent (optional)') + '</summary>' +
      '<div class="row"><div><label for="p2f">First name</label><input id="p2f" value="' + esc(r.p2first || '') + '"></div><div><label for="p2l">Last name</label><input id="p2l" value="' + esc(r.p2last || '') + '"></div></div>' +
      '<label for="p2e">Email (they can sign in too)</label><input id="p2e" type="email" value="' + esc(r.p2email || '') + '">' +
      '<label for="p2p">Cell phone (for texts, optional)</label><input id="p2p" type="tel" value="' + esc(r.p2phone || '') + '">' +
      (sizes().length ? '<label for="p2s">Shirt size (they can pick it later)</label><select id="p2s">' + shirtOpts(r.p2shirt) + '</select>' : '') + '</details></div>') +
      '<div class="card"><button data-act="register" style="width:100%">' + (r.type === 'Adult' ? 'Sign me up' : 'Create my family') + '</button>' +
      '<div style="text-align:center;margin-top:10px"><button class="link" data-act="regcancel">Back</button></div></div>' + footer();
  }
  function readRegister() {
    var r = S.reg, v = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    if (!r.verified) r.email = v('rem');
    r.first = v('rf'); r.last = v('rl'); r.phone = v('rp'); r.p2first = v('p2f'); r.p2last = v('p2l'); r.p2email = v('p2e'); r.p2phone = v('p2p'); r.shirt = v('rsz'); r.p2shirt = v('p2s'); var ty = document.getElementById('rtype'); if (ty) r.type = ty.value; if (document.getElementById('rc')) { r.conn = v('rc'); r.connDetail = v('rc-d'); } r.isStudent = r.type === 'Student'; r.group = v('rg') || r.group;
    r.p2open = !!(r.p2first || r.p2email);
    if (document.querySelector('.kid')) r.kids = Array.prototype.map.call(document.querySelectorAll('.kid'), function (el) { return { first: el.querySelector('.kf').value.trim(), last: el.querySelector('.kl').value.trim(), group: el.querySelector('.kg').value, phone: el.querySelector('.kp').value.trim(), email: el.querySelector('.ke').value.trim(), shirt: el.querySelector('.ks') ? el.querySelector('.ks').value : '' }; });
    if (r.isStudent) r.kids = r.kids.filter(function (k) { return k.first; });
    if (r.type !== 'Adult' && !r.isStudent && !r.kids.length) r.kids = [{ first: '', last: '', group: '' }];
  }
  var gsiLoading = false;
  function googleButton(gid) {
    var draw = function () {
      var el = document.getElementById('gbtn'); if (!el || !window.google || !google.accounts) return;
      google.accounts.id.initialize({ client_id: gid, callback: function (resp) { S.msg = null; googleDone(resp.credential); } });
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 280 });
    };
    if (window.google && google.accounts) return draw();
    if (gsiLoading) return; gsiLoading = true;
    var sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = draw; document.head.appendChild(sc);
  }
  function googleDone(token) {
    app.querySelector('#gbtn') && (app.querySelector('#gbtn').innerHTML = '<span class="muted">Signing in…</span>');
    call({ action: 'google', idToken: token }).then(function (r) {
      if (r.error) { flash('err', r.error); return render(); }
      if (r.code) return loadFamily(r.code, r.me || '');
      if (r.choose) { S.choose = r.choose; return render(); }
      if (r.register) { S.reg = { email: r.email, verified: true, idToken: token, first: r.first, last: r.last, kids: [{ first: '', last: '', group: '' }] }; render(); }
    });
  }

  /* Dec 10 (Nick): adults signing up on their own say how they're connected to the program (no strangers) */
  function conns() { return (S.fam && S.fam.connections) || (S.cfg && S.cfg.connections) || []; }
  function connDetail(id, c, val) {
    if (!c) return '<div id="' + id + '-dw"></div>';
    var lab = c.ask === 'student' ? 'Which student? Their first and last name' : c.hint;
    return '<div id="' + id + '-dw"><label for="' + id + '-d">' + esc(lab) + '</label><input id="' + id + '-d" maxlength="200" value="' + esc(val || '') + '"' + (c.ask === 'student' ? ' placeholder="e.g. Ava Smith"' : '') + '></div>';
  }
  function connFields(id, sel, val) {
    var list = conns(); if (!list.length) return '';
    var c = list.filter(function (x) { return x.key === sel; })[0];
    return '<label for="' + id + '">How are you connected to the program?</label><select id="' + id + '"' + (id === 'rc' ? '' : ' class="connsel"') + '><option value="">Pick one…</option>' +
      list.map(function (x) { return '<option value="' + esc(x.key) + '"' + (x.key === sel ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + '</select>' + connDetail(id, c, val);
  }
  /* Adults already signed up on their own who haven't answered: asked first; they can't sign up for a shift until they do */
  function connCard() {
    var ask = S.fam.connectionAsk || []; if (!ask.length || !conns().length) return '';
    return '<div class="card"><h2>One quick question</h2><p class="muted">SOS Crew is for our students\' families, friends and alumni. Tell us how ' + (ask.length === 1 ? 'you\'re' : 'each person is') + ' connected to the program before ' + (S.fam.interest ? 'checking spots' : 'signing up for a shift') + '.</p>' +
      ask.map(function (pid) { return '<div>' + (ask.length > 1 ? '<div class="who">' + esc(nameOf(pid)) + '</div>' : '') + connFields('cn-' + pid, '', '') +
        '<div style="margin-top:10px"><button data-act="connsave" data-pid="' + esc(pid) + '" style="width:100%">Save</button></div></div>'; }).join('<hr>') + '</div>';
  }
  function statusCard() {
    var st = S.fam.status, it = S.fam.interest;
    if (!st.decided) return '<div class="card"><h2>Your family</h2><p class="muted">The number of shifts required of each family and student will be posted soon. You can ' + (it ? 'check spots' : 'sign up') + ' now.</p></div>';
    if (it) return '<div class="card"><h2>Your family\'s required shifts</h2>' + st.lines.map(function (l) {   // Dec 26: checking spots doesn't fill a requirement; being assigned does
      var n = (S.fam.people || []).filter(function (p) { return l.personId ? p.id === l.personId : p.type !== 'Student'; }).reduce(function (t, p) { return t + savedPicks(p.id).length; }, 0);
      var sub = 'required ' + l.owed + (it.posted ? ' · assigned ' + l.signed + (l.worked ? ' · worked ' + l.worked : '') : n ? ' · ' + n + (n === 1 ? ' spot' : ' spots') + ' checked' : ' · no spots checked yet');
      var pill = it.posted ? (l.needSignup <= 0 ? '<span class="pill done">Assigned ✓</span>' : '<span class="pill tbd">' + l.needSignup + ' not assigned yet</span>') : n ? '<span class="pill done">Spots checked ✓</span>' : l.owed > 0 ? '<span class="pill need">Check some spots</span>' : '';
      return '<div class="status-line"><div><div class="who">' + esc(l.who) + '</div><div class="whosub">' + (l.group ? esc(l.group) + ' · ' : '') + sub + '</div></div>' + pill + '</div>';
    }).join('') + '</div>';
    return '<div class="card"><h2>Your family\'s required shifts</h2>' + st.lines.map(function (l) {
      var pill = l.needSignup <= 0 ? '<span class="pill done">Signed up ✓</span>' : '<span class="pill need">' + l.needSignup + ' more</span>';
      return '<div class="status-line"><div><div class="who">' + esc(l.who) + '</div><div class="whosub">' + (l.group ? esc(l.group) + ' · ' : '') + 'required ' + l.owed + ' · signed up ' + l.signed + (l.worked ? ' · worked ' + l.worked : '') + '</div></div>' + pill + '</div>';
    }).join('') + '</div>';
  }
  /* Shirt sizes: open at the top while anyone still needs one (they can't sign up until it's picked); tucked away once everyone has one. Saves on change. */
  function shirtCard() {
    if (!sizes().length) return '';
    var ppl = S.fam.people || [], need = ppl.filter(function (p) { return !p.shirt; });
    var rows = (need.length ? need : ppl).map(function (p) { return '<div class="status-line"><div><div class="who">' + esc(p.name) + '</div><div class="whosub">' + esc(p.type === 'Student' ? p.group || 'Student' : p.type) + '</div></div><select class="shsel" data-pid="' + esc(p.id) + '" style="width:auto">' + shirtOpts(p.shirt) + '</select></div>'; }).join('');
    if (need.length) return '<div class="card"><h2>Shirt sizes</h2><p class="muted">Every volunteer gets an event shirt. Pick a size for ' + (need.length === 1 ? esc(need[0].first) : 'each person below') + ' (they can\'t ' + (S.fam.interest ? 'check spots' : 'sign up for a shift') + ' until it\'s picked).</p>' + rows + '</div>';
    return '<div class="card"><details' + (S.shOpen ? ' open' : '') + ' id="shdet"><summary>Shirt sizes</summary>' + rows + '</details></div>';
  }
  function bgCard() {
    if (!S.fam.bgOn) return '';
    var ad = (S.fam.people || []).filter(function (p) { return p.type !== 'Student'; }); if (!ad.length) return '';
    return '<div class="card"><h2>Background checks</h2><p class="muted">Adults who volunteer need a background check on file with the school. Students are exempt.' + (S.fam.bgInfo ? ' ' + esc(S.fam.bgInfo) : '') + '</p>' +
      ad.map(function (p) { var ok = p.bg === 'Cleared' || p.bg === 'Exempt'; return '<div class="status-line"><div><div class="who">' + esc(p.name) + '</div>' + (p.bgDate ? '<div class="whosub">' + esc(p.bgDate) + '</div>' : '') + '</div><span class="pill ' + (ok ? 'done' : p.bg === 'Pending' ? 'tbd' : 'need') + '">' + esc(p.bg || 'Not on file') + '</span></div>'; }).join('') + '</div>';
  }
  function mineCard() {
    var m = S.fam.mine || [], hat = S.fam.hat || [];
    if (!m.length && !hat.length) return '';
    var hl = hat.map(function (x) { var dp = dayParts(x.date); return '<li><div><div class="who">' + esc(x.person) + ' · ' + esc(x.station) + ' <span class="pill tbd">' + (x.status === 'Pending' ? 'Name in – pending' : 'Not picked') + '</span></div><div class="whosub">' + esc(dp.dow + ' ' + dp.md + ', ' + x.label) + (x.status === 'Pending' ? ' · doesn\'t count toward your shifts unless you\'re placed' : ' · thanks for offering') + '</div></div>' + (x.status === 'Pending' ? '<button class="sm ghost" data-act="hatout" data-id="' + esc(x.hatId) + '">Take name out</button>' : '') + '</li>'; }).join('');
    return '<div class="card mine"><h2>' + (S.fam.interest && m.length ? 'Your assigned spots' : 'Your shifts') + '</h2><ul>' + m.map(function (x) {
      var dp = dayParts(x.date), act = x.asked ? '<button class="sm ghost" data-act="askback" data-id="' + esc(x.signupId) + '">Never mind</button>' : x.status === 'Signed up' ? '<button class="sm ghost" data-act="' + (x.extraId ? 'xcancel' : 'cancel') + '" data-id="' + esc(x.extraId || x.signupId) + '">' + (S.fam.interest && !x.extraId ? 'Can\'t make it' : 'Cancel') + '</button>' : '<span class="pill done">' + esc(x.status) + '</span>';
      var lead = '';
      if (x.lead) lead = '<div class="leadline">Point person: <b>' + esc(x.lead.name) + '</b>' + (x.lead.phone ? ' <a class="cbtn" href="tel:' + tel(x.lead.phone) + '">Call</a><a class="cbtn" href="' + smsHref([x.lead.phone], 'Hi ' + x.lead.name + ', this is ' + x.person + ' (' + x.station + ', ' + dp.dow + ' ' + x.label + '). ') + '">Text</a>' : '<div class="whosub">' + esc(x.lead.opens || '') + '</div>') + '</div>';
      return '<li><div><div class="who">' + esc(x.person) + ' · ' + esc(x.station) + (x.post ? ' <span class="pill tbd">' + esc(x.post) + '</span>' : '') + '</div><div class="whosub">' + esc(dp.dow + ' ' + dp.md + ', ' + x.label) + '</div>' + (x.asked ? '<div class="whosub"><b>Can\'t make it: waiting for a coordinator to approve</b></div>' : '') + lead + '</div>' + act + '</li>';
    }).join('') + hl + '</ul></div>';
  }
  /* Dec 10: volunteer box lunches (Jimmy John's), ordered on the pre-order page with ?for=volunteer */
  function mealCard() {
    var m = S.fam.meals; if (!C.MEALS || !m || (!m.open && !m.order)) return '';   // MEALS: sandbox only for now (config.js)
    var o = m.order, url = 'director-packets/preorder/?for=volunteer', paid = o && /^(yes|venmo|cash)$/i.test(o.paid || '');
    var body = o
      ? '<div class="status-line"><div><div class="who">' + o.boxes + (o.boxes === 1 ? ' box' : ' boxes') + ' · $' + Number(o.total).toFixed(2) + '</div><div class="whosub">' + (o.time ? 'Pick up at ' + esc(o.time) + ' on contest day' : 'Pickup time not picked') + '</div></div><span class="pill ' + (paid ? 'done' : 'need') + '">' + (paid ? 'Paid' : 'Not paid yet') + '</span></div>'
      : '<p class="muted">Working a shift? Order a Jimmy John\'s box lunch (sandwich, chips and a cookie) for $' + Number(m.price).toFixed(2) + ' a box, for yourself and anyone in your family.' + (m.until ? ' Order by ' + esc(m.until) + '.' : '') + '</p>';
    return '<div class="card"><h2>Volunteer meals</h2>' + body + (m.open ? '<div class="row"><a class="cbtn' + (o ? '' : ' alt') + '" href="' + url + '">' + (o ? 'Change your order' : 'Order box lunches') + '</a></div>' : '<p class="muted" style="margin-bottom:0">Orders are closed.</p>') + '</div>';
  }
  function calCard() {
    var c = S.fam.calendar; if (!c || !(S.fam.mine || []).length) return '';
    return '<div class="card"><details' + (S.calOpen ? ' open' : '') + ' id="caldet"><summary>Put your family\'s shifts on your calendar</summary>' +
      '<p class="muted">It updates on its own: new shifts, time changes and cancellations show up without doing anything.</p>' +
      '<div class="row" style="flex-wrap:wrap"><a class="cbtn alt" href="' + esc(c.webcal) + '">iPhone / Mac / Outlook</a><a class="cbtn" href="' + esc(c.google) + '" target="_blank" rel="noopener">Google Calendar</a>' +
      '<button class="link" data-act="calcopy" data-link="' + esc(c.https) + '">Copy link</button></div>' +
      '<p class="muted" style="margin-bottom:0">Reminders come the day before and 2 hours before. On iPhone, if they don\'t show: Settings › Calendar › Accounts › Subscribed Calendars › SOS Crew › turn off <b>Remove Alerts</b>. Google Calendar shows the shifts but doesn\'t send reminders for subscribed calendars, so set your own reminder or check back here.</p></details></div>';
  }
  function tabs() {
    return '<div class="tabs" role="tablist">' + S.day.days.map(function (d) {
      var dp = dayParts(d.date);
      return '<button class="tab' + (d.date === S.day.date ? ' on' : '') + '" role="tab" data-act="day" data-date="' + d.date + '"><div class="d1">' + esc(dp.dow) + '</div><div class="d2">' + esc(dp.md) + '</div></button>';
    }).join('') + '</div>';
  }
  // Positions that use the SOS Crew app on contest day: a small "Uses the app" flag by the name, plus their tutorials (help/contest-day/)
  var APP_POS = [
    [/check-in/i, [['check-in-desk', 'Check-in desk', '1:07']]],
    [/guide/i, [['guides', 'Guides', '1:38']]],
    [/trailer lot|transportation/i, [['prop-crews', 'Prop crews', '1:00']]],
    [/gym door|performance door/i, [['inspection-door', 'Performance door', '0:26']]],
    [/prop in door|prop out door|prop staging/i, [['prop-crews', 'Prop crews', '1:00']]],
    [/^inspection/i, [['inspection-door', 'Inspection', '0:26']]],
    [/contest hq/i, [['hq-board', 'HQ board', '1:16']]]
  ].concat(C.TICKETS ? [[/ticket/i, []]] : []);   // Dec 23: the ticket screen; no tutorial yet
  function appPos(name) { for (var i = 0; i < APP_POS.length; i++) if (APP_POS[i][0].test(name || '')) return APP_POS[i][1]; return null; }
  var PHONE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>';
  function appNote(tut) {
    if (!tut.length) return '<div class="appnote">' + PHONE_SVG + '<span>You\'ll use the SOS Crew app on your phone during this shift.</span></div>';
    var all = tut.concat([['how-tracking-works', 'How tracking works', '1:56']]);
    return '<div class="appnote">' + PHONE_SVG + '<span>You\'ll use the SOS Crew app on your phone during this shift. Watch: ' +
      all.map(function (t) { return '<a href="help/contest-day/' + t[0] + '/" target="_blank" rel="noopener">' + esc(t[1]) + '</a> <span class="len">(' + t[2] + ')</span>'; }).join(' · ') + '</span></div>';
  }
  /* Dec 14 (Nick): a pick is a preference, not a guarantee; coordinators may move people to cover every station. */
  var PICK_NOTE = 'Your pick is a preference, not a guarantee. We\'re all volunteers, and the coordinators may need to move people to make sure every station is covered. If we move you, we\'ll let you know.';
  function station(s) {
    var app = appPos(s.station), full = s.open <= 0, yours = s.yours.map(function (y) { return nameOf(y.person); }).join(', ');
    var btn = '';
    if (S.fam.open && !full && s.can.length) btn = '<button class="sm" data-act="pick" data-id="' + esc(s.id) + '">Sign up</button>';
    else if (S.fam.hatOpen && s.hatFor && s.hatFor.length) btn = '<button class="sm ghost" data-act="hatpick" data-id="' + esc(s.id) + '">Put my name in</button>';
    else if ((!full || s.who === 'Assigned') && s.reason && !s.can.length) btn = '<span class="pill tbd">' + esc(s.reason) + '</span>';
    var picker = S.picking === s.id ? '<div class="picker"><div class="muted" style="margin-bottom:6px">' + PICK_NOTE + '</div><div class="muted" style="margin-bottom:6px">Who is working this?</div><div class="row">' +
      s.can.map(function (pid) { return '<button class="sm" data-act="claim" data-id="' + esc(s.id) + '" data-pid="' + esc(pid) + '">' + esc(nameOf(pid)) + '</button>'; }).join('') +
      '<button class="sm ghost" data-act="pick" data-id="">Never mind</button></div></div>' : '';
    if (S.hatPicking === s.id) picker = '<div class="picker"><div class="muted" style="margin-bottom:6px">The coordinators fill this spot. Putting a name in doesn\'t hold it or count toward your shifts until they place you; we\'ll let you know either way.</div>' +
      '<label for="hatnote">Anything they should know? (optional)</label><input id="hatnote" maxlength="300" placeholder="e.g. I did this last year">' +
      '<div class="row" style="margin-top:8px">' + s.hatFor.map(function (pid) { return '<button class="sm" data-act="hatadd" data-id="' + esc(s.id) + '" data-pid="' + esc(pid) + '">' + esc(nameOf(pid)) + '</button>'; }).join('') +
      '<button class="sm ghost" data-act="hatpick" data-id="">Never mind</button></div></div>';
    if (s.who === 'Assigned') full = !(S.fam.hatOpen && s.hatFor && s.hatFor.length);
    return '<div class="st' + (full ? ' full' : '') + '"><div><div class="nm">' + esc(s.station) + (app ? ' <span class="appflag" title="Uses the SOS Crew app">' + PHONE_SVG + 'Uses the app</span>' : '') + '</div>' + (s.desc ? '<div class="desc">' + esc(s.desc) + '</div>' : '') + (app ? appNote(app) : '') + '<div class="meta">' +
      (s.who === 'Assigned' ? (S.fam.hatOpen && s.hatFor && s.hatFor.length ? 'Filled by the coordinators. Think you\'re a fit? Ask to fill this role.' : 'Filled by the coordinators') : full ? '<span class="open zero">Full</span>' : '<span class="open">' + s.open + ' of ' + s.spots + ' open</span>') +
      (s.counts !== 1 ? ' · counts as ' + s.counts : '') + (s.notes ? ' · ' + esc(s.notes) : '') + '</div>' +
      (yours ? '<div class="yours">You: ' + esc(yours) + '</div>' : '') + (s.hatIn && s.hatIn.length ? '<div class="yours">Name in: ' + esc(s.hatIn.map(function (h) { return nameOf(h.person); }).join(', ')) + ' · pending</div>' : '') + (s.names && s.names.length ? '<div class="names">' + esc(s.names.join(', ')) + '</div>' : '') + '</div>' + btn + '</div>' + picker;
  }
  /* Dec 26 (Nick): people check the spots they're interested in; the coordinators assign them. One person at a time; checks
   * are kept on the page until Save sends everyone's at once. */
  var ANY = 'ANY';
  function savedPicks(pid) { var it = S.fam.interest; return (it && it.picks[pid]) || []; }
  function isPicked(pid, id) { var c = S.picks[pid] || {}; return id in c ? c[id] : savedPicks(pid).indexOf(id) >= 0; }
  function pickCount(pid) { var c = S.picks[pid] || {}, n = savedPicks(pid).filter(function (id) { return !(id in c); }).length; Object.keys(c).forEach(function (id) { if (c[id]) n++; }); return n; }
  function pickChanges() {
    return (S.fam.people || []).map(function (p) {
      var c = S.picks[p.id] || {}, was = savedPicks(p.id), ids = Object.keys(c).filter(function (id) { return c[id] !== (was.indexOf(id) >= 0); });
      var d = S.says[p.id] || {}, notes = {}; Object.keys(d).forEach(function (id) { if (isPicked(p.id, id) && d[id].trim() !== savedSay(p.id, id)) notes[id] = d[id].trim(); });
      return { personId: p.id, add: ids.filter(function (id) { return c[id]; }), remove: ids.filter(function (id) { return !c[id]; }), notes: notes };
    }).filter(function (x) { return x.add.length || x.remove.length || Object.keys(x.notes).length; });
  }
  /* Dec 28 (Nick): checking a spot the coordinators fill opens a comment box, as the hat had. Saved with the checks. */
  function savedSay(pid, id) { var it = S.fam.interest; return ((it && it.notes && it.notes[pid]) || {})[id] || ''; }
  function sayBox(p, s) {
    var d = S.says[p.id] || {}, sid = esc('sy-' + s.id);
    return '<div class="say"' + (isPicked(p.id, s.id) ? '' : ' hidden') + '><label for="' + sid + '">Anything the coordinators should know? (optional)</label><input id="' + sid + '" class="saybox" maxlength="300" data-id="' + esc(s.id) + '" data-pid="' + esc(p.id) + '" value="' + esc(s.id in d ? d[s.id] : savedSay(p.id, s.id)) + '" placeholder="e.g. I did this last year"' + (S.fam.open ? '' : ' disabled') + '></div>';
  }
  function pickPerson() { var ppl = S.fam.people || []; return ppl.filter(function (p) { return p.id === S.pickFor; })[0] || ppl[0]; }
  function pickBar() {
    var ch = S.fam && S.fam.interest ? pickChanges() : []; if (!ch.length) return '';
    return '<div class="pickbar" role="status"><span>Not saved yet: <b>' + esc(ch.map(function (x) { return nameOf(x.personId); }).join(', ')) + '</b></span><button data-act="picksave">Save</button></div>';
  }
  /** After a check: only the counts and the Save bar change, so the page doesn't jump. */
  function pickSync() {
    var bar = document.getElementById('pickbar'); if (bar) bar.innerHTML = pickBar();
    Array.prototype.forEach.call(app.querySelectorAll('[data-count]'), function (el) { el.textContent = pickCount(el.getAttribute('data-count')) || ''; });
  }
  function pickBox(p, id, title, more) {
    var bid = esc('pk-' + id);
    return '<div class="pk"><input type="checkbox" id="' + bid + '" class="pkbox" data-id="' + esc(id) + '" data-pid="' + esc(p.id) + '"' + (isPicked(p.id, id) ? ' checked' : '') + (S.fam.open ? '' : ' disabled') + '><div class="pkt"><label class="nm" for="' + bid + '">' + title + '</label>' + more + '</div></div>';
  }
  function pickSpot(p, s) {
    var app = appPos(s.station), others = (S.fam.people || []).filter(function (x) { return x.id !== p.id && isPicked(x.id, s.id); }).map(function (x) { return x.first; });
    var meta = [s.counts !== 1 ? 'counts as ' + s.counts : '', s.notes].filter(String).join(' · ');
    return pickBox(p, s.id, esc(s.station) + (app ? ' <span class="appflag" title="Uses the SOS Crew app">' + PHONE_SVG + 'Uses the app</span>' : ''),
      (s.desc ? '<div class="desc">' + esc(s.desc) + '</div>' : '') + (app ? appNote(app) : '') + (meta ? '<div class="meta">' + esc(meta) + '</div>' : '') + (others.length ? '<div class="names">Also checked by ' + esc(others.join(', ')) + '</div>' : '') + (s.ask ? sayBox(p, s) : ''));
  }
  function interestCards() {   // one page: every day's spots, each card headed with its day (Nick, Dec 26)
    var ppl = S.fam.people || [], p = pickPerson(); if (!p) return '';
    var html = '<div class="card" id="pickcard"><h2>Check the spots you\'re interested in</h2><p class="muted">Check as many as you like. The coordinators assign everyone a spot, using what you checked as much as they can. We\'re all volunteers and every station has to be covered, so it may be a spot you didn\'t check. ' +
      (S.fam.interest.posted ? 'Assigned spots show at the top of this page.' : 'Your assigned spot will show on this page once it\'s set.') + '</p>' +
      (ppl.length > 1 ? '<div class="who">Who are you checking spots for?</div><div class="chips">' + ppl.map(function (x) { return '<button class="chip' + (x.id === p.id ? ' on' : '') + '" aria-pressed="' + (x.id === p.id) + '" data-act="pickfor" data-pid="' + esc(x.id) + '">' + esc(x.first) + ' <b class="cnt" data-count="' + esc(x.id) + '">' + (pickCount(x.id) || '') + '</b></button>'; }).join('') + '</div>' : '') +
      pickBox(p, ANY, 'Happy to help anywhere', '<div class="desc">Put ' + esc(p.first) + ' wherever help is needed most.</div>') + '</div>';
    if (S.day.draft) html += '<div class="banner warn">Times are a draft until the contest schedule is final.</div>';
    if (ppl.length > 1) html += '<div class="muted" style="margin:10px 16px 0">Checking spots for <b>' + esc(p.first) + '</b></div>';
    var hidden = 0, hats = [];
    html += S.day.blocks.map(function (b) {
      var sts = b.stations.filter(function (s) { if (s.who === 'Assigned') { hats.push(s); return false; } if (s.can.indexOf(p.id) < 0) { hidden++; return false; } return true; });
      return sts.length ? '<div class="card picks"><h2>' + esc(dayParts(b.date || S.day.date).long + (/^all day$/i.test(b.label) ? '' : ' · ' + b.label)) + '</h2>' + sts.map(function (s) { return pickSpot(p, s); }).join('') + '</div>' : '';
    }).join('');
    if (hidden) html += '<div class="muted" style="margin:10px 16px 0">' + hidden + (hidden === 1 ? ' spot isn\'t' : ' spots aren\'t') + ' listed because ' + (hidden === 1 ? 'it\'s' : 'they\'re') + ' not open to ' + esc(p.first) + ' (for example, adults only).</div>';
    if (hats.length) {
      var hk = 'hats', hopen = S.open[hk] || hats.some(function (s) { return s.id === S.hatPicking; });
      html += '<details class="card block" data-key="' + esc(hk) + '"' + (hopen ? ' open' : '') + '><summary><span class="bl">Filled by the coordinators</span></summary>' + hats.map(station).join('') + '</details>';
    }
    return html;
  }
  function keep(s) {
    if (S.onlyOpen && (s.open <= 0 || s.who === 'Assigned') && !s.yours.length) return false;
    var f = Object.keys(S.filter);
    return !f.length || S.filter[s.station];
  }
  function filterCard() {
    var names = {}; S.day.blocks.forEach(function (b) { b.stations.forEach(function (s) { names[s.station] = 1; }); });
    var list = Object.keys(names).sort(), n = Object.keys(S.filter).length;
    return '<div class="card filter"><details' + (S.fopen ? ' open' : '') + ' id="fdet"><summary>Filter' + (n ? ' · ' + n + ' station' + (n > 1 ? 's' : '') : '') + (S.onlyOpen ? ' · open spots only' : '') + '</summary>' +
      '<label class="tog"><input type="checkbox" id="fopen"' + (S.onlyOpen ? ' checked' : '') + '> Only show spots with openings</label>' +
      '<div class="chips">' + list.map(function (x) { return '<button class="chip' + (S.filter[x] ? ' on' : '') + '" data-act="fchip" data-st="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px"><button class="sm ghost" data-act="fclear">Clear</button><button class="sm ghost" data-act="expand">Expand all</button><button class="sm ghost" data-act="collapse">Collapse all</button></div></details></div>';
  }
  function saveView() { put('sosView', JSON.stringify({ filter: S.filter, onlyOpen: S.onlyOpen })); }
  function extraCard() {
    var who = S.day.extraHelpFor || [];
    if (!S.fam.open || !who.length || !S.day.blocks.length) return '';
    var lo = Math.min.apply(null, S.day.blocks.map(function (b) { return b.start; })), hi = Math.max.apply(null, S.day.blocks.map(function (b) { return b.end; }));
    var opts = function (sel) { var o = ''; for (var m = lo; m <= hi; m += 30) o += '<option value="' + hhmm(m) + '"' + (m === sel ? ' selected' : '') + '>' + label(m) + '</option>'; return o; };
    return '<div class="card"><h2>Extra Help</h2><p class="muted">The spots open to ' + esc(who.map(nameOf).join(', ')) + ' this day are taken. Sign up for Extra Help and pick your hours; the coordinators will put you where you\'re needed.</p>' +
      '<label for="xp">Who</label><select id="xp">' + who.map(function (p) { return '<option value="' + esc(p) + '">' + esc(nameOf(p)) + '</option>'; }).join('') + '</select>' +
      '<div class="row"><div><label for="xs">From</label><select id="xs">' + opts(lo) + '</select></div><div><label for="xe">To</label><select id="xe">' + opts(Math.min(hi, lo + 180)) + '</select></div></div>' +
      '<div style="margin-top:12px"><button data-act="extra" style="width:100%">Sign up for Extra Help</button></div></div>';
  }
  /* Dec 9: a student can sign in with their own email (not a school one); it opens this same family page. */
  /* Dec 14 (Nick): anyone on a shift that uses the app needs their own email, so every person's can be set here (adults can't be cleared here). */
  function stuCard() {
    var st = S.fam.people || []; if (!st.length) return '';
    return '<div class="card"><details' + (S.seOpen ? ' open' : '') + ' id="sedet"><summary>Sign-in emails</summary><p class="muted">Each person can sign in with their own email and see this page too. Anyone working a shift that uses the SOS Crew app needs their own, because their station screen opens only on a phone signed in as them. Students: use a personal email; school email addresses can\'t get our sign-in links.</p>' +
      st.map(function (p) { return '<label for="se-' + esc(p.id) + '">' + esc(p.name) + '</label><div class="row"><div><input id="se-' + esc(p.id) + '" type="email" placeholder="(none)" value="' + esc(p.email || '') + '"></div><div style="flex:0 0 auto"><button class="sm ghost" data-act="stuemail" data-pid="' + esc(p.id) + '">Save</button></div></div>'; }).join('') + '</details></div>';
  }
  /* Dec 14 (Nick): contest-day station screens (guides especially) open only on the phone of the person working the shift.
   * Says who this phone is signed in as, and lets the family email each other station person their own sign-in link. */
  function meCard() {
    var st = (S.fam.me && S.fam.me.station) || []; if (!st.length) return '';
    var mine = st.filter(function (p) { return p.me; }), others = st.filter(function (p) { return !p.me; });
    return '<div class="card"><h2>Contest-day station screens</h2><p class="muted">The station screen (like Guide) opens only on the phone of the person working the shift, so each person signs in as themselves on their own phone.</p>' +
      mine.map(function (p) { return '<div class="status-line"><div><div class="who">' + esc(p.name) + '</div><div class="whosub">This phone is signed in as ' + esc(p.first) + '</div></div><span class="pill done">✓</span></div>'; }).join('') +
      others.map(function (p) {
        return '<div class="status-line"><div><div class="who">' + esc(p.name) + '</div><div class="whosub">' + (p.email ? 'Opens on a phone signed in with ' + esc(p.email) + ' (' + esc(p.first) + '\'s own email)' :'No email of ' + esc(p.first) + '\'s own on file. ' + 'Add one under Sign-in emails below, or a coordinator can show ' + esc(p.first) + '\'s sign-in QR at the check-in table.') + '</div></div>' +
          (p.email ? '<button class="sm ghost" data-act="sendme" data-pid="' + esc(p.id) + '">Email ' + esc(p.first) + ' the link</button>' : '') + '</div>';
      }).join('') + '</div>';
  }
  /* Dec 29 (Nick): an adult who can't volunteer comes off the coordinators' list, and can come back. Students stay on for linking. */
  function awayCard() {
    var away = S.fam.away; if (!away) return '';   // a server from before this
    var ppl = S.fam.people || [], ad = ppl.filter(function (p) { return p.type !== 'Student'; }); if (!ad.length && !away.length) return '';
    var row = function (p, sub, act, txt) { return '<div class="status-line"><div><div class="who">' + esc(p.name) + '</div>' + (sub ? '<div class="whosub">' + sub + '</div>' : '') + '</div><button class="sm ghost" data-act="' + act + '" data-pid="' + esc(p.id) + '" aria-label="' + esc(p.name + ': ' + txt) + '">' + esc(txt) + '</button></div>'; };
    return '<div class="card" id="awaycard"><h2>Adults in your family</h2><p class="muted">If someone can\'t volunteer this year, let us know here. If they already have a spot, a coordinator has to approve it first.</p>' +
      ad.map(function (p) { return row(p, '', 'canthelp', 'Can\'t help this year'); }).join('') +
      away.map(function (p) { return row(p, p.waits ? 'Can\'t help this year · waiting for a coordinator to approve' : 'Can\'t help this year', 'canhelp', 'Can help after all'); }).join('') +
      (ppl.length > ad.length ? '<p class="muted" style="margin-bottom:0">Students stay on your family. If a student can\'t help, contact us at the address at the bottom of this page.</p>' : '') + '</div>';
  }
  function addCard() {
    var g = (S.fam.groups || []).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
    return '<div class="card"><details><summary>Someone missing from your family?</summary>' +
      '<div class="row"><div><label for="af">First name</label><input id="af"></div><div><label for="al">Last name</label><input id="al"></div></div>' +
      '<label for="at">They are a</label><select id="at"><option>Parent</option><option>Student</option><option value="Adult">Other adult (grandparent, friend)</option></select>' +
      '<label for="ag">Student group</label><select id="ag"><option value="">(students only)</option>' + g + '</select>' +
      '<div class="whosub">A current student? Pick Student; students are exempt from background checks.</div>' +
      '<label for="aph">Cell phone (for texts; students too, if they have one)</label><input id="aph" type="tel">' +
      '<label for="aem">Email, if they want to sign in too (optional; students: not a school email)</label><input id="aem" type="email">' +
      (sizes().length ? '<label for="ash">Shirt size</label><select id="ash">' + shirtOpts('') + '</select>' : '') +
      '<div style="margin-top:12px"><button class="ghost" data-act="add" style="width:100%">Add to my family</button></div></details></div>';
  }
  function renderFamily() {
    var dp = S.day && S.day.date ? dayParts(S.day.date) : null;
    var html = header(S.fam.family.name) + banner();
    if (!S.fam.open) html += '<div class="banner info">Signups aren\'t open yet. You can look around; we\'ll email when they open.</div>';
    if (S.fam.units && (S.fam.units.board || S.fam.units.track || S.fam.units.tickets)) html += '<div class="card unitlinks"><h2>Contest day</h2><div class="row" style="flex-wrap:wrap">' + (S.fam.units.board ? '<a class="cbtn alt" href="board.html">HQ board</a>' : '') + (S.fam.units.track ? '<a class="cbtn" href="track.html">My station screen</a>' : '') + (S.fam.units.tickets ? '<a class="cbtn" href="tickets/">Ticket screen</a>' : '') + '</div>' + (S.fam.units.board || S.fam.units.track ? '<p class="muted" style="margin-bottom:0">Sign in there with Google, or use your tracker link.</p>' : '') + '</div>';
    var assigned = S.fam.interest && S.fam.interest.posted;   // Dec 26: assigned spots go first, since people didn't pick them themselves
    html += (assigned ? mineCard() : '') + meCard() + connCard() + shirtCard() + statusCard() + awayCard() + bgCard() + (assigned ? '' : mineCard()) + calCard() + mealCard();
    if (S.day && S.day.days.length && S.fam.interest) html += interestCards();
    else if (S.day && S.day.days.length) {
      html += tabs();
      if (S.day.draft) html += '<div class="banner warn">Times are a draft until the contest schedule is final. If your shift moves, we\'ll email you.</div>';
      html += '<div class="muted" style="margin:10px 16px 0">' + esc(dp.long) + '</div>';
      html += filterCard();
      var shown = 0;
      html += S.day.blocks.map(function (b) {
        var sts = b.stations.filter(keep);
        if (!sts.length) return '';
        shown++;
        var key = S.day.date + '|' + b.start, open = S.open[key] || S.picking && sts.some(function (x) { return x.id === S.picking; });
        var free = sts.reduce(function (n, x) { return n + (x.who === 'Assigned' ? 0 : x.open); }, 0);
        var mineHere = sts.some(function (x) { return x.yours.length; });
        var allAssigned = sts.every(function (x) { return x.who === 'Assigned'; });
        var invite = !free && S.fam.hatOpen && sts.some(function (x) { return x.hatFor && x.hatFor.length; });
        return '<details class="card block" data-key="' + esc(key) + '"' + (open ? ' open' : '') + '><summary><span class="bl">' + esc(b.label) + '</span>' +
          '<span class="bs">' + (mineHere ? '<span class="pill done">You\'re on</span> ' : '') + '<span class="open' + (free || invite ? '' : ' zero') + '">' + (free ? free + ' open' : invite ? 'Ask to fill this role' : allAssigned ? 'Coordinators fill' : 'Full') + '</span></span></summary>' +
          sts.map(station).join('') + '</details>';
      }).join('');
      if (!shown) html += '<div class="card"><p class="muted">Nothing matches your filter this day. <button class="link" data-act="fclear">Show everything</button></p></div>';
      html += extraCard();
    } else html += '<div class="card"><p class="muted">No shifts posted yet.</p></div>';
    app.innerHTML = html + stuCard() + addCard() + footer() + '<div id="pickbar">' + pickBar() + '</div>';
    toSpots();
  }
  /** A ?spots= link opens at the checklist. Anyone who first has to answer something (shirt size, connection) sees that at the top, then lands here. */
  function toSpots() {
    var el = S.toSpots && document.getElementById('pickcard'), p = el && pickPerson(); if (!p) return;
    if ((S.fam.connectionAsk || []).length || (sizes().length && !p.shirt)) return;
    S.toSpots = false; el.scrollIntoView(); window.scrollBy(0, -12);
  }

  // ---------- data
  function flash(kind, text) { S.msg = { kind: kind, text: text }; }
  function loadFamily(code, me) {
    S.busy = true;
    if (me !== undefined) S.me = me;   // a new sign-in says who this phone is (or nobody: a typed family code)
    return call({ action: 'family', code: code, withDay: 1, date: S.date || '', me: S.me }).then(function (r) {
      if (r.error) { if (r.badCode) { put(KEY, ''); put(KEYME, ''); S.code = S.me = ''; } flash('err', r.error); S.fam = null; return; }
      S.code = code; put(KEY, code); put(KEYME, S.me); takePage(r);
      // contest day: volunteers with a station go straight to their screen (once a session, so Back returns here); with both a unit station and the ticket table they pick
      if (r.units && !r.units.track !== !r.units.tickets && r.units.today && !(function () { try { return sessionStorage.getItem('sosLaunched'); } catch (x) { return '1'; } })()) { try { sessionStorage.setItem('sosLaunched', '1'); } catch (x) {} location.href = r.units.tickets ? 'tickets/' : 'track.html'; return; }
      if (!r.day) return loadDay(S.date);   // a server from before Dec 2026 doesn't send the day with the family
    }).then(function () { S.busy = false; render(); });
  }
  function loadDay(date) {
    S.pre = null;
    return call({ action: 'day', code: S.code, date: date || '' }).then(function (r) {
      if (r.error) { flash('err', r.error); return; }
      S.day = r; S.date = r.date;
    });
  }
  function refresh(okText) {
    var done = function () { if (okText) flash('ok', okText); render(); };
    if (S.pre) { var p = S.pre; S.pre = null; takePage(p); done(); return Promise.resolve(); }   // the change already brought the page back
    return call({ action: 'family', code: S.code, withDay: 1, date: S.date || '' }).then(function (r) { if (!r.error) takePage(r); if (!r.error && !r.day) return loadDay(S.date); })
      .then(done);
  }
  function render() { S.code && S.fam ? renderFamily() : renderSignIn(); }

  // ---------- actions
  app.addEventListener('toggle', function (e) {
    var d = e.target; if (!d || d.tagName !== 'DETAILS') return;
    if (d.id === 'fdet') { S.fopen = d.open; return; }
    if (d.id === 'caldet') { S.calOpen = d.open; return; }
    if (d.id === 'shdet') { S.shOpen = d.open; return; }
    if (d.id === 'sedet') { S.seOpen = d.open; return; }
    var k = d.getAttribute('data-key'); if (k) S.open[k] = d.open;
  }, true);
  app.addEventListener('change', function (e) {
    if (e.target.classList.contains('pkbox')) { var kp = e.target.getAttribute('data-pid'); (S.picks[kp] = S.picks[kp] || {})[e.target.getAttribute('data-id')] = e.target.checked; var say = e.target.closest('.pk').querySelector('.say'); if (say) say.hidden = !e.target.checked; pickSync(); return; }
    if (e.target.classList.contains('shsel') && e.target.value) { var sp = e.target.getAttribute('data-pid'), sz = e.target.value; e.target.disabled = true; S.msg = null;
      call({ action: 'setShirt', code: S.code, personId: sp, size: sz }).then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : nameOf(sp) + ': ' + sz + ' saved.'); }); return; }
    if (e.target.id === 'rtype' || e.target.id === 'rc') { readRegister(); render(); return; }
    if (e.target.classList.contains('connsel')) { var cd = document.getElementById(e.target.id + '-dw'), cdef = conns().filter(function (c) { return c.key === e.target.value; })[0]; if (cd) cd.outerHTML = connDetail(e.target.id, cdef, ''); return; } if (e.target.id === 'fopen') { S.onlyOpen = e.target.checked; saveView(); render(); } });
  app.addEventListener('input', function (e) {
    if (!e.target.classList.contains('saybox')) return;
    var sp = e.target.getAttribute('data-pid'); (S.says[sp] = S.says[sp] || {})[e.target.getAttribute('data-id')] = e.target.value; pickSync();
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    var lock = function () { b.disabled = true; };
    S.msg = null;
    if (act === 'start') {
      var em = document.getElementById('em').value.trim(); if (!em) return; S.email = em; lock();
      call({ action: 'start', email: em }).then(function (r) {
        if (r.error) flash('err', r.error);
        else if (r.register) S.reg = { email: r.email, kids: [{ first: '', last: '', group: '' }] };
        else flash('ok', r.msg);
        render();
      });
    }
    else if (act === 'usecode') { S.choose = null; loadFamily(b.getAttribute('data-code'), b.getAttribute('data-me') || ''); }
    else if (act === 'kidadd') { readRegister(); S.reg.kids.push({ first: '', last: '', group: '' }); render(); }
    else if (act === 'kidrm') { readRegister(); S.reg.kids.splice(+b.getAttribute('data-i'), 1); render(); }
    else if (act === 'regcancel') { S.reg = null; render(); }
    else if (act === 'register') {
      readRegister(); lock(); sendRegister();
    }
    else if (act === 'regjoin' || act === 'reghome' || act === 'regother') {
      Array.prototype.forEach.call(app.querySelectorAll('[data-act^="reg"]'), function (x) { x.disabled = true; });
      sendRegister(act.slice(3), id);
    }
    else if (act === 'regedit') { S.reg.match = null; render(); }
    else if (act === 'signin') { var c = document.getElementById('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!c) return; lock(); loadFamily(c, c === get(KEY) ? S.me : ''); }
    else if (act === 'sendcode') { lock(); call({ action: 'sendCode', email: document.getElementById('em').value }).then(function (r) { flash(r.error ? 'err' : 'ok', r.error || r.msg); render(); }); }
    else if (act === 'signout') { put(KEY, ''); put(KEYME, ''); S.code = S.me = ''; S.fam = null; S.day = null; S.picks = {}; S.says = {}; S.pickFor = ''; try { window.google && google.accounts.id.disableAutoSelect(); } catch (x) {} render(); }
    else if (act === 'day') { S.picking = ''; loadDay(b.getAttribute('data-date')).then(render); }
    else if (act === 'calcopy') { var lk = b.getAttribute('data-link'); (navigator.clipboard ? navigator.clipboard.writeText(lk) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { prompt('Copy this calendar link:', lk); }); }
    else if (act === 'fchip') { var st = b.getAttribute('data-st'); if (S.filter[st]) delete S.filter[st]; else S.filter[st] = 1; saveView(); render(); }
    else if (act === 'fclear') { S.filter = {}; S.onlyOpen = false; saveView(); render(); }
    else if (act === 'expand' || act === 'collapse') { S.day.blocks.forEach(function (bl) { S.open[S.day.date + '|' + bl.start] = act === 'expand'; }); render(); }
    else if (act === 'pickfor') { S.pickFor = b.getAttribute('data-pid'); render(); }
    else if (act === 'picksave') {
      var chs = pickChanges(), who = chs.map(function (x) { return nameOf(x.personId); }); lock(); b.textContent = 'Saving…';
      Array.prototype.forEach.call(app.querySelectorAll('.pkbox,.saybox'), function (x) { x.disabled = true; });   // nothing can change under the save
      call({ action: 'interestSave', code: S.code, changes: chs }).then(function (r) {
        if (r.error) { flash('err', r.error); render(); window.scrollTo(0, 0); return; }   // what they checked stays checked, still unsaved
        S.picks = {}; S.says = {}; return refresh('Saved for ' + who.join(', ') + '. Thank you!').then(function () { window.scrollTo(0, 0); });
      });
    }
    else if (act === 'pick') { S.picking = id || ''; S.hatPicking = ''; render(); }
    else if (act === 'hatpick') { S.hatPicking = id || ''; S.picking = ''; render(); }
    else if (act === 'hatadd') { var hp = b.getAttribute('data-pid'), nt = (document.getElementById('hatnote') || {}).value || ''; lock(); call({ action: 'hatAdd', code: S.code, shiftId: id, personId: hp, note: nt }).then(function (r) { S.hatPicking = ''; if (r.error) { flash('err', r.error); return refresh(); } return refresh(nameOf(hp) + '\'s name is in. The coordinators will let you know.'); }); }
    else if (act === 'hatout') { if (!confirm('Take this name out?')) return; lock(); call({ action: 'hatWithdraw', code: S.code, hatId: id }).then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : 'Name taken out.'); }); }
    else if (act === 'claim') { lock(); var pid = b.getAttribute('data-pid'); call({ action: 'claim', code: S.code, shiftId: id, personId: pid }).then(function (r) { S.picking = ''; if (r.needEmail) S.seOpen = true; if (r.error) { flash('err', r.error); return refresh(); } return refresh(nameOf(pid) + ' is signed up. Thank you!'); }); }   // needEmail (Dec 14): opens Student sign-in to add it
    else if (act === 'cancel' || act === 'xcancel') {
      var ask = act === 'cancel' && (S.fam.mine || []).some(function (x) { return x.signupId === id && x.ask; });   // Dec 29: an assigned spot needs a coordinator's OK
      if (!confirm(ask ? 'Ask to give up this spot? It stays yours until a coordinator approves.' : S.fam.interest && act === 'cancel' ? 'Give up this spot? The coordinators will need to find someone else for it.' : 'Cancel this shift?')) return; lock();
      call(act === 'cancel' ? { action: 'cancel', code: S.code, signupId: id } : { action: 'extraCancel', code: S.code, extraId: id }).then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : r.asked ? 'We\'ve asked the coordinators. The spot is still yours until they approve.' : 'Cancelled.').then(function () { if (r.asked || r.error) window.scrollTo(0, 0); }); });
    }
    else if (act === 'askback') { lock(); call({ action: 'askBack', code: S.code, signupId: id }).then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : 'Great! The spot is still yours.'); }); }
    else if (act === 'canthelp' || act === 'canhelp') {
      var wp = b.getAttribute('data-pid'), out = act === 'canthelp', wn = out ? nameOf(wp) : '';
      if (out && !confirm('Tell the coordinators that ' + wn + ' can\'t help this year? If ' + wn + ' already has a spot, a coordinator has to approve it first. You can undo this here.')) return;
      lock();
      call({ action: out ? 'cantHelp' : 'canHelp', code: S.code, personId: wp }).then(function (r) {
        if (r.error) flash('err', r.error);
        else if (out) { delete S.picks[wp]; delete S.says[wp]; if (S.pickFor === wp) S.pickFor = ''; }
        return refresh(r.error ? '' : out ? 'Thanks for letting us know. We\'ve told the coordinators that ' + wn + ' can\'t help this year.' : 'Great! ' + r.name + ' can help this year.').then(function () { window.scrollTo(0, 0); });
      });
    }
    else if (act === 'extra') {
      lock(); var p = document.getElementById('xp').value;
      call({ action: 'extra', code: S.code, personId: p, date: S.date, start: document.getElementById('xs').value, end: document.getElementById('xe').value })
        .then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : nameOf(p) + ' is down for Extra Help. Thank you!'); });
    }
    else if (act === 'connsave') {
      var cp = b.getAttribute('data-pid'), cid = 'cn-' + cp, cv = (document.getElementById(cid) || {}).value || '', cdv = (document.getElementById(cid + '-d') || {}).value || ''; lock();
      call({ action: 'setConnection', code: S.code, personId: cp, connection: cv, detail: cdv.trim() })
        .then(function (r) { if (r.error) { flash('err', r.error); return render(); } return refresh('Thanks! You can ' + (S.fam.interest ? 'check spots' : 'sign up for shifts') + ' now.'); });
    }
    else if (act === 'sendme') { lock(); call({ action: 'sendMe', code: S.code, personId: b.getAttribute('data-pid') }).then(function (r) { flash(r.error ? 'err' : 'ok', r.error || r.msg); render(); }); }
    else if (act === 'stuemail') {
      var sid = b.getAttribute('data-pid'), sv = document.getElementById('se-' + sid).value.trim(); lock();
      call({ action: 'setStudentEmail', code: S.code, personId: sid, email: sv })
        .then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : nameOf(sid) + (sv ? ' can now sign in with ' + sv + '.' : ': sign-in email removed.')); });
    }
    else if (act === 'add') {
      lock();
      call({ action: 'addMember', code: S.code, first: document.getElementById('af').value, last: document.getElementById('al').value, type: document.getElementById('at').value, group: document.getElementById('ag').value, phone: document.getElementById('aph').value, email: document.getElementById('aem').value, shirt: (document.getElementById('ash') || {}).value || '' })
        .then(function (r) { if (r.error) flash('err', r.error); return refresh(r.error ? '' : 'Added. The coordinators will double-check it.'); });
    }
  });

  window.addEventListener('beforeunload', function (e) { if (S.fam && S.fam.interest && pickChanges().length) { e.preventDefault(); e.returnValue = ''; } });   // checks that aren't saved yet

  // phone swipe-back / browser Back = the Back / Never mind button that's showing
  if (window.sosBack) sosBack(['[data-act="regedit"]', '[data-act="regcancel"]', '[data-act="pick"][data-id=""]', '[data-act="hatpick"][data-id=""]']);

  // ---------- start: ?code= link from email, else the remembered code
  try { var v = JSON.parse(get('sosView') || '{}'); S.filter = v.filter || {}; S.onlyOpen = !!v.onlyOpen; } catch (e) {}
  var q = (location.search.match(/[?&]code=([A-Za-z0-9]+)/) || [])[1], qme = (location.search.match(/[?&]me=([A-Za-z0-9-]+)/) || [])[1];
  var mg = (location.search.match(/[?&]merge=([A-Za-z0-9]+)/) || [])[1];   // Dec 8: "combine your family" link from the email
  var home2 = /[?&]home=two\b/.test(location.search);   // Dec 14: "this is the student's other home" link
  var sp = (location.search.match(/[?&]spots=([A-Za-z0-9]+)/) || [])[1];   // Dec 26: ?code=…&spots=1 opens at the checklist; spots=P0012 with that person already picked
  if (sp) { S.toSpots = true; S.pickFor = sp.toUpperCase(); }
  if (q || mg || sp) { try { history.replaceState(history.state, '', location.pathname); } catch (e) {} }
  var start = (AS ? AS.code : q || get(KEY)).toUpperCase();
  // Dec 14: a person's own sign-in link (or QR) has ?me=: who this phone is. A plain family link keeps who it was, same family only
  S.me = (AS ? AS.me || '' : q ? (qme || (start === get(KEY) ? get(KEYME) : '')) : get(KEYME)).toUpperCase();
  if (mg && !AS) {
    // a combine link: confirm it first, then open the family it lands on
    call({ action: 'config' }).then(function (r) {
      if (!r.error) S.cfg = r;
      return call({ action: 'mergeConfirm', token: mg, home: home2 ? 'two' : '' }).then(function (m) { flash(m.error ? 'err' : 'ok', m.error || m.msg); if (m.code) return loadFamily(m.code); if (start) return loadFamily(start); render(); });
    });
  }
  // a remembered code: ask for the settings and the family page at the same time (the page carries its own settings)
  else if (start) { call({ action: 'config' }).then(function (r) { if (!r.error) S.cfg = r; if (!S.fam && !S.busy) render(); }); loadFamily(start); }
  else call({ action: 'config' }).then(function (r) { if (!r.error) S.cfg = r; render(); });
})();
