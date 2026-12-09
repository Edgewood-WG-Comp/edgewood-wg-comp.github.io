/* SOS Crew – phone swipe-back / browser Back does what the page's own Back button does.
 * Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * sosBack([selectors]): each on-page back/cancel button that is showing (topmost first in the list) gets a
 * history entry, so swiping back taps that button instead of leaving the page. Tapping the button on the page
 * takes its history entry back off, so the next swipe goes where you'd expect. Nothing showing = normal Back. */
(function () {
  window.sosBack = function (sels) {
    var app = document.getElementById('app'); if (!app || !history.pushState) return;
    var showing = function () { return sels.map(function (s) { return app.querySelector(s); }).filter(Boolean); };
    var st = function () { return history.state && typeof history.state.sosD === 'number' ? history.state.sosD : null; };
    var hd = 0, skip = 0;
    if (st()) try { history.replaceState({ sosD: 0 }, ''); } catch (e) {}   // reloaded with a screen open: it's gone, so this is the base now
    function sync() {
      var d = showing().length;
      if (d > hd) { while (hd < d) { hd++; history.pushState({ sosD: hd }, ''); } }
      else if (d < hd) { skip++; history.go(d - hd); hd = d; }   // closed on the page: drop its entries
    }
    addEventListener('popstate', function () {
      var to = st() || 0;
      if (skip) { skip--; hd = to; return; }
      var d = showing().length; hd = to;
      if (to < d) {   // Back = tap the page's back button (once per step back)
        for (var i = 0, b; i < 5 && showing().length > to && (b = showing()[0]) && !b.disabled; i++) b.click();
        setTimeout(sync, 0);   // a button that couldn't close (busy) gets its entry back
      } else if (to > d) { skip++; history.go(d - to); hd = d; }   // Forward into a screen that's since closed: stay put
    });
    new MutationObserver(sync).observe(app, { childList: true, subtree: true });
    sync();
  };
})();
