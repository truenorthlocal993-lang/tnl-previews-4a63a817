/*!
 * Ridgeway Heating & Cooling: motion layer (motion-ridgeway.js)
 * Animation Specialist, Dec 11, 2026. Vanilla JS, no dependencies, $0.
 *
 * - One passive scroll listener schedules one requestAnimationFrame.
 * - Each frame: READ all layout first, then WRITE only CSS custom properties
 *   (transform/opacity are computed in CSS). No layout thrash.
 * - Every scroll value is a pure function of scroll position, so scrolling
 *   back up reverses exactly.
 * - prefers-reduced-motion: reduce -> nothing runs, page stays static.
 *
 * Hooks (see motion-spec.md):
 *   [data-motion="depth-hero"] with [data-depth-target] (and optional [data-depth-copy])
 *   [data-motion="cover"]      the solid section that slides over the hero
 *   [data-motion="tilt"]       service cards (pointer depth, fine pointers only)
 *   [data-motion="lift"]       optional container whose [data-lift-item] children lift in on scroll
 *   [data-header]              optional sticky header, measured for the pin offset
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');

  var hero = document.querySelector('[data-motion="depth-hero"]');
  var target = hero && (hero.querySelector('[data-depth-target]') || null);
  var copy = hero && (hero.querySelector('[data-depth-copy]') || null);
  var cover = document.querySelector('[data-motion="cover"]');
  var header = document.querySelector('[data-header]');
  var tiltCards = Array.prototype.slice.call(document.querySelectorAll('[data-motion="tilt"]'));
  var liftItems = Array.prototype.slice.call(document.querySelectorAll('[data-motion="lift"] [data-lift-item]'));

  var group = null;          // wrapper that lets the hero stay pinned while the cover passes
  var running = false;
  var ticking = false;
  var cleanups = [];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // Smooth ease-in-out, still a pure function of progress (exact reverse).
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  // Where the hero pins: just under a sticky/fixed header (its top offset + height).
  // Static bars above the header scroll away, so they are not counted.
  function headerOffset(h) {
    var cs = getComputedStyle(h);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') return 0;
    var top = parseFloat(cs.top) || 0;
    return Math.round(top + h.getBoundingClientRect().height);
  }
  function isSmall() { return window.innerWidth < 768 || !fineMQ.matches; }
  function layoutTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }

  /* ---------- Cover layout: wrap hero + cover so sticky has room ---------- */
  var moved = [];          // following sections moved into the group (put back on stop)
  function ensureGroup() {
    if (!hero || !cover || group) return;
    if (hero.nextElementSibling !== cover || !hero.parentNode) return; // needs to be the next sibling
    group = document.createElement('div');
    group.className = 'rw-cover-group';
    group.style.position = 'relative';
    hero.parentNode.insertBefore(group, hero);
    group.appendChild(hero);
    group.appendChild(cover);
    // A sticky element is pushed up when its container ends. If the cover is shorter than
    // the screen, the group ends before the cover has finished passing, and the hero slides
    // up early. Move following sections into the group until it is tall enough.
    var need = hero.offsetHeight + window.innerHeight;
    var next = group.nextElementSibling;
    while (next && group.offsetHeight < need) {
      var after = next.nextElementSibling;
      moved.push({ el: next, parent: next.parentNode, before: after });
      group.appendChild(next);
      next = after;
    }
  }
  function unwrapGroup() {
    if (!group) return;
    for (var i = moved.length - 1; i >= 0; i--) {
      var m = moved[i];
      m.parent.insertBefore(m.el, m.before && m.before.parentNode === m.parent ? m.before : null);
    }
    moved = [];
    var parent = group.parentNode;
    while (group.firstChild) parent.insertBefore(group.firstChild, group);
    parent.removeChild(group);
    group = null;
  }

  /* Layout pass: decide whether the cover effect can run (hero must fit on screen). */
  function layout() {
    if (!hero) return;
    var headerH = header ? headerOffset(header) : 0;
    root.style.setProperty('--rw-header-h', headerH + 'px');
    root.style.setProperty('--rw-hero-h', Math.round(hero.getBoundingClientRect().height) + 'px');
    if (!cover) return;
    ensureGroup();
    root.classList.remove('rw-cover-on');
    var fits = hero.getBoundingClientRect().height + headerH <= window.innerHeight + 1;
    if (fits && group) root.classList.add('rw-cover-on');
  }

  /* ---------- Frame: read, then write ---------- */
  function frame() {
    ticking = false;
    if (!running) return;

    var vh = window.innerHeight;
    var small = isSmall();

    // READS
    var heroRect = hero ? hero.getBoundingClientRect() : null;
    var coverRect = cover ? cover.getBoundingClientRect() : null;
    // Layout top WITHOUT transforms. getBoundingClientRect() includes the item's own lift,
    // which feeds back into the progress and makes down/up paths differ slightly.
    var sy = window.scrollY || window.pageYOffset || 0;
    var liftTops = liftItems.map(function (el) { return layoutTop(el) - sy; });
    var headerH = header ? header.getBoundingClientRect().height : 0;

    // COMPUTE
    var depthP = null, coverP = null;
    if (heroRect) {
      // Move 1: settles as the hero visual travels from low in the viewport to its resting place.
      var span = vh * (small ? 0.55 : 0.7);
      var raw = (vh - heroRect.top) / span;          // grows as the hero scrolls up into view
      depthP = ease(clamp(raw, 0, 1));
      // If the hero starts on screen (normal case), finish settling early so the top of the page looks composed.
      if (heroRect.top >= 0 && heroRect.top < vh) {
        var scrolled = window.scrollY || window.pageYOffset || 0;
        var settleDist = vh * (small ? 0.35 : 0.45);
        depthP = ease(clamp(scrolled / settleDist, 0, 1));
        // Start slightly posed, not fully tipped, so the first paint already looks designed.
        depthP = 0.35 + 0.65 * depthP;
      }
    }
    if (coverRect && root.classList.contains('rw-cover-on')) {
      // Move 2 progress: 0 when the cover's top is at the bottom of the screen, 1 when it reaches the pin line.
      var lip = parseFloat(getComputedStyle(root).getPropertyValue('--rw-cover-lip')) || 0;
      var endTop = headerH + lip;
      coverP = clamp((vh - coverRect.top) / Math.max(1, vh - endTop), 0, 1);
    }
    var lifts = liftTops.map(function (top) {
      var t = clamp((vh * 0.95 - top) / (vh * 0.45), 0, 1);
      return ease(t);
    });

    // WRITES (custom properties only)
    if (target && depthP !== null) target.style.setProperty('--p', depthP.toFixed(4));
    if (copy && coverP !== null) copy.style.setProperty('--c', coverP.toFixed(4));
    for (var i = 0; i < liftItems.length; i++) {
      var p = lifts[i];
      liftItems[i].style.setProperty('--lx', ((1 - p) * (small ? 2.5 : 4)).toFixed(3) + 'deg');
      liftItems[i].style.setProperty('--lift', ((1 - p) * (small ? 10 : 18)).toFixed(2) + 'px');
    }
  }

  function request() {
    if (!ticking && running) { ticking = true; window.requestAnimationFrame(frame); }
  }

  /* ---------- Move 3: pointer depth on cards ---------- */
  function bindTilt(card) {
    var rect = null, raf = 0;
    var tx = 0, ty = 0, cx = 0, cy = 0;   // target and current tilt (degrees)
    var hovering = false, last = 0;
    function write() {
      card.style.setProperty('--ry', cx.toFixed(3) + 'deg');
      card.style.setProperty('--rx', cy.toFixed(3) + 'deg');
      card.style.setProperty('--mx', ((cx / maxTilt()) * 50 + 50).toFixed(1) + '%');
      card.style.setProperty('--my', ((-cy / maxTilt()) * 50 + 50).toFixed(1) + '%');
    }
    function maxTilt() { return parseFloat(getComputedStyle(root).getPropertyValue('--rw-tilt-max')) || 5; }
    function tick(now) {
      raf = 0;
      var dt = Math.min(64, now - (last || now - 16.7)); last = now;
      var k = 1 - Math.pow(1 - (hovering ? 0.28 : 0.12), dt / 16.7);  // frame-rate independent ease
      cx += (tx - cx) * k; cy += (ty - cy) * k;
      if (Math.abs(tx - cx) < 0.01 && Math.abs(ty - cy) < 0.01) { cx = tx; cy = ty; write(); last = 0; return; }
      write();
      raf = window.requestAnimationFrame(tick);
    }
    function run() { if (!raf) { last = 0; raf = window.requestAnimationFrame(tick); } }
    function isMouse(e) { return !e.pointerType || e.pointerType === 'mouse' || e.pointerType === 'pen'; }
    function enter(e) { if (isMouse(e)) rect = card.getBoundingClientRect(); }
    function move(e) {
      if (!fineMQ.matches || !isMouse(e)) return;
      if (!rect) rect = card.getBoundingClientRect();
      var nx = clamp((e.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
      var ny = clamp((e.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
      var m = maxTilt();
      tx = nx * m; ty = -ny * m; hovering = true;
      run();
    }
    function leave() {
      rect = null; hovering = false; tx = 0; ty = 0;
      if (cx !== 0 || cy !== 0) run();
    }
    card.addEventListener('pointerenter', enter);
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', leave);
    card.addEventListener('pointercancel', leave);
    cleanups.push(function () {
      card.removeEventListener('pointerenter', enter);
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerleave', leave);
      card.removeEventListener('pointercancel', leave);
      if (raf) window.cancelAnimationFrame(raf);
      ['--rx', '--ry', '--mx', '--my'].forEach(function (v) { card.style.removeProperty(v); });
    });
  }

  function onResize() { layout(); request(); }

  function start() {
    if (running || reduceMQ.matches) return;
    running = true;
    root.classList.add('rw-motion');
    layout();
    tiltCards.forEach(bindTilt);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('load', onResize);
    frame();
  }

  function stop() {
    if (!running) return;
    running = false;
    window.removeEventListener('scroll', request);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('load', onResize);
    cleanups.splice(0).forEach(function (fn) { fn(); });
    root.classList.remove('rw-motion', 'rw-cover-on');
    unwrapGroup();
    [target, copy].forEach(function (el) { if (el) { el.style.removeProperty('--p'); el.style.removeProperty('--c'); } });
    liftItems.forEach(function (el) { el.style.removeProperty('--lx'); el.style.removeProperty('--lift'); });
  }

  // React if the user turns reduced motion on or off while the page is open.
  var onPref = function () { if (reduceMQ.matches) stop(); else start(); };
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onPref);
  else if (reduceMQ.addListener) reduceMQ.addListener(onPref);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  // Optional hook for capture/testing tools.
  window.RidgewayMotion = { refresh: onResize, stop: stop, start: start };
})();
