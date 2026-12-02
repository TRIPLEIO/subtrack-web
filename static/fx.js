(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HIDE = 'position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;';
  var FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var DOW = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  function svg(path, size, cls) {
    return '<svg class="icon ' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  var CHEV = svg('<path d="m6 9 6 6 6-6"/>', 16, 'cs__chev');
  var CHECK = svg('<path d="M20 6 9 17l-5-5"/>', 15);
  var CAL = svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', 17, 'dp__cal');
  var PREV = svg('<path d="m15 18-6-6 6-6"/>', 18);
  var NEXT = svg('<path d="m9 18 6-6-6-6"/>', 18);

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function rupiah(n) { return 'Rp ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function el(tag, cls) { var e = document.createElement(tag); e.className = cls; return e; }

  /* ---------- Popup: tutup saat klik di luar / tekan Esc ---------- */
  var widgets = [];
  function closeAll(except) { widgets.forEach(function (w) { if (w !== except) w.close(); }); }
  document.addEventListener('pointerdown', function (e) {
    widgets.forEach(function (w) { if (!w.root.contains(e.target)) w.close(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  function placeUp(root, box, btn) {
    var r = btn.getBoundingClientRect(), need = box.scrollHeight + 16;
    root.classList.toggle('is-up', window.innerHeight - r.bottom < need + 90 && r.top > need);
  }

  /* ---------- Dropdown kustom (menggantikan <select> bawaan browser) ---------- */
  function enhanceSelect(sel) {
    var root = el('div', 'cs' + (sel.closest('.filters') ? ' cs--pill' : ''));
    sel.parentNode.insertBefore(root, sel);
    root.appendChild(sel);
    sel.style.cssText = HIDE;
    sel.tabIndex = -1;

    var btn = el('button', 'cs__btn');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    var ul = el('ul', 'cs__list');
    ul.setAttribute('role', 'listbox');
    root.appendChild(btn);
    root.appendChild(ul);

    var active = 0, skipClick = false;

    function sync() {
      var o = sel.options[sel.selectedIndex];
      btn.innerHTML = '<span class="cs__label"></span>' + CHEV;
      btn.firstChild.textContent = o ? (o.getAttribute('data-short') || o.textContent) : '';
      Array.prototype.forEach.call(ul.children, function (li, i) {
        li.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false');
      });
    }
    function build() {
      ul.innerHTML = '';
      Array.prototype.forEach.call(sel.options, function (o, i) {
        var li = el('li', 'cs__opt');
        li.setAttribute('role', 'option');
        li.setAttribute('data-i', i);
        li.innerHTML = '<span></span>' + CHECK;
        li.firstChild.textContent = o.textContent;
        ul.appendChild(li);
      });
      sync();
    }
    function mark() {
      Array.prototype.forEach.call(ul.children, function (li, i) { li.classList.toggle('is-active', i === active); });
    }
    function close() { root.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
    var api = { root: root, close: close };
    function open() {
      closeAll(api);
      placeUp(root, ul, btn);
      active = Math.max(sel.selectedIndex, 0);
      mark();
      root.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
    }
    function pick(i) {
      if (i !== sel.selectedIndex) {
        sel.selectedIndex = i;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      sync();
      close();
      btn.focus();
    }

    btn.addEventListener('click', function () {
      if (skipClick) { skipClick = false; return; }
      root.classList.contains('is-open') ? close() : open();
    });
    btn.addEventListener('keydown', function (e) {
      var isOpen = root.classList.contains('is-open'), n = sel.options.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) return open();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        mark();
      } else if ((e.key === 'Enter' || e.key === ' ') && isOpen) {
        e.preventDefault();
        skipClick = true;
        pick(active);
      }
    });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ') skipClick = false; });
    ul.addEventListener('click', function (e) {
      var li = e.target.closest('.cs__opt');
      if (li) pick(+li.getAttribute('data-i'));
    });
    sel.addEventListener('change', sync);
    sel.addEventListener('focus', function () { btn.focus(); });
    build();
    widgets.push(api);
  }

  /* ---------- Kalender kustom (menggantikan <input type="date">) ---------- */
  function enhanceDate(inp) {
    var root = el('div', 'dp');
    inp.parentNode.insertBefore(root, inp);
    root.appendChild(inp);
    inp.style.cssText = HIDE;
    inp.tabIndex = -1;

    var btn = el('button', 'dp__btn');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    var pop = el('div', 'dp__pop');
    pop.setAttribute('role', 'dialog');
    root.appendChild(btn);
    root.appendChild(pop);

    var view = new Date();

    function label() {
      var d = parse(inp.value);
      btn.innerHTML = '<span class="dp__label"></span>' + CAL;
      btn.firstChild.textContent = d ? d.getDate() + ' ' + FULL[d.getMonth()] + ' ' + d.getFullYear() : 'Pilih tanggal';
    }
    function render() {
      var y = view.getFullYear(), m = view.getMonth(), sel = parse(inp.value), t = new Date();
      t = new Date(t.getFullYear(), t.getMonth(), t.getDate());
      var offset = (new Date(y, m, 1).getDay() + 6) % 7; // minggu mulai Senin
      var html = '<div class="dp__head"><button type="button" class="dp__nav" data-nav="-1" aria-label="Bulan sebelumnya">' + PREV + '</button>' +
        '<span>' + FULL[m] + ' ' + y + '</span>' +
        '<button type="button" class="dp__nav" data-nav="1" aria-label="Bulan berikutnya">' + NEXT + '</button></div><div class="dp__grid">';
      DOW.forEach(function (d) { html += '<span class="dp__dow">' + d + '</span>'; });
      for (var i = 0; i < 42; i++) {
        var d = new Date(y, m, 1 - offset + i);
        var cls = 'dp__day' + (d.getMonth() !== m ? ' is-out' : '') + (+d === +t ? ' is-today' : '') + (sel && +d === +sel ? ' is-sel' : '');
        html += '<button type="button" class="' + cls + '" data-d="' + iso(d) + '">' + d.getDate() + '</button>';
      }
      pop.innerHTML = html + '</div><div class="dp__foot"><button type="button" class="dp__link" data-today="1">Hari ini</button></div>';
    }
    function setValue(v) {
      inp.value = v;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      label();
    }
    function close() { root.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
    var api = { root: root, close: close };
    function open() {
      closeAll(api);
      var s = parse(inp.value) || new Date();
      view = new Date(s.getFullYear(), s.getMonth(), 1);
      render();
      placeUp(root, pop, btn);
      root.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
    }

    btn.addEventListener('click', function () { root.classList.contains('is-open') ? close() : open(); });
    pop.addEventListener('click', function (e) {
      var nav = e.target.closest('[data-nav]'), day = e.target.closest('[data-d]'), td = e.target.closest('[data-today]');
      if (nav) { view = new Date(view.getFullYear(), view.getMonth() + (+nav.getAttribute('data-nav')), 1); render(); }
      else if (day) { setValue(day.getAttribute('data-d')); close(); btn.focus(); }
      else if (td) { setValue(iso(new Date())); close(); btn.focus(); }
    });
    inp.addEventListener('focus', function () { btn.focus(); });
    label();
    widgets.push(api);
  }

  Array.prototype.forEach.call(document.querySelectorAll('select'), enhanceSelect);
  Array.prototype.forEach.call(document.querySelectorAll('input[type="date"]'), enhanceDate);

  /* ---------- Jendela konfirmasi & notifikasi (menggantikan alert/confirm bawaan browser) ---------- */
  window.stConfirmReady = true;
  var TRASH = '<path d="M3 6h18"/><path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>';
  var ALERT = '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>';
  var OKICON = '<path d="M20 6 9 17l-5-5"/>';

  function confirmDialog(o) {
    return new Promise(function (resolve) {
      var last = document.activeElement;
      var root = el('div', 'modal');
      root.innerHTML = '<div class="modal__card" role="alertdialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-text">' +
        '<div class="modal__icon">' + svg(TRASH, 26) + '</div><h2 id="modal-title" class="modal__title"></h2><p id="modal-text" class="modal__text"></p>' +
        '<div class="modal__actions"><button type="button" class="btn btn--secondary" data-r="0"></button>' +
        '<button type="button" class="btn btn--danger" data-r="1"></button></div></div>';
      root.querySelector('.modal__title').textContent = o.title || 'Yakin?';
      root.querySelector('.modal__text').textContent = o.text || '';
      var btns = root.querySelectorAll('button');
      btns[0].textContent = o.cancel || 'Batal';
      btns[1].textContent = o.ok || 'Ya, lanjut';
      document.body.appendChild(root);
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(function () { root.classList.add('is-open'); btns[0].focus(); }); // fokus awal di "Batal" (lebih aman)
      function close(result) {
        document.removeEventListener('keydown', onKey, true);
        root.classList.remove('is-open');
        document.body.style.overflow = '';
        setTimeout(function () { root.remove(); }, 220);
        if (last && last.focus) last.focus();
        resolve(result);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
        else if (e.key === 'Tab') {
          e.preventDefault();
          var i = Array.prototype.indexOf.call(btns, document.activeElement);
          btns[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus();
        }
      }
      document.addEventListener('keydown', onKey, true);
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]');
        if (b) close(b.getAttribute('data-r') === '1');
        else if (e.target === root) close(false);
      });
    });
  }

  var toastWrap = null;
  function toast(msg, type) {
    if (!toastWrap) {
      toastWrap = el('div', 'toast-wrap');
      toastWrap.setAttribute('role', 'status');
      toastWrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastWrap);
    }
    var t = el('div', 'toast' + (type === 'error' ? ' toast--error' : ''));
    t.innerHTML = svg(type === 'error' ? ALERT : OKICON, 16) + '<span></span>';
    t.lastChild.textContent = msg;
    toastWrap.appendChild(t);
    setTimeout(function () { t.classList.add('is-leaving'); setTimeout(function () { t.remove(); }, 260); }, 2800);
  }
  // Notifikasi yang harus muncul setelah pindah halaman (mis. setelah simpan/hapus)
  function queueToast(msg, type) { try { sessionStorage.setItem('subtrack-toast', JSON.stringify({ m: msg, t: type || 'ok' })); } catch (e) { /* abaikan */ } }
  try {
    var queued = sessionStorage.getItem('subtrack-toast');
    if (queued) {
      sessionStorage.removeItem('subtrack-toast');
      var q = JSON.parse(queued);
      setTimeout(function () { toast(q.m, q.t); }, 300);
    }
  } catch (e) { /* abaikan */ }

  // Hapus langganan: tanya dulu lewat jendela kustom, lalu kartu meluncur keluar
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f.hasAttribute || !f.hasAttribute('data-confirm') || f._confirmed) return;
    e.preventDefault();
    confirmDialog({
      title: f.getAttribute('data-confirm-title'),
      text: f.getAttribute('data-confirm-text') || f.getAttribute('data-confirm'),
      ok: f.getAttribute('data-confirm-ok')
    }).then(function (yes) {
      if (!yes) return;
      f._confirmed = true;
      queueToast('Langganan dihapus');
      var card = f.closest('.card');
      if (card && !reduce) { card.classList.add('is-leaving'); setTimeout(function () { f.submit(); }, 280); }
      else f.submit();
    });
  });

  // Form tambah/edit: pesan kolom wajib dalam bahasa Indonesia (menggantikan balon bawaan browser)
  var theForm = document.querySelector('form.form');
  if (theForm) {
    theForm.noValidate = true;
    var MSG = { name: 'Nama layanan belum diisi', price_display: 'Harga belum diisi' };
    theForm.addEventListener('submit', function (e) {
      var bad = null;
      Array.prototype.some.call(theForm.elements, function (x) {
        if (x.willValidate && !x.checkValidity()) { bad = x; return true; }
        return false;
      });
      if (!bad && !e.defaultPrevented) {
        queueToast((theForm.getAttribute('action') || '').indexOf('/edit/') !== -1 ? 'Langganan diperbarui' : 'Langganan ditambahkan');
        return;
      }
      e.preventDefault();
      var field = bad || document.getElementById('price_display');   // e.defaultPrevented tanpa 'bad' = harga tidak valid
      (field.closest('.money__box') || field).classList.add('is-invalid');
      field.focus();
      toast(MSG[field.id] || 'Lengkapi kolom yang wajib diisi', 'error');
    });
    theForm.addEventListener('input', function (e) {
      e.target.classList.remove('is-invalid');
      var box = e.target.closest('.money__box');
      if (box) box.classList.remove('is-invalid');
    });
  }

  /* ---------- Animasi ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.card'), function (card, i) {
    card.style.setProperty('--i', Math.min(i, 8));
  });

  if (reduce) return;

  // Animasi masuk hanya sekali saat halaman dibuka (supaya filter/pencarian tidak berkedip)
  document.body.classList.add('intro');
  setTimeout(function () { document.body.classList.remove('intro'); }, 1500);

  // Tombol: riak air saat ditekan
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn');
    if (!b) return;
    var r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
    var dot = el('span', 'ripple');
    dot.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px';
    b.appendChild(dot);
    dot.addEventListener('animationend', function () { dot.remove(); });
  });

  // Angka total "naik" dari 0 saat halaman dibuka
  ['total-monthly', 'total-yearly'].forEach(function (id) {
    var node = document.getElementById(id);
    if (!node) return;
    var target = parseInt(node.textContent.replace(/\D/g, ''), 10);
    if (!target) return;
    var start = null;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / 800, 1);
      node.textContent = rupiah(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step); else node.textContent = rupiah(target);
    }
    node.textContent = rupiah(0);
    requestAnimationFrame(step);
  });

  // Kilau di kartu ringkasan mengikuti jari / kursor
  var summary = document.querySelector('.summary');
  if (summary) {
    var raf = 0;
    summary.addEventListener('pointermove', function (e) {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        var r = summary.getBoundingClientRect();
        summary.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
        summary.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
        raf = 0;
      });
    });
  }
})();
