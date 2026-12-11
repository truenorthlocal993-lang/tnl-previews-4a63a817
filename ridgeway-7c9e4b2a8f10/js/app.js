/* Ridgeway Heating & Cooling — sample site interactions. No network calls. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- header shadow ---------- */
  var hdr = $('.hdr');
  var onScroll = function () { hdr.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- mobile drawer ---------- */
  var drawer = $('#drawer'), menuBtn = $('.menu-btn'), closeBtn = $('.drawer__close');
  function openDrawer() {
    drawer.hidden = false;
    requestAnimationFrame(function () { drawer.classList.add('is-open'); });
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }
  function closeDrawer(focusBack) {
    drawer.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    setTimeout(function () { drawer.hidden = true; }, reduce ? 0 : 320);
    if (focusBack) menuBtn.focus();
  }
  menuBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', function () { closeDrawer(true); });
  drawer.addEventListener('click', function (e) { if (e.target === drawer) closeDrawer(true); });
  $$('#drawer nav a').forEach(function (a) { a.addEventListener('click', function () { closeDrawer(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !drawer.hidden) closeDrawer(true);
    if (e.key === 'Tab' && !drawer.hidden) {
      var f = $$('a,button', drawer); var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- tablist helper (arrow keys) ---------- */
  function tablist(tabs, onSelect) {
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { onSelect(t); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (k === 'Home') n = tabs[0]; if (k === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); n.focus(); onSelect(n); }
      });
    });
  }
  function selectTab(tabs, active) {
    tabs.forEach(function (t) {
      var on = t === active;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
  }

  /* ---------- services ---------- */
  // Service copy: intros are from Copywriting's copy.md; lists are layout placeholders for Copywriting to finalize.
  var SERVICES = {
    ac: {
      title: 'AC Repair',
      lede: 'Warm air, weak airflow, or a unit that will not kick on, we find the real fault and fix it without pushing a replacement you do not need.',
      incl: ['Full system diagnosis, indoor and outdoor', 'Refrigerant pressure and electrical checks', 'Written repair options with prices', 'Test run after the repair'],
      flow: ['We confirm the problem by phone', 'Tech checks the thermostat, unit and airflow', 'You get a written quote and decide', 'Repair, test, clean up'],
      prep: ['Clear a path to the outdoor unit', 'Note when the problem started', 'Have the indoor unit or closet reachable'],
      price: '$89', priceK: 'Diagnostic visit',
      note: 'Upfront quote before work starts. The diagnostic fee is applied to the repair if you go ahead.',
      photo: { base: 'assets/photos/service-hvac-unit', alt: 'Outdoor heat pump unit beside a house', pos: '50% 60%' }
    },
    heat: {
      title: 'Heating & Boiler Service',
      lede: 'Furnaces, boilers, and heat pumps checked, tested, and repaired, from stubborn pilot issues and uneven rooms to full system replacements.',
      incl: ['Burner, ignition and flame check', 'Carbon monoxide and safety control test', 'Boiler pressure, circulator and valve check', 'Written repair options with prices'],
      flow: ['We confirm the system type by phone', 'Tech inspects and tests safety controls', 'You get a written quote and decide', 'Repair, test, clean up'],
      prep: ['Clear space around the furnace or boiler', 'Note any error code or blinking light', 'List rooms that heat unevenly'],
      price: '$89', priceK: 'Diagnostic visit',
      note: 'Upfront quote before work starts. The diagnostic fee is applied to the repair if you go ahead.',
      photo: { base: 'assets/photos/service-technician-craft', alt: 'Technician working inside an open furnace cabinet', pos: '35% 50%' }
    },
    tune: {
      title: 'Seasonal Tune-Ups',
      lede: 'Thorough spring cooling and fall heating inspections that clean coils, check safety controls, and catch worn parts before peak weather hits.',
      incl: ['Coil and condensate drain cleaning', 'Filter check or swap', 'Electrical parts and capacitor test', 'Written notes on anything worn'],
      flow: ['Pick a time that suits you', 'Tech works through a set checklist', 'You get the notes and any quotes', 'Nothing extra without your OK'],
      prep: ['Have your filter size handy', 'Move items away from the units', 'Mention anything that has felt off'],
      price: '$129', priceK: 'Tune-up visit',
      note: 'Flat price for the checklist. Any repair is quoted separately before work starts.',
      photo: null
    },
    emergency: {
      title: 'Emergency Dispatch',
      lede: 'Sudden breakdowns do not wait for a convenient week. Call for priority urgent scheduling when your heat goes out in winter or your AC fails in a heat wave.',
      incl: ['Priority scheduling for urgent breakdowns', 'Safety check first', 'Temporary fix if parts are not on hand', 'Written quote before the repair'],
      flow: ['Call the emergency line', 'We confirm the problem and a time', 'Tech makes it safe, then diagnoses', 'You approve the repair price'],
      prep: ['If you smell gas, leave and call your gas utility', 'Turn the system off if it is making a burning smell', 'Keep pets away from the work area'],
      price: '$149', priceK: 'Emergency visit',
      note: 'After-hours visit fee shown up front. The repair is quoted before any work starts.',
      photo: null
    }
  };
  var svcTabs = $$('.svc__tab'), panel = $('#svc-panel');
  function fillList(el, items) { el.innerHTML = ''; items.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; el.appendChild(li); }); }
  function renderService(key) {
    var s = SERVICES[key];
    $('#svc-title').textContent = s.title;
    $('#svc-lede').textContent = s.lede;
    fillList($('#svc-incl'), s.incl); fillList($('#svc-flow'), s.flow); fillList($('#svc-prep'), s.prep);
    $('.svc__price-k').textContent = s.priceK;
    $('#svc-price').textContent = s.price;
    $('#svc-price-note').textContent = s.note;
    var fig = $('#service-photo'), img = $('#svc-img');
    if (s.photo) { fig.hidden = false; $('#svc-src').srcset = s.photo.base + '.webp'; img.src = s.photo.base + '.jpg'; img.alt = s.photo.alt; img.style.objectPosition = s.photo.pos; } else { fig.hidden = true; }
    panel.classList.toggle('no-photo', !s.photo);
    var cta = $('#svc-cta'); cta.textContent = 'Get a quote'; cta.setAttribute('aria-label', 'Get a quote for ' + s.title); cta.dataset.prefill = key;
    panel.setAttribute('aria-labelledby', 'tab-' + key);
  }
  tablist(svcTabs, function (t) {
    if (t.getAttribute('aria-selected') === 'true') return;
    selectTab(svcTabs, t);
    var key = t.dataset.svc;
    if (reduce) { renderService(key); return; }
    panel.classList.add('is-swapping');
    setTimeout(function () { renderService(key); panel.classList.remove('is-swapping'); }, 180);
  });
  renderService('ac');

  /* ---------- system anatomy ---------- */
  var LAYERS = {
    condenser: { t: 'Outdoor condenser', w: 'Pushes heat out of the house in summer. In a heat pump, it runs in reverse to bring heat in.', s: 'Fan not spinning, ice on the lines, loud buzzing.', c: 'Refrigerant pressures, capacitor, contactor, coil condition.' },
    handler: { t: 'Furnace / air handler', w: 'Heats or cools the air and moves it through the house. With a boiler, this is where the water is heated.', s: 'No heat, short cycling, a burning smell, water on the floor.', c: 'Ignition, burner, blower motor, safety switches, condensate drain.' },
    ducts: { t: 'Ductwork & vents', w: 'Carries air to every room and back. Leaks and blockages make some rooms hot or cold.', s: 'Weak airflow, dusty rooms, one room never comfortable.', c: 'Airflow at registers, loose joints, filter fit, return air path.' },
    thermostat: { t: 'Thermostat', w: 'Tells the system when to run. A bad reading or setting can look like a broken system.', s: 'Blank screen, system will not start, temperature never matches.', c: 'Wiring, batteries, placement, schedule and settings.' }
  };
  var layerTabs = $$('.layer'), mount = $('#ridgeway-3d-mount');
  function setLayer(key) {
    var L = LAYERS[key]; if (!L) return;
    mount.dataset.active = key;
    $('#layer-title').textContent = L.t; $('#layer-what').textContent = L.w;
    $('#layer-signs').textContent = L.s; $('#layer-check').textContent = L.c;
    $('#layer-info').setAttribute('aria-labelledby', 'lay-' + key);
    selectTab(layerTabs, $('.layer[data-layer="' + key + '"]'));
    document.dispatchEvent(new CustomEvent('ridgeway:layer', { detail: { layer: key } }));
  }
  tablist(layerTabs, function (t) { setLayer(t.dataset.layer); });
  $$('.anatomy .part').forEach(function (g) { g.addEventListener('click', function () { setLayer(g.dataset.part); }); });
  window.RidgewayStage = { setLayer: setLayer, layers: Object.keys(LAYERS) };

  /* ---------- estimator ---------- */
  var form = $('#est-form');
  var SVC_NAME = { ac: 'AC diagnostic visit', heat: 'Heating diagnostic visit', tune: 'Seasonal tune-up', emergency: 'Emergency visit' };
  var URG = { today: 'Today / Emergency', '48h': 'Within 48 hours', week: 'Flexible this week' };
  function val(n) { var el = form.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : ''; }
  function syms() { return $$('input[name="sym"]:checked', form).map(function (i) { return i.value; }); }
  function update() {
    var svc = val('service'), sys = val('system'), urg = val('urgency'), size = val('size'), sy = syms();
    var type = SVC_NAME[svc];
    if (svc === 'heat' && sys === 'Hydronic boiler') type = 'Boiler service visit';
    if (svc === 'emergency') type = 'Emergency visit';
    $('#sum-type').textContent = type;
    $('#sum-meta').textContent = [sys, URG[urg], size].filter(Boolean).join(' · ');
    var time = svc === 'tune' ? 'About 60–90 minutes on site' : 'About 60–90 minutes for diagnosis';
    if (size === 'Over 3,000 sq ft' || sy.length >= 3) time = 'About 90–120 minutes on site';
    $('#sum-time').textContent = time;
    var price = { ac: '$89 diagnostic', heat: '$89 diagnostic', tune: '$129 tune-up', emergency: '$149 emergency visit' }[svc];
    $('#sum-price').textContent = price + ' (sample price), written quote before any repair';
    var prep = [];
    if (sys === 'Hydronic boiler') prep.push('Note the pressure on the boiler gauge if you can see it');
    else if (sys === 'Ductless mini-split') prep.push('Have the remote handy and note any blinking lights');
    else if (sys === 'Not sure') prep.push('Snap a photo of the indoor and outdoor units, we can tell from that');
    else prep.push('Check the filter and note its size');
    var outdoor = ['Central air', 'Heat pump', 'Ductless mini-split', 'Not sure'].indexOf(sys) > -1;
    if (outdoor && (sy.indexOf('nocool') > -1 || svc === 'ac' || svc === 'tune')) prep.push('Clear 2 feet around the outdoor unit');
    if (sy.indexOf('noheat') > -1 || svc === 'heat') prep.push(sys === 'Heat pump' || sys === 'Ductless mini-split' ? 'Clear space around the indoor unit' : 'Clear space around the furnace or boiler');
    if (sy.indexOf('leak') > -1) prep.push('Put a towel or tray under the drip and switch the system off');
    if (sy.indexOf('noise') > -1) prep.push('Take a short phone video of the noise');
    if (sy.indexOf('bills') > -1) prep.push('Have a recent energy bill handy');
    if (sy.indexOf('cycling') > -1 || sy.indexOf('airflow') > -1) prep.push('Note which rooms feel off and when');
    prep.push('Make sure someone over 18 is home for the visit');
    fillList($('#sum-prep'), prep.slice(0, 5));
    var alert = $('#sum-alert');
    if (sy.indexOf('smell') > -1) { alert.hidden = false; alert.textContent = 'Smell gas? Leave the house first, then call your gas utility from outside. For a burning smell, switch the system off at the thermostat.'; }
    else if (urg === 'today' || svc === 'emergency') { alert.hidden = false; alert.textContent = 'For today, calling is fastest: (555) 014-8290.'; }
    else { alert.hidden = true; }
  }
  form.addEventListener('change', update);
  update();

  function setErr(input, errEl, bad) {
    input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    errEl.hidden = !bad;
    return bad;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#f-name'), phone = $('#f-phone'), email = $('#f-email');
    var bad = [];
    if (setErr(name, $('#e-name'), name.value.trim().length < 2)) bad.push(name);
    if (setErr(phone, $('#e-phone'), phone.value.replace(/\D/g, '').length < 10)) bad.push(phone);
    var ev = email.value.trim();
    if (setErr(email, $('#e-email'), ev !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ev))) bad.push(email);
    if (bad.length) { bad[0].focus(); return; }
    // Sample only: nothing is sent anywhere.
    $('#sum').hidden = true;
    var done = $('#sum-done'); done.hidden = false;
    $('#done-text').textContent = 'This is a sample preview of your ' + $('#sum-type').textContent.toLowerCase() + '. Nothing was saved or sent. (Sample site · Fictional business)';
    done.focus({ preventScroll: true });
    if (window.innerWidth < 1021) done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  });
  $('#est-reset').addEventListener('click', function () {
    form.reset(); $$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
    $$('.field__err', form).forEach(function (p) { p.hidden = true; });
    $('#sum-done').hidden = true; $('#sum').hidden = false; update(); $('#f-name').focus();
  });

  /* ---------- prefill from hero chips / service CTA ---------- */
  $$('[data-prefill]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      var key = el.dataset.prefill;
      var r = form.querySelector('input[name="service"][value="' + key + '"]');
      if (r) { r.checked = true; }
      if (key === 'emergency') { var u = form.querySelector('input[name="urgency"][value="today"]'); if (u) u.checked = true; }
      update();
      if (el.tagName === 'BUTTON') { e.preventDefault(); $('#quote').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
    });
  });
})();
