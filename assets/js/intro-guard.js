/* Opening-sequence guard, for the main page. Loaded in <head> without defer, so it runs
   before first paint and the page never flashes beneath the intro. The intro plays on
   every direct load and refresh, but not when arriving from another page of this site
   or going back to it, and never with reduced motion. If the component cannot run, the
   page is revealed at once. */
(function (d, w) {
  var html = d.documentElement, reduce = false, internal = false, done = false;
  html.classList.add('js');
  try { reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  try {
    var nav = w.performance.getEntriesByType('navigation')[0];
    internal = nav.type === 'back_forward' || (nav.type === 'navigate' && d.referrer.indexOf(w.location.origin + '/') === 0);
  } catch (e) {}
  if (reduce || internal || !('customElements' in w) || !('animate' in Element.prototype) || !('adoptedStyleSheets' in d)) return;
  html.classList.add('intro-pending');

  function settle(instant) {
    if (done) return;
    done = true;
    html.classList.add(instant ? 'intro-instant' : 'intro-reveal');
    html.classList.remove('intro-pending', 'intro-docking');
    setTimeout(function () { html.classList.remove('intro-instant', 'intro-reveal'); }, instant ? 60 : 2600);
  }
  function abort() {
    if (done) return;
    var el = d.querySelector('logo-intro');
    try { if (el && el.finish) el.finish(); } catch (e) {}
    if (done) return;
    if (el) el.remove();
    settle(true);
  }
  // The page appears as the logo takes off, not after it lands.
  d.addEventListener('intro-dock', function () { html.classList.add('intro-docking', 'intro-reveal'); });
  d.addEventListener('intro-docked', function () { settle(false); });
  d.addEventListener('intro-complete', function (e) { settle(!!(e.detail && e.detail.skipped)); });
  // Tabbing into the page skips straight to it, and so does any tap, click, scroll or key.
  d.addEventListener('focusin', function (e) { if (!done && e.target.localName !== 'logo-intro') abort(); });
  ['pointerdown', 'wheel', 'touchmove', 'keydown'].forEach(function (type) {
    d.addEventListener(type, abort, { passive: true, once: true });
  });
  // Deferred scripts have run by DOMContentLoaded: no component means no intro.
  d.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () { if (!done && !w.customElements.get('logo-intro')) abort(); }, 0);
  });
  setTimeout(abort, 12000);
})(document, window);
