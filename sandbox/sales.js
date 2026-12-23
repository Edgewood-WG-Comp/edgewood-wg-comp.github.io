/* SOS Crew – the ticket sales numbers, drawn for the admin page and for the treasurers' page (tickets/sales/).
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * sosSales(r): r is the server's adminSales / ticketReport answer; returns HTML. Day buttons carry data-act="salesday". */
(function () {
  'use strict';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function label(m) { var h = Math.floor(m / 60), mi = m % 60; return (h % 12 || 12) + (mi ? ':' + ('0' + mi).slice(-2) : '') + (h >= 12 ? ' PM' : ' AM'); }
  function dayParts(iso) { var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); return { dow: d.toLocaleDateString('en-US', { weekday: 'short' }), md: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }; }
  function usd(c) { return '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  window.sosSales = function (r) {
    var a = r.all, day = dayParts(r.date), num = function (v) { return '<td class="num">' + v + '</td>'; };
    var line = function (k, sub, v) { return '<div class="status-line"><div><div class="who">' + k + '</div>' + (sub ? '<div class="whosub">' + sub + '</div>' : '') + '</div><b class="salesamt">' + v + '</b></div>'; };
    var table = function (head, rows, name) { return '<div class="gridwrap"><table class="list"><thead><tr><th>' + head + '</th><th class="num">Tickets</th><th class="num">Cash</th><th class="num">Card</th><th class="num">Total</th></tr></thead><tbody>' +
      rows.map(function (x) { return '<tr><td>' + name(x) + '</td>' + num(x.general + x.child) + num(usd(x.cash)) + num(usd(x.cc)) + num('<b>' + usd(x.total) + '</b>') + '</tr>'; }).join('') + '</tbody></table></div>'; };
    var html = (r.days.length > 1 ? '<div class="tabs">' + r.days.map(function (x) { var p = dayParts(x); return '<button class="tab' + (x === r.date ? ' on' : '') + '" data-act="salesday" data-date="' + esc(x) + '"><div class="d1">' + esc(p.dow) + '</div><div class="d2">' + esc(p.md) + '</div></button>'; }).join('') + '</div>' : '') +
      '<div class="card"><h2>Ticket sales · ' + esc(day.dow + ' ' + day.md) + '</h2>';
    if (!a.sales && !r.cancelled) return html + '<p class="muted">No sales recorded yet. They show up here within about 30 seconds of a sale.</p></div>';
    html += '<div class="salesbig">' + usd(a.total) + '</div><p class="muted" style="margin-top:0">' + (a.general + a.child) + ' tickets in ' + a.sales + (a.sales === 1 ? ' sale' : ' sales') + (r.cancelled ? ' · ' + r.cancelled + ' cancelled, not counted' : '') + '</p>' +
      line('Cash', 'Should be in the cash box, plus your starting change', usd(a.cash)) + line('Credit card', 'Includes ' + usd(a.fee) + ' in card fees', usd(a.cc)) + line('Ticket money without fees', '', usd(a.tickets)) +
      line('General admission', '', a.general) + line('Children 5 and under', '', a.child) + '</div>' +
      '<div class="card"><h2>By hour</h2>' + table('Hour', r.hours, function (x) { return esc(label(x.key * 60)); }) + '</div>' +
      '<div class="card"><h2>By seller</h2>' + table('Seller', r.sellers, function (x) { var k = x.key.split(' · phone '); return esc(k[0]) + (k[1] ? '<div class="whosub">Phone ' + esc(k[1]) + '</div>' : ''); }) + '</div>' +
      '<div class="card"><h2>Latest sales</h2>' + r.recent.map(function (s) {
        var t = new Date(s.at), what = [s.general ? s.general + ' general' : '', s.child ? s.child + (s.child === 1 ? ' child' : ' children') : ''].filter(String).join(', ');
        return '<div class="status-line"><div><div class="who">' + esc(what) + (s.cancelled ? ' <span class="pill need">Cancelled</span>' : '') + '</div><div class="whosub">' + esc(label(t.getHours() * 60 + t.getMinutes()) + ' · ' + (s.paid === 'CC' ? 'Card' : 'Cash') + (s.by ? ' · ' + s.by : '')) + '</div></div><b class="salesamt">' + (s.cancelled ? '<s>' + usd(s.total) + '</s>' : usd(s.total)) + '</b></div>';
      }).join('') + '<p class="muted" style="margin-bottom:0">Every sale is on the sheet\'s Ticket Sales tab.</p></div>';
    return html;
  };
})();
