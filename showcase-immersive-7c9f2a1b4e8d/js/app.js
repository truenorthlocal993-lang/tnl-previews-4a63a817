/* Ridgeway sample showcase · motion + interactions. Static-first: everything works without this file. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var userOff = false;
  try { userOff = localStorage.getItem('rw-motion') === 'off'; } catch (e) {}

  /* ---------- Layout notes: one source of truth (the breakdown section) ---------- */
  $$('.bd-item').forEach(function (item) {
    var slot = $('[data-note-slot~="' + item.dataset.note + '"]');
    if (!slot) return;
    var card = document.createElement('aside');
    card.className = 'note-card';
    card.setAttribute('aria-label', 'Layout note ' + $('.bd-num', item).textContent);
    var head = '<div class="note-card__head"><span class="note-card__num">' + $('.bd-num', item).textContent + '</span><h4>' + $('.bd-title', item).innerHTML + '</h4></div>';
    card.innerHTML = head + '<dl>' + $('dl', item).innerHTML + '</dl>';
    slot.appendChild(card);
  });
  var notesBtns = $$('[data-notes-toggle]');
  notesBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var on = root.classList.toggle('notes-on');
      notesBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(on)); b.querySelector('b').textContent = on ? 'On' : 'Off'; });
      if (window.ScrollTrigger) setTimeout(function () { window.ScrollTrigger.refresh(); }, 60);
    });
  });

  /* ---------- Motion toggle (pause control) ---------- */
  var motionBtn = $('[data-motion-toggle]');
  var motionOn = !reduced && !userOff;
  motionBtn.setAttribute('aria-pressed', String(motionOn));
  motionBtn.querySelector('b').textContent = motionOn ? 'On' : 'Off';
  motionBtn.addEventListener('click', function () {
    try { localStorage.setItem('rw-motion', motionOn ? 'off' : 'on'); } catch (e) {}
    location.reload();
  });

  /* ---------- Header state ---------- */
  var header = $('.site-header');
  var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Estimator (sample pricing, client-side only) ---------- */
  var BASE = { heat: [280, 520], cool: [240, 470], tune: [129, 189] };
  var LABEL = {
    system: { heat: 'Boiler or furnace repair', cool: 'Heat pump or central air', tune: 'Seasonal tune-up' },
    size: { '0.85': 'apartment or condo', '1': 'townhouse or small home', '1.3': 'larger family home' },
    urgency: { '0': 'this week', '60': 'within 48 hours', '140': 'today' }
  };
  var lo = $('[data-lo]'), hi = $('[data-hi]'), summary = $('[data-summary]');
  var cur = [330, 610];
  var val = function (n) { var el = $('input[name="' + n + '"]:checked'); return el ? el.value : null; };
  var round10 = function (n) { return Math.round(n / 10) * 10; };
  function compute() {
    var sys = val('system'), size = parseFloat(val('size')), urg = parseFloat(val('urgency'));
    var b = BASE[sys];
    return { range: [round10(b[0] * size + urg), round10(b[1] * size + urg)], sys: sys };
  }
  function paint(r) { lo.textContent = '$' + Math.round(r[0]); hi.textContent = '$' + Math.round(r[1]); }
  function update(animate) {
    var res = compute(), to = res.range, from = cur.slice();
    summary.textContent = LABEL.system[res.sys] + ' · ' + LABEL.size[val('size')] + ' · ' + LABEL.urgency[val('urgency')];
    cur = to;
    if (!animate || !motionOn) { paint(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var k = easeOut(clamp((now - t0) / 300));
      paint([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  $$('.chips input').forEach(function (i) { i.addEventListener('change', function () { update(true); }); });
  update(false);
  $('[data-carry]').addEventListener('click', function () {
    var sel = $('#f-service'); if (sel) sel.value = compute().sys;
    var note = $('#f-note');
    if (note && !note.value) note.value = 'From the comfort check: ' + summary.textContent + ' (sample range ' + lo.textContent + '–' + hi.textContent + ').';
  });

  /* ---------- Demo quote form: never submits anywhere ---------- */
  var form = $('[data-demo-form]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('.form__msg', form), ok = true;
    ['f-name', 'f-phone'].forEach(function (id) {
      var f = document.getElementById(id), bad = !f.value.trim();
      f.parentNode.classList.toggle('has-error', bad); f.setAttribute('aria-invalid', String(bad));
      if (bad) ok = false;
    });
    msg.hidden = false;
    msg.classList.toggle('is-error', !ok);
    msg.textContent = ok
      ? 'Thanks, ' + document.getElementById('f-name').value.trim().split(' ')[0] + '. This is a sample form, so nothing was sent. On a live site, the owner gets this on their phone.'
      : 'Please add your name and phone number so we can call you back.';
  });

  /* ---------- Motion layer ---------- */
  if (!motionOn || !window.gsap || !window.ScrollTrigger) return;
  root.classList.add('motion');
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });

  var lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
    window.__lenis = lenis;
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href'); if (id.length < 2) return;
        var el = document.querySelector(id); if (!el) return;
        e.preventDefault(); lenis.scrollTo(el, { offset: id === '#top' ? 0 : -70, duration: 1.2 });
      });
    });
  }

  // Chapter 1: three depth planes at distinct speeds (transform only)
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    .to('.plane--far', { yPercent: 5, ease: 'none' }, 0)
    .to('.plane--haze', { yPercent: -4, ease: 'none' }, 0)
    .to('.plane--near', { yPercent: -16, ease: 'none' }, 0)
    .to('.hero__inner', { y: -90, ease: 'none' }, 0);

  // Chapter 2: pinned portal (sticky stage + one scrubbed progress value)
  var win = $('.portal__window'), counter = $('.portal__counter'), img = $('.portal__img'),
      frame = $('.portal__frame'), intro = $('.portal__intro'), scrim = $('.portal__scrim'),
      chapters = $$('.chapter'), ticks = $$('.portal__ticks li');
  var WINDOWS = [[0.30, 0.58], [0.60, 0.80], [0.82, 9]];
  function startScale() { return window.innerWidth < 768 ? 0.5 : 0.34; }
  function render(p) {
    var s0 = startScale(), open = easeInOut(clamp((p - 0.04) / 0.36)), s = s0 + (1 - s0) * open;
    win.style.transform = 'scale(' + s + ')';
    counter.style.transform = 'scale(' + (1 / s) + ')';
    img.style.transform = 'scale(' + (1.16 - 0.16 * easeOut(clamp((p - 0.2) / 0.8))) + ')';
    win.style.borderRadius = (30 * (1 - open) / s) + 'px';
    frame.style.opacity = String(1 - clamp((open - 0.55) / 0.4));
    var io = clamp((p - 0.06) / 0.05);
    intro.style.opacity = String(1 - io);
    intro.style.transform = 'translateY(' + (-40 * io) + 'px)';
    intro.style.visibility = io >= 1 ? 'hidden' : 'visible';
    scrim.style.opacity = String(clamp((open - 0.5) / 0.4));
    chapters.forEach(function (ch, i) {
      var a = WINDOWS[i][0], b = WINDOWS[i][1], f = 0.05;
      var o = Math.min(clamp((p - a) / f), clamp((b - p) / f));
      ch.style.opacity = String(o);
      ch.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      ch.style.translate = '0 ' + ((1 - o) * 26) + 'px';
      if (ticks[i]) ticks[i].classList.toggle('on', p >= a && p < b);
    });
  }
  ST.create({ trigger: '.portal', start: 'top top', end: 'bottom bottom', onUpdate: function (self) { render(self.progress); }, onRefresh: function (self) { render(self.progress); } });
  render(0);

  // Chapter 3: image parallax inside its mask
  gsap.fromTo('.svc__photo', { yPercent: -8 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.svc--cool', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Headings rise once (one ease, one idea; not every element)
  $$('.reveal').forEach(function (el) {
    gsap.to(el, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });

  var refresh = function () { ST.refresh(); };
  window.addEventListener('load', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
})();
