/*
 * script.js — Search, filter & sort di browser (Anggota 3 / Inisial M).
 *
 * Data setiap kartu dibaca dari atribut HTML yang diisi oleh Flask + reminder.py:
 *   data-name, data-category, data-cycle, data-monthly, data-days, data-due
 *
 * Fitur:
 *   1. Pencarian real-time berdasarkan nama / kategori langganan
 *   2. Filter siklus (Semua / Bulanan / Tahunan), kategori, dan "Jatuh Tempo ≤ 3 Hari"
 *   3. Urutkan: jatuh tempo terdekat, biaya termahal/termurah, nama A–Z
 */
(function () {
  'use strict';

  var list = document.getElementById('sub-list');
  if (!list) return; // halaman form / daftar kosong: tidak ada yang perlu difilter

  var cards = Array.prototype.slice.call(list.querySelectorAll('.card'));

  var searchEl = document.getElementById('search');
  var categoryEl = document.getElementById('category-filter');
  var sortEl = document.getElementById('sort-by');
  var sortLabelEl = document.getElementById('sort-label');
  var dueChip = document.getElementById('due-chip');
  var cycleChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter]'));
  var noResults = document.getElementById('no-results');

  var SORT_LABELS = {
    'due': 'Terdekat dulu',
    'price-desc': 'Termahal dulu',
    'price-asc': 'Termurah dulu',
    'name': 'A–Z'
  };

  // Status filter yang sedang aktif
  var state = { q: '', cycle: 'all', category: 'all', dueOnly: false, sort: 'due' };

  /* ---------- Membaca data dari kartu ---------- */

  function getText(card, attr) {
    return (card.getAttribute(attr) || '').toLowerCase();
  }

  function getNumber(card, attr, fallback) {
    var raw = card.getAttribute(attr);
    var n = parseFloat(raw);
    return (raw === null || raw === '' || isNaN(n)) ? fallback : n;
  }

  function isYearly(card) {
    return /tahun|year|annual/.test(getText(card, 'data-cycle'));
  }

  /* ---------- 1 & 2. Search + filter ---------- */

  function matches(card) {
    if (state.cycle === 'monthly' && isYearly(card)) return false;
    if (state.cycle === 'yearly' && !isYearly(card)) return false;
    if (state.category !== 'all' && getText(card, 'data-category') !== state.category) return false;
    if (state.dueOnly && card.getAttribute('data-due') !== 'true') return false;
    if (state.q) {
      var hay = getText(card, 'data-name') + ' ' + getText(card, 'data-category');
      if (hay.indexOf(state.q) === -1) return false;
    }
    return true;
  }

  /* ---------- 3. Sort ---------- */

  function compare(a, b) {
    switch (state.sort) {
      case 'price-desc':
        return getNumber(b, 'data-monthly', 0) - getNumber(a, 'data-monthly', 0);
      case 'price-asc':
        return getNumber(a, 'data-monthly', 0) - getNumber(b, 'data-monthly', 0);
      case 'name':
        return getText(a, 'data-name').localeCompare(getText(b, 'data-name'), 'id');
      default: // 'due': tanggal tidak valid ditaruh paling bawah
        return getNumber(a, 'data-days', Infinity) - getNumber(b, 'data-days', Infinity);
    }
  }

  /* ---------- Terapkan semuanya ke halaman ---------- */

  function render() {
    var sorted = cards.slice().sort(compare);
    var visible = 0;

    sorted.forEach(function (card) {
      list.appendChild(card); // appendChild memindahkan kartu sesuai urutan baru
      var ok = matches(card);
      card.hidden = !ok;
      if (ok) visible++;
    });

    if (noResults) noResults.hidden = visible !== 0;
    if (sortLabelEl) sortLabelEl.textContent = SORT_LABELS[state.sort] || '';
  }

  /* ---------- Event listener ---------- */

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      state.q = searchEl.value.trim().toLowerCase();
      render();
    });
  }

  cycleChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.cycle = chip.getAttribute('data-filter');
      cycleChips.forEach(function (c) {
        var active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      render();
    });
  });

  if (dueChip) {
    dueChip.addEventListener('click', function () {
      state.dueOnly = !state.dueOnly;
      dueChip.classList.toggle('is-active', state.dueOnly);
      dueChip.setAttribute('aria-pressed', state.dueOnly ? 'true' : 'false');
      render();
    });
  }

  if (categoryEl) {
    categoryEl.addEventListener('change', function () {
      state.category = categoryEl.value;
      render();
    });
  }

  if (sortEl) {
    sortEl.addEventListener('change', function () {
      state.sort = sortEl.value;
      render();
    });
  }

  render();
})();
