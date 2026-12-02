(function () {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var DUE_LIMIT = 3; // hari (pengingat H-3)
  var SORT_LABELS = { 'date': 'Terdekat dulu', 'price-desc': 'Termahal dulu', 'price-asc': 'Termurah dulu', 'name': 'A–Z' };


  // Kurs PERKIRAAN ke rupiah, hanya untuk menghitung total di dashboard. Ubah manual bila perlu.
  // (USD mengacu ke kurs akhir Okt 2026 ~Rp18.141; lainnya perkiraan dari kurs BI Juni 2026.)
  var CURRENCIES = {
    IDR: { sym: 'Rp',  dec: 2, rate: 1 },
    USD: { sym: 'US$', dec: 2, rate: 18100 },
    EUR: { sym: '€',   dec: 2, rate: 21000 },
    GBP: { sym: '£',   dec: 2, rate: 24300 },
    CNY: { sym: 'CN¥', dec: 2, rate: 2650 },
    JPY: { sym: 'JP¥', dec: 0, rate: 116 }
  };

  function $(id) { return document.getElementById(id); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function rupiah(n) { return 'Rp ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function group(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  // Tampilan di kartu: Rp 59.000 | US$ 9,99 (",00" dibuang kalau bulat)
  function formatMoney(n, code) {
    var c = CURRENCIES[code] || CURRENCIES.IDR;
    var parts = Math.abs(n).toFixed(c.dec).split('.');
    var dec = /^0*$/.test(parts[1] || '') ? '' : ',' + parts[1];
    return (n < 0 ? '-' : '') + c.sym + ' ' + group(parts[0]) + dec;
  }

  /* ---------- Form: input harga berformat 1.000.000,00 + pilihan mata uang ---------- */
  function initMoney() {
    var disp = $('price_display'), raw = $('price'), curSel = $('currency'), sym = $('money-sym');
    if (!disp || !raw || !curSel) return;
    function cfg() { return CURRENCIES[curSel.value] || CURRENCIES.IDR; }

    function build(i, d) { return group(i) + (d === null ? '' : ',' + d); }
    function sanitize(text) {
      var c = text.indexOf(',');
      var i = (c === -1 ? text : text.slice(0, c)).replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15);
      var d = null;
      if (c !== -1 && cfg().dec > 0) d = text.slice(c + 1).replace(/\D/g, '').slice(0, cfg().dec);
      return { i: i, d: d };
    }
    function syncRaw() {
      var p = sanitize(disp.value);
      raw.value = (p.i === '' && !p.d) ? '' : (p.i || '0') + (p.d ? '.' + p.d : '');
    }
    function normalize() {            // rapikan: 1.000,5 -> 1.000,50
      var p = sanitize(disp.value);
      if (p.i === '' && !p.d) { disp.value = ''; syncRaw(); return; }
      var dec = cfg().dec;
      disp.value = build(p.i || '0', dec > 0 ? (p.d || '').padEnd(dec, '0') : null);
      syncRaw();
    }

    // Nilai awal (halaman edit): "186000" atau "99.99" dari server
    sym.textContent = cfg().sym;
    if (raw.value !== '') {
      var bits = String(raw.value).split('.');
      disp.value = bits[0];
      if (bits[1]) disp.value += ',' + bits[1];
      normalize();
    }

    disp.addEventListener('input', function (e) {
      var pos = disp.selectionStart;
      if (e && e.data === '.') {      // titik yang diketik = pemisah desimal (jadi koma)
        disp.value = disp.value.slice(0, pos - 1) + ',' + disp.value.slice(pos);
      }
      var sig = disp.value.slice(0, pos).replace(/[^\d,]/g, '').length;
      var p = sanitize(disp.value);
      disp.value = build(p.i, p.d);
      var n = 0, np = 0;              // kembalikan posisi kursor
      while (np < disp.value.length && n < sig) { if (/[\d,]/.test(disp.value.charAt(np))) n++; np++; }
      disp.setSelectionRange(np, np);
      syncRaw();
    });
    disp.addEventListener('paste', function (e) {
      e.preventDefault();
      var t = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/[^\d.,]/g, '');
      if (t.indexOf(',') !== -1 && t.lastIndexOf('.') > t.lastIndexOf(',')) t = t.replace(/,/g, '').replace('.', ',');   // 1,000.50
      else if (t.indexOf(',') === -1 && /^\d+\.\d{1,2}$/.test(t)) t = t.replace('.', ',');                               // 12.5
      disp.setRangeText(t, disp.selectionStart, disp.selectionEnd, 'end');
      disp.dispatchEvent(new Event('input'));
    });
    disp.addEventListener('blur', normalize);
    curSel.addEventListener('change', function () { sym.textContent = cfg().sym; normalize(); });
    disp.form.addEventListener('submit', function (e) {
      syncRaw();
      if (raw.value === '') { e.preventDefault(); disp.focus(); }
    });
  }

  function isYearly(cycle) { return /tahun|year|annual/i.test(cycle || ''); }
  function parseDate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  /* ---------- Konfirmasi hapus ---------- */
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (window.stConfirmReady) return; // jendela konfirmasi kustom di fx.js yang menangani
    if (form.hasAttribute && form.hasAttribute('data-confirm')) {
      if (!window.confirm(form.getAttribute('data-confirm'))) e.preventDefault();
    }
  });

  /* ---------- Form: tanggal default = hari ini ---------- */
  var dateInput = $('next_billing_date');
  if (dateInput && !dateInput.value) {
    dateInput.value = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  }

  initMoney();

  /* ---------- Dashboard ---------- */
  var totalMonthlyEl = $('total-monthly');
  if (!totalMonthlyEl) return;

  var periodEl = $('period');
  if (periodEl) periodEl.textContent = (MONTHS[today.getMonth()] + ' ' + today.getFullYear()).toUpperCase();

  var list = $('sub-list');
  if (!list) return; // empty state

  var cards = Array.prototype.slice.call(list.querySelectorAll('.card'));
  var totalMonthly = 0, dueCount = 0, cats = {}, hasForeign = false;

  cards.forEach(function (card) {
    var price = parseFloat(card.getAttribute('data-price')) || 0;
    var code = card.getAttribute('data-currency') || 'IDR';
    var rate = (CURRENCIES[code] || CURRENCIES.IDR).rate;
    var date = parseDate(card.getAttribute('data-date'));
    card._price = price * rate;
    card._yearly = isYearly(card.getAttribute('data-cycle'));
    card._name = card.getAttribute('data-name') || '';
    card._cat = card.getAttribute('data-category') || '';
    card._date = card.getAttribute('data-date') || '9999-99-99';
    card._due = false;
    totalMonthly += (card._yearly ? price / 12 : price) * rate;
    if (code !== 'IDR') hasForeign = true;
    var priceEl = card.querySelector('.card__price');
    if (priceEl) priceEl.textContent = formatMoney(price, code);
    if (card._cat) cats[card._cat] = true;

    var dueEl = card.querySelector('.js-due');
    var badge = card.querySelector('.js-badge');
    if (!date) { if (dueEl) dueEl.textContent = 'Tanggal tidak valid'; return; }

    var days = Math.round((date - today) / 86400000);
    var label = date.getDate() + ' ' + MONTHS[date.getMonth()];
    if (date.getFullYear() !== today.getFullYear()) label += ' ' + date.getFullYear();
    var text = days < 0 ? 'terlewat ' + (-days) + ' hari' : days === 0 ? 'hari ini' : days + ' hari lagi';
    if (dueEl) dueEl.textContent = label + ' • ' + text;

    if (days <= DUE_LIMIT) {
      card._due = true;
      dueCount++;
      if (badge) {
        badge.hidden = false;
        if (days < 0) { badge.textContent = 'Terlewat'; badge.classList.add('badge--overdue'); }
        else badge.textContent = 'H-' + days;
      }
    }
  });

  totalMonthlyEl.textContent = rupiah(totalMonthly);
  if ($('total-yearly')) $('total-yearly').textContent = rupiah(totalMonthly * 12);
  if ($('total-count')) $('total-count').textContent = cards.length + ' layanan';
  if ($('fx-note')) $('fx-note').hidden = !hasForeign;

  /* ---------- Filter, pencarian, urutan ---------- */
  var state = { cycle: 'all', due: false, q: '', cat: 'all', sort: 'date' };
  var searchEl = $('search'), dueChip = $('due-chip'), catSel = $('category-filter'), sortSel = $('sort-filter');
  var noResults = $('no-results'), sortLabel = $('sort-label');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter]'));

  if (dueChip) { $('due-count').textContent = dueCount; dueChip.hidden = dueCount === 0; }

  if (catSel) {
    Object.keys(cats).sort().forEach(function (k) {
      var o = document.createElement('option');
      o.value = k;
      o.textContent = k.charAt(0).toUpperCase() + k.slice(1);
      catSel.appendChild(o);
    });
  }

  function byName(a, b) { return a._name.localeCompare(b._name, 'id'); }
  var comparators = {
    'date': function (a, b) { return a._date < b._date ? -1 : a._date > b._date ? 1 : byName(a, b); },
    'price-desc': function (a, b) { return b._price - a._price || byName(a, b); },
    'price-asc': function (a, b) { return a._price - b._price || byName(a, b); },
    'name': byName
  };

  function apply() {
    var visible = 0;
    cards.forEach(function (card) {
      var ok = !(state.cycle === 'monthly' && card._yearly) &&
               !(state.cycle === 'yearly' && !card._yearly) &&
               !(state.due && !card._due) &&
               (state.cat === 'all' || card._cat === state.cat) &&
               (!state.q || (card._name + ' ' + card._cat).indexOf(state.q) !== -1);
      card.hidden = !ok;
      if (ok) visible++;
    });
    cards.slice().sort(comparators[state.sort]).forEach(function (c) { list.appendChild(c); });
    if (noResults) noResults.hidden = visible !== 0;
    if (sortLabel) sortLabel.textContent = SORT_LABELS[state.sort];
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.cycle = chip.getAttribute('data-filter');
      chips.forEach(function (c) {
        var on = c === chip;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
    });
  });

  if (dueChip) {
    dueChip.addEventListener('click', function () {
      state.due = !state.due;
      dueChip.classList.toggle('is-active', state.due);
      dueChip.setAttribute('aria-pressed', state.due ? 'true' : 'false');
      apply();
    });
  }

  function onSearch() { state.q = searchEl.value.trim().toLowerCase(); apply(); }
  if (searchEl) { searchEl.addEventListener('input', onSearch); searchEl.addEventListener('search', onSearch); }
  if (catSel) catSel.addEventListener('change', function () { state.cat = catSel.value; apply(); });
  if (sortSel) sortSel.addEventListener('change', function () { state.sort = sortSel.value; apply(); });

  apply();
})();
