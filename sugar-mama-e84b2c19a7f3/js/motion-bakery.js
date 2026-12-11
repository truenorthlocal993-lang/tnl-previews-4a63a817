/*!
 * Sugar Mama Cakes: motion layer (motion-bakery.js)
 * Animation Specialist, Dec 11, 2026. Vanilla JS, zero dependencies, works offline.
 * Load once:  <script defer src="js/motion-bakery.js"></script>
 *
 *  1. Hero depth   [data-motion="depth-hero"] > [data-depth-target]  (3D settle on scroll, eased)
 *                  [data-motion="cover"]  solid panel slides over the pinned hero
 *                  [data-hero-card]       floating card: never tilted
 *  2. Service icons  img[src*="icon-celebration-cake"] ... or [data-service-icon="..."]
 *  3. Cake stage   #sugar-mama-3d-stage  (canvas 3D tiered cake: scroll turn, drag, tier select)
 *
 * Scroll is never hijacked: one passive listener, one requestAnimationFrame.
 * Reads happen before writes. Only transform / opacity (via CSS custom properties) change.
 * prefers-reduced-motion: reduce -> static page, static cake at a 3/4 angle, instant tier switch.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  root.classList.add('smc-js');

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function damp(dt, rate) { return 1 - Math.pow(1 - rate, dt / 16.7); } // frame-rate independent lerp factor
  function isSmall() { return window.innerWidth < 768 || !fineMQ.matches; }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* =====================================================================
     1. HERO DEPTH + SOLID PANEL COVER
     ===================================================================== */
  var Hero = (function () {
    var hero = $('[data-motion="depth-hero"]');
    var target = hero && $('[data-depth-target]', hero);
    // Zero tilt on the floating card: if it sits inside the tilting wrapper, tilt only the
    // wrapper's other children (e.g. the photo) and leave the card flat.
    if (target && $('[data-hero-card]', target)) {
      var inner = Array.prototype.filter.call(target.children, function (el) { return !el.matches('[data-hero-card]') && !$('[data-hero-card]', el); })[0];
      if (inner) {
        target.removeAttribute('data-depth-target'); target.classList.add('smc-depth-host');
        inner.setAttribute('data-depth-target', ''); target = inner;
      }
    }
    var copy = hero && $('[data-depth-copy]', hero);
    var cover = $('[data-motion="cover"]');
    var header = $('[data-header]');
    var group = null, moved = [];
    var running = false, ticking = false;
    var pCur = -1, pGoal = 0, last = 0;

    function headerOffset(h) {
      var cs = getComputedStyle(h);
      if (cs.position !== 'sticky' && cs.position !== 'fixed') return 0;
      return Math.round((parseFloat(cs.top) || 0) + h.getBoundingClientRect().height);
    }
    function ensureGroup() {
      if (!hero || !cover || group) return;
      if (hero.nextElementSibling !== cover || !hero.parentNode) return;
      group = document.createElement('div');
      group.className = 'smc-cover-group';
      hero.parentNode.insertBefore(group, hero);
      group.appendChild(hero);
      group.appendChild(cover);
      // Give the sticky hero enough runway: pull following sections in until the group is tall enough.
      var need = hero.offsetHeight + window.innerHeight;
      var next = group.nextElementSibling;
      while (next && group.offsetHeight < need && !next.matches('footer, script')) {
        var after = next.nextElementSibling;
        moved.push({ el: next, parent: next.parentNode, before: after });
        group.appendChild(next);
        next = after;
      }
    }
    function unwrap() {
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
    function layout() {
      if (!hero) return;
      var headerH = header ? headerOffset(header) : 0;
      root.style.setProperty('--smc-header-h', headerH + 'px');
      if (!cover) return;
      ensureGroup();
      root.classList.remove('smc-cover-on');
      // Viewport-height gate: pin only when the whole hero fits under the header.
      var fits = hero.getBoundingClientRect().height + headerH <= window.innerHeight + 1;
      if (fits && group) root.classList.add('smc-cover-on');
    }
    function frame(now) {
      ticking = false;
      if (!running) return;
      var vh = window.innerHeight, small = isSmall();
      var sy = window.scrollY || window.pageYOffset || 0;
      var heroRect = hero.getBoundingClientRect();
      var coverRect = cover ? cover.getBoundingClientRect() : null;
      var headerH = header ? header.getBoundingClientRect().height : 0;

      // Goal: pure function of scroll position (exact reverse).
      var g;
      if (heroRect.top >= -1 && heroRect.top < vh && sy < vh) {
        g = 0.3 + 0.7 * ease(clamp(sy / (vh * (small ? 0.35 : 0.45)), 0, 1));
      } else {
        g = ease(clamp((vh - heroRect.top) / (vh * (small ? 0.55 : 0.7)), 0, 1));
      }
      pGoal = g;
      // Eased follow for a soft, weighted feel; snaps exactly onto the goal when close.
      var dt = last ? Math.min(64, now - last) : 16.7; last = now;
      if (pCur < 0) pCur = pGoal;
      pCur += (pGoal - pCur) * damp(dt, 0.14);
      if (Math.abs(pGoal - pCur) < 0.0008) pCur = pGoal;

      var c = null;
      if (coverRect && root.classList.contains('smc-cover-on')) {
        var lip = parseFloat(getComputedStyle(root).getPropertyValue('--smc-cover-lip')) || 0;
        c = clamp((vh - coverRect.top) / Math.max(1, vh - (headerH + lip)), 0, 1);
      }
      if (target) target.style.setProperty('--p', pCur.toFixed(4));
      if (copy && c !== null) copy.style.setProperty('--c', c.toFixed(4));
      if (pCur !== pGoal) request(); else last = 0;
    }
    function request() { if (!ticking && running) { ticking = true; requestAnimationFrame(frame); } }
    function onResize() { layout(); request(); }
    function start() {
      if (!hero || running) return;
      running = true;
      root.classList.add('smc-motion');
      layout();
      addEventListener('scroll', request, { passive: true });
      addEventListener('resize', onResize);
      addEventListener('load', onResize);
      pCur = -1; request();
    }
    function stop() {
      if (!running) return;
      running = false;
      removeEventListener('scroll', request);
      removeEventListener('resize', onResize);
      removeEventListener('load', onResize);
      root.classList.remove('smc-motion', 'smc-cover-on');
      unwrap();
      if (target) target.style.removeProperty('--p');
      if (copy) copy.style.removeProperty('--c');
    }
    return { start: start, stop: stop, refresh: onResize, state: function () { return { p: pCur, goal: pGoal }; } };
  })();

  /* =====================================================================
     2. SERVICE ICONS (tagging only; motion lives in CSS)
     ===================================================================== */
  var ICON_KINDS = {
    'celebration-cake': 'celebration', 'wedding-tiers': 'tiers', 'cupcakes': 'cupcakes', 'event-orders': 'event'
  };
  function tagIcons() {
    Object.keys(ICON_KINDS).forEach(function (name) {
      var kind = ICON_KINDS[name];
      $$('img[src*="icon-' + name + '"], [data-service-icon="' + name + '"], [data-service-icon="icon-' + name + '"], svg.icon-' + name).forEach(function (el) {
        el.setAttribute('data-smc-icon', kind);
        var host = el.closest('[data-service-tab], [role="tab"], button, a, label, li') || el.parentElement;
        if (host) host.classList.add('smc-icon-host');
        if (el.tagName.toLowerCase() === 'svg') {
          // Stagger index for multi-part inline icons (e.g. three tiers rise one after another).
          var parts = $$('[data-part]', el);
          if (parts.length) el.classList.add('smc-has-parts');
          parts.forEach(function (part, i) { part.style.setProperty('--i', i); });
        }
      });
    });
  }

  /* =====================================================================
     3. INTERACTIVE 3D CAKE STAGE (Canvas 2D, real 3D projection, no libraries)
     ===================================================================== */
  var Cake = (function () {
    var stage = document.getElementById('sugar-mama-3d-stage');
    if (!stage) return { start: function () {}, setReduced: function () {} };

    var CAPTIONS = {
      full:   ['Full Cake', 'Three scratch-baked tiers, hand-finished buttercream, fresh berries.'],
      top:    ['Top Tier', 'Lemon Curd & Buttercream'],
      middle: ['Middle Tier', 'Vanilla Bean & Berry'],
      base:   ['Base Tier', 'Rich Chocolate Ganache']
    };
    ['full', 'top', 'middle', 'base'].forEach(function (k) {
      var t = stage.getAttribute('data-caption-' + k);
      if (t) CAPTIONS[k] = [CAPTIONS[k][0], t];
    });

    // Tier geometry (world units). Bottom to top.
    var TIERS = [
      { key: 'base',   r: 1.00, h: 0.62, sponge: '#4a2a1c', fill: '#2c160f' },
      { key: 'middle', r: 0.74, h: 0.56, sponge: '#d8b27a', fill: '#a3203f' },
      { key: 'top',    r: 0.50, h: 0.50, sponge: '#e6c98a', fill: '#e8c547' }
    ];
    var STAND_TOP = 0.46;            // plate surface height
    var PITCH_MIN = 0.26, PITCH_MAX = 0.36;
    var REST_ANGLE = -0.55;          // 3/4 hero angle (radians)

    var view, canvas, ctx, caption, pills = [], live = false;
    var W = 0, H = 0, dpr = 1, S = 1, CX = 0, CY = 0;
    var sprites = {};
    var items = [];                  // decoration list built once
    var visible = false, rafId = 0, last = 0, snap = true;
    var reduced = reduceMQ.matches;
    var st = {
      ang: REST_ANGLE, angGoal: REST_ANGLE, scrollAng: 0, drag: 0, vel: 0,
      pitch: 0.3, pitchGoal: 0.3,
      sel: 'full', lift: [0, 0, 0], liftGoal: [0, 0, 0], dim: [0, 0, 0], dimGoal: [0, 0, 0],
      dragging: false, dirty: true,
      hlKey: null, hl: 0, hlGoal: 0          // anatomy highlight: 'sponge' | 'filling' (A and B tabs)
    };

    /* ---------- deterministic pseudo-random ---------- */
    function rnd(seed) { var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

    /* ---------- decorations (built once, in world space) ---------- */
    function buildItems() {
      items = [];
      var y = STAND_TOP;
      TIERS.forEach(function (t, ti) {
        t.y = y; y += t.h;
        // Pearl trim at the base of each tier.
        var n = Math.round(2 * Math.PI * t.r / 0.062);
        for (var i = 0; i < n; i++) items.push({ type: 'pearl', tier: ti, th: i / n * Math.PI * 2, r: t.r + 0.012, y: 0.026, side: true });
        // Berries + florets on each top ledge / top.
        var ledgeIn = ti < 2 ? TIERS[ti + 1].r : 0;
        var count = ti === 2 ? 9 : ti === 1 ? 6 : 7;
        for (var b = 0; b < count; b++) {
          var th, rr;
          if (ti === 2) { th = rnd(b + 3) * Math.PI * 2; rr = 0.1 + rnd(b + 9) * 0.3; if (b < 2) { th = b * 2.4; rr = 0.05; } }
          else { th = (b / count) * Math.PI * 2 + rnd(b + ti * 7) * 0.5; rr = ledgeIn + (t.r - ledgeIn) * (0.42 + rnd(b * 3 + ti) * 0.25); }
          items.push({ type: 'berry', tier: ti, th: th, r: rr, y: t.h + 0.045, v: b % 3, top: true });
        }
        // Small white florets (baby's breath) in asymmetric sprays.
        var sprays = ti === 2 ? [[0.6, 0.18, 7], [3.6, 0.28, 5]] : ti === 1 ? [[1.2, 0, 6], [4.4, 0, 4]] : [[2.3, 0, 6], [5.4, 0, 5]];
        sprays.forEach(function (sp, si) {
          for (var f = 0; f < sp[2]; f++) {
            var a = sp[0] + (rnd(f + si * 11 + ti * 31) - 0.5) * 0.55;
            var rad = ti === 2 ? sp[1] + rnd(f + 5) * 0.12 : ledgeIn + (t.r - ledgeIn) * (0.25 + rnd(f * 2 + si) * 0.6);
            items.push({ type: 'floret', tier: ti, th: a, r: rad, y: t.h + 0.05 + rnd(f + 21) * 0.08, top: true });
          }
        });
        // A few berries pressed into the side (asymmetric, shows the turn clearly).
        var sideB = ti === 0 ? [[0.4, 0.3], [0.62, 0.18], [3.2, 0.36]] : ti === 1 ? [[2.1, 0.3], [5.2, 0.24]] : [];
        sideB.forEach(function (sb, k) { items.push({ type: 'berry', tier: ti, th: sb[0], r: t.r + 0.035, y: sb[1], v: k % 3, side: true }); });
        // Florets tucked into the side next to those berries.
        sideB.forEach(function (sb, k) {
          for (var q = 0; q < 4; q++) items.push({ type: 'floret', tier: ti, th: sb[0] + 0.14 + (rnd(q + k * 9 + ti) - 0.3) * 0.25, r: t.r + 0.02, y: sb[1] + (rnd(q + 40 + k) - 0.5) * 0.18, side: true });
        });
      });
      // Floret crown on the very top.
      for (var c = 0; c < 10; c++) {
        items.push({ type: 'floret', tier: 2, th: rnd(c + 70) * Math.PI * 2, r: rnd(c + 80) * 0.16, y: TIERS[2].h + 0.11 + rnd(c + 90) * 0.12, top: true });
      }
    }

    /* ---------- sprites (pre-rendered once per size; drawImage is cheap) ---------- */
    function makeSprite(size, draw) {
      var c = document.createElement('canvas');
      c.width = c.height = Math.max(4, Math.ceil(size));
      draw(c.getContext('2d'), c.width);
      return c;
    }
    function buildSprites() {
      var pearl = 0.034 * S * dpr;
      sprites.pearl = makeSprite(pearl * 2, function (g, n) {
        var r = n / 2, gr = g.createRadialGradient(r * 0.7, r * 0.65, r * 0.1, r, r, r);
        gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.55, '#ecdcc0'); gr.addColorStop(1, '#b49a74');
        g.fillStyle = gr; g.beginPath(); g.arc(r, r, r * 0.96, 0, 7); g.fill();
      });
      var berry = 0.09 * S * dpr;
      sprites.berry = [0, 1, 2].map(function (v) {
        return makeSprite(berry * 2, function (g, n) {
          var r = n / 2, gr = g.createRadialGradient(r * 0.75, r * 0.7, r * 0.1, r, r, r);
          var base = ['#c21f45', '#b0173a', '#cf2a4e'][v];
          gr.addColorStop(0, '#ef6b85'); gr.addColorStop(0.45, base); gr.addColorStop(1, '#5e0a1d');
          g.fillStyle = gr; g.beginPath(); g.ellipse(r, r * 1.02, r * 0.86, r * 0.95, 0, 0, 7); g.fill();
          // drupelets
          for (var i = 0; i < 14; i++) {
            var a = rnd(i + v * 20) * 6.28, d = Math.sqrt(rnd(i * 3 + v)) * r * 0.7;
            var x = r + Math.cos(a) * d, y = r + Math.sin(a) * d;
            var dg = g.createRadialGradient(x - r * 0.05, y - r * 0.06, 0, x, y, r * 0.2);
            dg.addColorStop(0, 'rgba(255,190,200,0.55)'); dg.addColorStop(1, 'rgba(120,10,30,0)');
            g.fillStyle = dg; g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill();
          }
        });
      });
      var flo = 0.05 * S * dpr;
      sprites.floret = makeSprite(flo * 2, function (g, n) {
        var r = n / 2;
        g.fillStyle = 'rgba(255,253,246,0.97)';
        for (var i = 0; i < 5; i++) { var a = i / 5 * 6.28; g.beginPath(); g.arc(r + Math.cos(a) * r * 0.42, r + Math.sin(a) * r * 0.42, r * 0.36, 0, 7); g.fill(); }
        g.fillStyle = '#e9d9a6'; g.beginPath(); g.arc(r, r, r * 0.2, 0, 7); g.fill();
      });
    }

    /* ---------- projection ---------- */
    var cosP = 1, sinP = 0, cosA = 1, sinA = 0;
    function proj(r, th, y) {
      var x = r * Math.sin(th + st.ang), z = r * Math.cos(th + st.ang);
      return { x: CX + x * S, y: CY - y * S * cosP + z * S * sinP, z: z };
    }
    function hlLift(ti) {
      // sponge: one soft bounce that rolls up the tiers; filling: tiers part so the ruby bands show between them
      var h = st.hl;
      if (st.hlKey === 'sponge') return 0.06 * Math.sin(Math.PI * clamp(h * 1.3 - ti * 0.12, 0, 1));
      if (st.hlKey === 'filling') return 0.13 * ti * ease(h);
      return 0;
    }
    function tierY(ti) { return TIERS[ti].y + st.lift[ti] + hlLift(ti); }

    /* ---------- draw helpers ---------- */
    function shadeGrad(x0, x1, stops) {
      var g = ctx.createLinearGradient(x0, 0, x1, 0);
      for (var i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
      return g;
    }
    function cylinder(r, y0, h, side, top, rim) {
      var rx = r * S, ry = r * S * sinP;
      var yb = CY - y0 * S * cosP, yt = CY - (y0 + h) * S * cosP;
      ctx.beginPath();
      ctx.ellipse(CX, yb, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(CX - rx, yt);
      ctx.ellipse(CX, yt, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = side; ctx.fill();
      if (top) { ctx.beginPath(); ctx.ellipse(CX, yt, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = top; ctx.fill(); }
      if (rim) { ctx.beginPath(); ctx.ellipse(CX, yt, rx, ry, 0, 0, Math.PI * 2); ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, S * 0.008); ctx.stroke(); }
      return { rx: rx, ry: ry, yb: yb, yt: yt };
    }
    function silhouette(r, y0, h) {
      var rx = r * S, ry = r * S * sinP;
      var yb = CY - y0 * S * cosP, yt = CY - (y0 + h) * S * cosP;
      ctx.beginPath();
      ctx.ellipse(CX, yb, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(CX - rx, yt);
      ctx.ellipse(CX, yt, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.moveTo(CX + rx, yt);
      ctx.ellipse(CX, yt, rx, ry, 0, 0, Math.PI * 2);
    }

    function drawStand() {
      // soft contact shadow
      var sh = ctx.createRadialGradient(CX, CY + 0.02 * S, 0, CX, CY + 0.02 * S, 1.05 * S);
      sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.translate(CX, CY); ctx.scale(1, sinP * 1.3); ctx.translate(-CX, -CY);
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(CX, CY, 1.05 * S, 0, 7); ctx.fill(); ctx.restore();
      var gold = function (x0, x1) { return shadeGrad(x0, x1, [0, '#4a3820', 0.18, '#a8874f', 0.38, '#f1dcaa', 0.52, '#d4b679', 0.78, '#8a6a3a', 0.94, '#5a4426', 1, '#c9a96a']); };
      // foot, stem, plate
      cylinder(0.56, 0, 0.05, gold(CX - 0.56 * S, CX + 0.56 * S), shadeGrad(CX - 0.56 * S, CX + 0.56 * S, [0, '#8f7344', 0.4, '#e9d29e', 1, '#7d6136']));
      cylinder(0.13, 0.05, 0.33, gold(CX - 0.13 * S, CX + 0.13 * S), null);
      var plate = cylinder(1.22, STAND_TOP - 0.06, 0.06, gold(CX - 1.22 * S, CX + 1.22 * S), null);
      var tg = ctx.createRadialGradient(CX - 0.3 * S, plate.yt - plate.ry * 0.4, 0, CX, plate.yt, 1.3 * S);
      tg.addColorStop(0, '#f6e6bd'); tg.addColorStop(0.5, '#d9bd84'); tg.addColorStop(1, '#9c7d48');
      ctx.beginPath(); ctx.ellipse(CX, plate.yt, plate.rx, plate.ry, 0, 0, 7); ctx.fillStyle = tg; ctx.fill();
      // brushed rings
      ctx.strokeStyle = 'rgba(255,240,205,0.16)'; ctx.lineWidth = 1;
      for (var k = 1; k < 6; k++) { ctx.beginPath(); ctx.ellipse(CX, plate.yt, plate.rx * k / 6, plate.ry * k / 6, 0, 0, 7); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,236,190,0.7)'; ctx.lineWidth = Math.max(1, S * 0.006);
      ctx.beginPath(); ctx.ellipse(CX, plate.yt, plate.rx, plate.ry, 0, 0, 7); ctx.stroke();
    }

    function drawFillingGap(ti, y0, r) {
      // glowing ruby filling band sitting in the gap between this tier and the one below
      var h = ease(st.hl); if (st.hlKey !== 'filling' || h < 0.02 || ti < 1) return;
      var br = r * 0.985, bh = 0.07, by = y0 - bh;
      ctx.save(); ctx.globalAlpha = h;
      ctx.shadowColor = 'rgba(240,138,146,0.95)'; ctx.shadowBlur = S * 0.09;
      cylinder(br, by, bh, shadeGrad(CX - br * S, CX + br * S, [0, '#6e1228', 0.3, '#d9456b', 0.5, '#f08a92', 0.7, '#b83254', 1, '#5a0f22']), '#c93d63', 'rgba(255,190,200,0.9)');
      ctx.restore();
    }
    function drawLayerCue(ti, y0, r, h) {
      var k = ease(st.hl); if (k < 0.02 || !st.hlKey) return;
      var rx = r * S, ry = r * S * sinP;
      ctx.save(); ctx.globalAlpha = k;
      if (st.hlKey === 'sponge') {
        silhouetteSide(r, y0, h); ctx.fillStyle = 'rgba(230,191,114,0.27)'; ctx.fill();
        [0.33, 0.66].forEach(function (lv) {
          ctx.beginPath(); ctx.ellipse(CX, CY - (y0 + h * lv) * S * cosP, rx, ry, 0, 0, Math.PI);
          ctx.strokeStyle = 'rgba(232,194,118,0.85)'; ctx.lineWidth = Math.max(2, S * 0.014); ctx.stroke();
        });
        ctx.shadowColor = 'rgba(230,191,114,0.95)'; ctx.shadowBlur = S * 0.06;
        ctx.strokeStyle = '#E6BF72'; ctx.lineWidth = Math.max(2.5, S * 0.021); ctx.lineJoin = 'round';
        silhouetteSide(r, y0, h); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(CX, CY - (y0 + h) * S * cosP, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (st.hlKey === 'filling') {
        [0.33, 0.66].forEach(function (lv) {
          var cy = CY - (y0 + h * lv) * S * cosP;
          ctx.shadowColor = 'rgba(240,138,146,0.95)'; ctx.shadowBlur = S * 0.07;
          ctx.beginPath(); ctx.ellipse(CX, cy, rx * 1.005, ry, 0, 0, Math.PI);
          ctx.strokeStyle = '#B83254'; ctx.lineWidth = Math.max(3, S * 0.034); ctx.stroke();
          ctx.shadowBlur = 0; ctx.beginPath(); ctx.ellipse(CX, cy, rx * 1.005, ry, 0, 0, Math.PI);
          ctx.strokeStyle = '#F08A92'; ctx.lineWidth = Math.max(1.5, S * 0.011); ctx.stroke();
        });
      }
      ctx.restore();
    }
    function drawTier(ti) {
      var t = TIERS[ti], y0 = tierY(ti), r = t.r, x0 = CX - r * S, x1 = CX + r * S;
      drawFillingGap(ti, y0, r);
      // contact shadow on whatever sits below
      ctx.save(); ctx.translate(CX, CY - y0 * S * cosP); ctx.scale(1, sinP);
      var cs = ctx.createRadialGradient(0, 0, r * S * 0.85, 0, 0, r * S * 1.12);
      cs.addColorStop(0, 'rgba(40,20,10,0.35)'); cs.addColorStop(1, 'rgba(40,20,10,0)');
      ctx.fillStyle = cs; ctx.beginPath(); ctx.arc(0, 0, r * S * 1.12, 0, 7); ctx.fill(); ctx.restore();
      var side = shadeGrad(x0, x1, [0, '#bfa47c', 0.08, '#e3cfac', 0.3, '#fbf2e0', 0.48, '#f3e5ca', 0.72, '#d9c19a', 0.9, '#b39770', 0.965, '#9d8262', 1, '#f0dcb6']);
      var top = ctx.createRadialGradient(CX - r * S * 0.35, CY - (y0 + t.h) * S * cosP - r * S * sinP * 0.5, 0, CX, CY - (y0 + t.h) * S * cosP, r * S * 1.1);
      top.addColorStop(0, '#fffaee'); top.addColorStop(0.7, '#f1e3c6'); top.addColorStop(1, '#ddc7a0');
      var g = cylinder(r, y0, t.h, side, top, 'rgba(255,250,236,0.9)');
      // soft vertical shading (darker toward the base)
      silhouetteSide(r, y0, t.h);
      var vg = ctx.createLinearGradient(0, g.yt, 0, g.yb + g.ry);
      vg.addColorStop(0, 'rgba(255,255,255,0.10)'); vg.addColorStop(0.6, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,35,15,0.22)');
      ctx.fillStyle = vg; ctx.fill();
      // semi-naked sponge peeks + filling line: angle-fixed, so they visibly turn with the cake
      ctx.save(); silhouetteSide(r, y0, t.h); ctx.clip();
      [0.36, 0.7].forEach(function (lv, li) {
        var N = 72, seed = li * 1.7 + ti * 3.1;
        ctx.lineCap = 'round';
        for (var i = 0; i < N; i++) {
          var th0 = i / N * 6.283, th1 = (i + 1) / N * 6.283;
          var a = proj(r, th0, y0 + t.h * lv), b = proj(r, th1, y0 + t.h * lv);
          if (a.z < 0 && b.z < 0) continue;
          var face = Math.max(0, (a.z + b.z) / (2 * r));
          // smooth, low-frequency variation: crumb shows through where the buttercream is thin
          var wob = 0.5 + 0.3 * Math.sin(th0 * 3 + seed) + 0.2 * Math.sin(th0 * 7 + seed * 2.3);
          var thick = (0.018 + wob * 0.03) * S;
          ctx.strokeStyle = t.sponge; ctx.globalAlpha = (0.18 + wob * 0.4) * (0.3 + 0.7 * face);
          ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          ctx.strokeStyle = t.fill; ctx.globalAlpha = (0.25 + wob * 0.45) * (0.3 + 0.7 * face);
          ctx.lineWidth = thick * 0.32; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        ctx.lineCap = 'butt';
      });
      // palette-knife streaks catching the light
      for (var s = 0; s < 14; s++) {
        var th = rnd(s + ti * 50) * 6.283, p0 = proj(r, th, y0 + t.h * (0.1 + rnd(s + 7) * 0.3)), p1 = proj(r, th + 0.12, y0 + t.h * (0.55 + rnd(s + 9) * 0.4));
        if (p0.z < r * 0.1) continue;
        ctx.globalAlpha = 0.1 * (p0.z / r); ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = S * 0.03; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo((p0.x + p1.x) / 2 + S * 0.02, (p0.y + p1.y) / 2, p1.x, p1.y); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.restore();
      // warm rim light on the right edge
      var rim = ctx.createLinearGradient(x1 - S * 0.05, 0, x1, 0);
      rim.addColorStop(0, 'rgba(255,214,160,0)'); rim.addColorStop(1, 'rgba(255,214,160,0.45)');
      silhouetteSide(r, y0, t.h); ctx.fillStyle = rim; ctx.fill();
      drawLayerCue(ti, y0, r, t.h);
      // selected-tier glow ring
      var sel = st.sel === t.key ? 1 - st.dim[ti] : 0;
      if (st.sel !== 'full' && sel > 0.01) {
        ctx.globalAlpha = 0.8 * sel; ctx.strokeStyle = '#e8b9a0'; ctx.lineWidth = Math.max(1.5, S * 0.012);
        ctx.beginPath(); ctx.ellipse(CX, g.yb, g.rx * 1.06, g.ry * 1.06, 0, 0.05, Math.PI - 0.05); ctx.stroke(); ctx.globalAlpha = 1;
      }
      dimOverlay(ti, function () { silhouette(r, y0, t.h); });
    }
    function silhouetteSide(r, y0, h) {
      var rx = r * S, ry = r * S * sinP, yb = CY - y0 * S * cosP, yt = CY - (y0 + h) * S * cosP;
      ctx.beginPath(); ctx.ellipse(CX, yb, rx, ry, 0, 0, Math.PI); ctx.lineTo(CX - rx, yt);
      ctx.ellipse(CX, yt, rx, ry, 0, Math.PI, 0, true); ctx.closePath();
    }
    function dimOverlay(ti, path) {
      var d = st.dim[ti];
      if (d < 0.01) return;
      path(); ctx.fillStyle = 'rgba(60,34,16,' + (0.30 * d).toFixed(3) + ')'; ctx.fill();
    }
    function drawItem(it) {
      var p = it._p, spr, sz;
      if (it.type === 'pearl') { spr = sprites.pearl; sz = 0.034 * S; }
      else if (it.type === 'berry') { spr = sprites.berry[it.v]; sz = 0.09 * S; }
      else { spr = sprites.floret; sz = 0.05 * S * (0.75 + rnd(it.th * 10) * 0.5); }
      var sy = it.type === 'pearl' ? sz : sz;
      ctx.drawImage(spr, p.x - sz, p.y - sy * (it.type === 'pearl' ? 1.6 : 1.2), sz * 2, sz * 2);
      var d = st.dim[it.tier];
      if (d > 0.01) {
        ctx.fillStyle = 'rgba(60,34,16,' + (0.30 * d).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y - sy * (it.type === 'pearl' ? 0.6 : 0.2), sz * 0.9, 0, 7); ctx.fill();
      }
    }

    function render() {
      st.dirty = false;
      cosP = Math.cos(st.pitch); sinP = Math.sin(st.pitch);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawStand();
      // Painter's order: each tier body at depth -r, items at their rotated z.
      var list = [];
      TIERS.forEach(function (t, ti) { list.push({ body: ti, d: -t.r - 0.001, o: ti }); });
      for (var i = 0; i < items.length; i++) {
        var it = items[i], y = tierY(it.tier) + it.y;
        var p = proj(it.r, it.th, y);
        if (it.side && p.z < -0.02) continue;      // hidden behind its own tier
        it._p = p;
        list.push({ item: it, d: p.z, o: it.tier + (it.top ? 0.5 : 0.25) });
      }
      list.sort(function (a, b) {
        // a top item always draws after its own tier body; lower tiers draw before upper ones
        var ta = a.body !== undefined ? a.body : a.item.tier, tb = b.body !== undefined ? b.body : b.item.tier;
        if (a.body !== undefined && b.item && b.item.tier === ta) return -1;
        if (b.body !== undefined && a.item && a.item.tier === tb) return 1;
        return a.d - b.d || a.o - b.o;
      });
      for (var j = 0; j < list.length; j++) {
        if (list[j].body !== undefined) drawTier(list[j].body); else drawItem(list[j].item);
      }
    }

    /* ---------- sizing ---------- */
    function resize() {
      var rect = view.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, W < 500 ? 1.75 : 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      S = Math.min(W / 2.9, H / 3.3);
      CX = W / 2; CY = H - S * 0.4 - 6;         // stand foot near the bottom; room above for lifted tiers
      buildSprites();
      st.dirty = true; kick();
    }

    /* ---------- scroll + drag + tier select ---------- */
    function scrollAngle() {
      if (reduced) return 0;
      var r = stage.getBoundingClientRect(), vh = window.innerHeight;
      var t = clamp((vh - r.top) / (vh + r.height), 0, 1);   // 0 entering, 1 leaving
      st.pitchGoal = PITCH_MIN + (PITCH_MAX - PITCH_MIN) * ease(t);
      return (t - 0.5) * Math.PI * 1.1;
    }
    function setLayer(key, instant) {
      if (!CAPTIONS[key]) key = 'full';
      st.sel = key;
      var idx = { base: 0, middle: 1, top: 2 }[key];
      var gap = 0.16;
      for (var i = 0; i < 3; i++) {
        st.liftGoal[i] = idx === undefined ? 0 : i > idx ? gap * 2 : i === idx ? gap : 0;
        st.dimGoal[i] = idx === undefined || i === idx ? 0 : 1;
        if (instant || reduced) { st.lift[i] = st.liftGoal[i]; st.dim[i] = st.dimGoal[i]; }
      }
      pills.forEach(function (b) {
        var on = b.getAttribute('data-cake-layer') === key;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (caption) {
        caption.innerHTML = '';
        var s = document.createElement('strong'); s.textContent = CAPTIONS[key][0];
        var sp = document.createElement('span'); sp.textContent = CAPTIONS[key][1];
        caption.appendChild(s); caption.appendChild(sp);
      }
      stage.setAttribute('data-active-layer', key);
      if (key !== 'full') st.hlGoal = 0;
      st.dirty = true; kick();
    }

    function focusLayer(key, instant) {
      // Anatomy tabs A and B light up the 3D cake; C and D leave it as it was.
      var on = key === 'sponge' || key === 'filling';
      if (on) {
        if (st.hlKey !== key) { st.hlKey = key; st.hl = instant || reduced ? 1 : 0; }
        st.hlGoal = 1;
        if (st.sel !== 'full') setLayer('full');
      } else { st.hlGoal = 0; if (reduced || instant) st.hl = 0; }
      st.dirty = true; kick();
    }
    function bindDrag() {
      var lastX = 0, lastT = 0, id = null;
      canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        id = e.pointerId; st.dragging = true; st.vel = 0;
        lastX = e.clientX; lastT = performance.now();
        try { canvas.setPointerCapture(id); } catch (err) {}
        stage.classList.add('is-grabbing');
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!st.dragging || e.pointerId !== id) return;
        var now = performance.now(), dx = e.clientX - lastX, dt = Math.max(1, now - lastT);
        var k = 2.4 / Math.max(W, 260);                // about one full turn per 2.6 widths
        st.drag += dx * k; st.vel = clamp((dx * k) / dt * 16.7, -0.06, 0.06);
        lastX = e.clientX; lastT = now; kick();
      });
      function end(e) {
        if (!st.dragging || (e && e.pointerId !== id)) return;
        st.dragging = false; id = null; stage.classList.remove('is-grabbing');
        if (reduced || performance.now() - lastT > 80) st.vel = 0;
        kick();
      }
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('lostpointercapture', end);
      // Keyboard: arrow keys turn the cake when the canvas has focus.
      canvas.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault(); st.drag += (e.key === 'ArrowLeft' ? -1 : 1) * 0.35; if (reduced) st.ang = st.angGoal = REST_ANGLE + st.drag; kick();
        }
      });
    }

    function tick(now) {
      rafId = 0;
      if (!visible) { last = 0; return; }
      var dt = last ? Math.min(64, now - last) : 16.7; last = now;
      // inertia after a flick
      if (!st.dragging && Math.abs(st.vel) > 0.0006) { st.drag += st.vel * dt / 16.7; st.vel *= Math.pow(0.9, dt / 16.7); }
      else if (!st.dragging) st.vel = 0;
      st.scrollAng = scrollAngle();
      st.angGoal = REST_ANGLE + st.scrollAng + st.drag;
      var moving = false;
      function follow(cur, goal, rate, eps) {
        if (reduced) return goal;
        var n = cur + (goal - cur) * damp(dt, rate);
        if (Math.abs(goal - n) < eps) return goal;
        moving = true; return n;
      }
      var a0 = st.ang, p0 = st.pitch;
      // Coming back on screen: land on the scroll pose directly (no swing from a stale angle).
      if (snap) { snap = false; if (!st.dragging) { st.ang = st.angGoal; st.pitch = reduced ? 0.3 : st.pitchGoal; st.dirty = true; } }
      st.ang = follow(st.ang, st.angGoal, st.dragging ? 0.45 : 0.12, 0.0005);
      st.pitch = follow(st.pitch, reduced ? 0.3 : st.pitchGoal, 0.12, 0.0002);
      for (var i = 0; i < 3; i++) {
        var l0 = st.lift[i], d0 = st.dim[i];
        st.lift[i] = follow(st.lift[i], st.liftGoal[i], 0.14, 0.0004);
        st.dim[i] = follow(st.dim[i], st.dimGoal[i], 0.14, 0.003);
        if (l0 !== st.lift[i] || d0 !== st.dim[i]) st.dirty = true;
      }
      var h0 = st.hl;
      st.hl = follow(st.hl, st.hlGoal, 0.1, 0.002);
      if (h0 !== st.hl) st.dirty = true;
      if (a0 !== st.ang || p0 !== st.pitch) st.dirty = true;
      if (st.dirty) render();
      if (moving || st.vel !== 0 || st.dragging) rafId = requestAnimationFrame(tick); else last = 0;
    }
    function kick() { if (live && visible && !rafId) rafId = requestAnimationFrame(tick); }

    function buildUI() {
      view = document.createElement('div'); view.className = 'smc-cake-view';
      canvas = document.createElement('canvas'); canvas.className = 'smc-cake-canvas';
      canvas.setAttribute('role', 'img'); canvas.setAttribute('tabindex', '0');
      canvas.setAttribute('aria-label', 'Three-tier buttercream celebration cake with fresh raspberries on a gold cake stand. Drag or use the arrow keys to turn it.');
      view.appendChild(canvas);
      var existing = $$('[data-cake-layer]', stage).concat($$('[data-cake-layer][data-cake-stage="sugar-mama-3d-stage"]'));
      var ui = null;
      if (existing.length) pills = existing.filter(function (b, i, a) { return a.indexOf(b) === i; });
      else {
        ui = document.createElement('div'); ui.className = 'smc-cake-ui';
        var group = document.createElement('div'); group.className = 'smc-cake-pills';
        group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'Explore the tiers');
        [['full', 'Full Cake'], ['top', 'Top Tier'], ['middle', 'Middle Tier'], ['base', 'Base Tier']].forEach(function (d) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'smc-cake-pill';
          b.setAttribute('data-cake-layer', d[0]); b.textContent = d[1]; group.appendChild(b); pills.push(b);
        });
        ui.appendChild(group);
      }
      caption = $('[data-cake-caption]', stage);
      if (!caption) {
        caption = document.createElement('p'); caption.className = 'smc-cake-caption';
        (ui || stage).appendChild(caption);
      }
      caption.setAttribute('aria-live', 'polite');
      var mount = $('[data-cake-mount]', stage);
      if (mount) mount.appendChild(view); else stage.insertBefore(view, stage.firstChild);
      if (ui) stage.appendChild(ui);
      pills.forEach(function (b) { b.addEventListener('click', function () { setLayer(b.getAttribute('data-cake-layer')); }); });
    }

    function start() {
      if (live) return;
      var test = document.createElement('canvas');
      if (!test.getContext || !test.getContext('2d')) return;   // CSS fallback stays visible
      buildUI();
      ctx = canvas.getContext('2d');
      buildItems();
      live = true;
      stage.classList.add('smc-cake-live');
      bindDrag();
      setLayer('full', true);
      var first = stage.getAttribute('data-active');
      if (first) focusLayer(first, true);
      document.addEventListener('sugarmama:layer', function (e) { if (e.detail) focusLayer(e.detail.layer); });
      if ('ResizeObserver' in window) new ResizeObserver(resize).observe(view); else addEventListener('resize', resize);
      resize();
      var onScroll = function () { if (!reduced) kick(); };
      addEventListener('scroll', onScroll, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
          visible = en[0].isIntersecting;
          if (visible) { st.dirty = true; snap = true; kick(); } else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; last = 0; }
        }, { rootMargin: '80px 0px' }).observe(stage);
      } else { visible = true; kick(); }
    }
    function setReduced(v) {
      reduced = v;
      if (v) { st.vel = 0; st.drag = 0; }
      st.dirty = true; kick();
    }
    return {
      start: start, setReduced: setReduced, setLayer: setLayer,
      state: function () { return { ang: st.ang, goal: st.angGoal, pitch: st.pitch, sel: st.sel, lift: st.lift.slice(), dim: st.dim.slice(), visible: visible, running: !!rafId }; }
    };
  })();

  /* =====================================================================
     BOOT
     ===================================================================== */
  function boot() {
    // This file replaces motion-ridgeway.js on this site. If both are loaded, the older one stands down.
    if (window.RidgewayMotion && window.RidgewayMotion.stop) window.RidgewayMotion.stop();
    tagIcons();
    Cake.start();
    if (!reduceMQ.matches) Hero.start();
  }
  var onPref = function () {
    Cake.setReduced(reduceMQ.matches);
    if (reduceMQ.matches) Hero.stop(); else Hero.start();
  };
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onPref);
  else if (reduceMQ.addListener) reduceMQ.addListener(onPref);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.SugarMamaMotion = { hero: Hero, cake: Cake, refresh: function () { Hero.refresh(); } };
})();
