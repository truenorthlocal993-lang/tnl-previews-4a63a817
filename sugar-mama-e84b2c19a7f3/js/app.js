/* Sugar Mama Cakes: sample site interactions. No network calls. */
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
  var SERVICES = {
    celebration: {
      title: 'Custom Celebration Cakes',
      lede: 'Birthday cakes, baby showers, and milestone dinners, baked from scratch in your choice of sponge, filling, and hand-piped finish.',
      incl: ['Custom flavor and filling pairing from our seasonal menu', 'Hand-finished buttercream styling matched to your color palette', 'Sturdy bakery box and care card for easy transport and slicing'],
      flow: ['Share your event date, guest count, and any reference colors or themes', 'Review a clear design note and written quote before confirming', 'Pick up at the counter or request scheduled delivery for your event day'],
      prep: ['Reaching out 1 to 2 weeks ahead gives the best selection of dates', 'Please note any nut, dairy, or gluten sensitivities in your quote request', 'Final pricing depends on serving count and custom piping detail'],
      price: '$95',
      note: 'Upfront quote before baking starts. Final pricing depends on serving count and piping detail.',
      photo: { base: 'assets/real-photos/bluey-cake-1080', alt: 'Hand-piped buttercream birthday cake with character toppers and a box of matching cupcakes', pos: '50% 30%' }
    },
    wedding: {
      title: 'Wedding & Tiered Cakes',
      lede: 'Two- and three-tier centerpiece cakes designed to fit your reception palette, floral accents, and guest count without unnecessary fuss.',
      incl: ['Custom tier sizing planned around your final guest count', 'Coordinated sketch covering tier height, texture, and floral placement', 'Optional tasting box add-on prior to locking in your flavors'],
      flow: ['Send your wedding date, venue timing, and rough headcount', 'We prepare a design sketch, flavor breakdown, and written quote', 'Once approved, we coordinate setup timing with your venue contact'],
      prep: ['Inquiring 4 to 8 weeks ahead is recommended for multi-tier dates', 'Fresh florals can be supplied by your florist and placed at setup', 'Tier count, fillings, and delivery distance affect the final quote'],
      price: '$380',
      note: 'Upfront quote before baking starts. Tier count, fillings, and delivery distance affect the total.',
      photo: null
    },
    dessert: {
      title: 'Cupcake & Dessert Tables',
      lede: 'Assorted cupcakes, mini tarts, and frosted cookies styled together so guests can grab their favorite bite with zero cutting required.',
      incl: ['Choice of up to three cupcake flavors per two-dozen batch', 'Matching buttercream swirls, sprinkles, or subtle metallic accents', 'Labeled bakery boxes ready to set straight onto your dessert table'],
      flow: ['Pick your guest count and mix of cupcakes or bite-sized treats', 'Confirm flavor selections and pickup or drop-off window in writing', 'Everything is baked fresh for your event date and packed to travel'],
      prep: ['Minimum order for mixed dessert tables is two dozen pieces', 'Stand rentals are optional and noted separately on your quote', 'Keep frosted items in a cool, shaded room until serving'],
      price: '$140',
      note: 'Upfront quote before baking starts. Stand rentals are optional and noted separately.',
      photo: { base: 'assets/real-photos/cupcakes-1080', alt: 'Boxes of decorated cupcakes with swirled buttercream', pos: '50% 50%' }
    },
    corporate: {
      title: 'Corporate & Event Orders',
      lede: 'Clean, dependable dessert spreads for client meetings, team milestones, and open houses, easy to serve and tailored to your brand colors.',
      incl: ['Sheet cakes, boxed cupcakes, or individual dessert cups for easy serving', 'Brand-matched frosting tones and clean minimal presentation', 'Itemized invoice and clear drop-off or pickup scheduling'],
      flow: ['Tell us your headcount, event date, and preferred serving format', 'Receive a clear itemized quote with flavor options for your team', 'Pick up on your schedule or arrange a timed drop-off to your office'],
      prep: ['Let us know if you need individually boxed portions for grab-and-go events', 'Please list dietary requests so we can label boxes clearly', 'Volume orders are priced per dozen or per sheet size'],
      price: '$165',
      note: 'Upfront quote before baking starts. Volume orders are priced per dozen or per sheet size.',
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
    $('#svc-price').textContent = s.price;
    $('#svc-price-note').textContent = s.note;
    var fig = $('#service-photo'), img = $('#svc-img');
    if (s.photo) { fig.hidden = false; $('#svc-src').srcset = s.photo.base + '.webp'; img.src = s.photo.base + '.jpg'; img.alt = s.photo.alt; img.style.objectPosition = s.photo.pos; } else { fig.hidden = true; }
    panel.classList.toggle('no-photo', !s.photo);
    var cta = $('#svc-cta'); cta.dataset.prefill = key;
    cta.textContent = 'Get a quote';
    var sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = ' for ' + s.title; cta.appendChild(sr);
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
  renderService('celebration');

  /* ---------- cake anatomy stage ---------- */
  var LAYERS = {
    sponge: { t: 'Sponge & Crumb', w: 'Every layer is baked from scratch, cooled, and leveled before any filling goes on, so each slice stays tender and cuts cleanly.', s: 'Vanilla bean, rich chocolate, lemon, red velvet, or brown butter.', c: 'Sponge keeps best at room temperature. Ask us about a tasting box if you are comparing flavors.' },
    filling: { t: 'House Fillings', w: 'Between the layers sits a filling made in the kitchen, from bright fruit to silky ganache, held in place by a ring of buttercream.', s: 'Raspberry compote, lemon curd, chocolate ganache, or cream cheese.', c: 'Softer fillings are paired with the right sponge so tiers stay level and easy to slice.' },
    buttercream: { t: 'Swiss Meringue Buttercream', w: 'A smooth, silky coating that is lighter than a typical frosting and holds crisp edges and piped detail.', s: 'Vanilla bean, chocolate, lemon, or a custom tint to match your palette.', c: 'Keep the cake in a cool room and out of direct sun until it is time to serve.' },
    finish: { t: 'Custom Finish & Florals', w: 'The last step is the one guests notice first: piped borders, fresh berries, and florals chosen to match your event.', s: 'Smooth, textured, piped shells, fresh berries, or blossoms from your florist.', c: 'Fresh florals from your florist are placed at setup. Ask for food-safe stems.' }
  };
  var layerTabs = $$('.layer'), mount = $('#sugar-mama-3d-stage');
  function setLayer(key) {
    var L = LAYERS[key]; if (!L) return;
    mount.dataset.active = key;
    $('#layer-title').textContent = L.t; $('#layer-what').textContent = L.w;
    $('#layer-signs').textContent = L.s; $('#layer-check').textContent = L.c;
    $('#layer-info').setAttribute('aria-labelledby', 'lay-' + key);
    selectTab(layerTabs, $('.layer[data-layer="' + key + '"]'));
    document.dispatchEvent(new CustomEvent('sugarmama:layer', { detail: { layer: key } }));
  }
  tablist(layerTabs, function (t) { setLayer(t.dataset.layer); });
  $$('.anatomy .part').forEach(function (g) { g.addEventListener('click', function () { setLayer(g.dataset.part); }); });
  window.SugarMamaStage = { setLayer: setLayer, layers: Object.keys(LAYERS), mount: mount };
  setLayer('sponge');

  /* ---------- estimator ---------- */
  var form = $('#est-form');
  var OCC = { celebration: 'Custom celebration cake', wedding: 'Wedding or tiered cake', dessert: 'Cupcake and dessert table', corporate: 'Corporate or event order' };
  var OCC_SHORT = { celebration: 'Birthday & celebration', wedding: 'Wedding & tiered', dessert: 'Dessert table', corporate: 'Corporate & event' };
  var GUESTS = { s1: 'Up to 12 guests', s2: '13 to 30 guests', s3: '31 to 60 guests', s4: '61 to 100 guests' };
  var BUILD = {
    celebration: { s1: ['Two-layer 6 inch round cake', 'Serves 8 to 12', 95, 130], s2: ['Three-layer 8 inch round cake', 'Serves 20 to 30', 150, 210], s3: ['Two-tier cake, 6 and 9 inch rounds', 'Serves 40 to 60', 230, 330], s4: ['Three-tier cake, 6, 8 and 10 inch rounds', 'Serves 70 to 100', 380, 520] },
    wedding: { s1: ['Petite two-tier cake, 4 and 6 inch rounds', 'Serves 12 to 16', 380, 430], s2: ['Two-tier cake, 5 and 7 inch rounds', 'Serves 20 to 30', 400, 480], s3: ['Two-tier cake, 6 and 9 inch rounds', 'Serves 50 to 65', 520, 680], s4: ['Three-tier cake, 6, 8 and 10 inch rounds', 'Serves 80 to 100', 720, 950] },
    dessert: { s1: ['Two dozen cupcakes in up to two flavors (minimum order)', 'About 24 pieces', 140, 170], s2: ['Three dozen cupcakes and mini tarts', 'About 36 pieces', 200, 250], s3: ['Six dozen mixed dessert table', 'About 72 pieces', 380, 470], s4: ['Ten dozen mixed dessert table', 'About 120 pieces', 620, 760] },
    corporate: { s1: ['Quarter sheet cake or boxed cupcakes', 'Serves 12 to 15', 165, 215], s2: ['Half sheet cake or three dozen boxed cupcakes', 'Serves 25 to 35', 230, 300], s3: ['Full sheet cake or six dozen boxed cupcakes', 'Serves 50 to 60', 340, 440], s4: ['Two sheet cakes or ten dozen boxed cupcakes', 'Serves 90 to 100', 560, 700] }
  };
  var TIMELINE = { rush: 'Within 2 weeks', soon: '2 to 4 weeks', plan: '1 to 2 months', early: '3 months or more' };
  var LEAD = { celebration: '1 to 2 weeks ahead', wedding: '4 to 8 weeks ahead', dessert: '1 to 2 weeks ahead', corporate: '1 to 2 weeks ahead' };
  var DIET = { nut: 'nut-free', gluten: 'gluten-conscious', dairy: 'dairy-free', egg: 'egg-free' };
  function val(n) { var el = form.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : ''; }
  function diets() { return $$('input[name="diet"]:checked', form).map(function (i) { return i.value; }); }
  function update() {
    var occ = val('occasion'), size = val('size'), tl = val('timeline'), flavor = val('flavor'), ful = val('fulfil'), dt = diets();
    var b = BUILD[occ][size];
    $('#sum-type').textContent = OCC[occ];
    $('#sum-meta').textContent = [OCC_SHORT[occ], GUESTS[size], flavor].filter(Boolean).join(' · ');
    $('#sum-build').textContent = b[0];
    $('#sum-serves').textContent = b[1];
    $('#sum-price').textContent = '$' + b[2] + ' to $' + b[3] + ' (sample price)';
    var tight = (occ === 'wedding' && (tl === 'rush' || tl === 'soon')) || (occ !== 'wedding' && tl === 'rush');
    $('#sum-time').textContent = TIMELINE[tl] + (tight ? ', short notice, call to confirm' : ', date to be confirmed by phone');
    var notes = [];
    notes.push('Flavor: ' + flavor.charAt(0).toUpperCase() + flavor.slice(1));
    notes.push(ful + ' on your event day');
    notes.push('We recommend ordering ' + LEAD[occ]);
    if (dt.length) notes.push('Diet requests noted: ' + dt.map(function (k) { return DIET[k]; }).join(', '));
    fillList($('#sum-prep'), notes);
    var alert = $('#sum-alert'), msgs = [];
    if (occ === 'wedding' && (tl === 'rush' || tl === 'soon')) msgs.push('Wedding cakes usually need 4 to 8 weeks. Call to check whether your date is open.');
    else if (occ !== 'wedding' && tl === 'rush') msgs.push('Short notice. We confirm availability by phone, and a rush fee may apply.');
    if (dt.length) msgs.push('Our kitchen handles nuts, dairy, gluten, and eggs, so we confirm what is possible by phone before you approve anything.');
    if (msgs.length) { alert.hidden = false; alert.textContent = msgs.join(' '); } else { alert.hidden = true; }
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
    $('#done-text').textContent = 'This is a sample preview of your ' + $('#sum-type').textContent.toLowerCase() + '. Nothing was saved or sent. (Sample preview · Design demo)';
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
      var r = form.querySelector('input[name="occasion"][value="' + el.dataset.prefill + '"]');
      if (r) { r.checked = true; }
      update();
      if (el.tagName === 'BUTTON') { e.preventDefault(); $('#quote').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
    });
  });
})();
