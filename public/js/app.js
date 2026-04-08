/**
 * app.js
 * Buku Register Administrasi Desa — Karang Sengon
 * Handles: state global, BOOKS definition, Firebase listeners,
 *          render tabel & card, CRUD rows, switch book/year,
 *          edit info desa, record history
 * Depends: firebase-config.js, lock.js, ui.js, export.js
 *
 * Bug fixes dari index.html lama:
 *  1. Path history konsisten: history/{bookId}/{ri}
 *  2. switchYear: off semua listener lama, bukan hanya db.ref('data')
 *  3. lockedRows direset bersih via BRLock.onYearSwitch()
 *  4. DOMContentLoaded hanya 1 kali (di sini saja)
 */

var BRApp = (function () {
  'use strict';

  function $id(id) { return document.getElementById(id); }

  // ── BOOKS definition ──────────────────────────────────────
  var BOOKS = [
    { id: 'A1', kode: 'A.1', judul: 'BUKU PERATURAN DESA', cols: [
      { k: 'no', l: 'NO', w: '5%', ro: true },
      { k: 'noDitetapkan',  l: 'NOMOR DITETAPKAN', w: '15%' },
      { k: 'tglDitetapkan', l: 'TANGGAL DITETAPKAN', w: '14%' },
      { k: 'tentang',       l: 'TENTANG', w: '300px' },
      { k: 'noDiundangkan', l: 'NOMOR DIUNDANGKAN DALAM LEMBARAN DESA', w: '13%' },
      { k: 'tglDiundangkan',l: 'TANGGAL DIUNDANGKAN DALAM LEMBARAN DESA', w: '13%' },
      { k: 'ket',           l: 'KET.', w: '7%' }
    ]},
    { id: 'A2', kode: 'A.2', judul: 'BUKU PERATURAN KEPALA DESA', cols: [
      { k: 'no', l: 'NO', w: '5%', ro: true },
      { k: 'noDitetapkan',  l: 'NOMOR DITETAPKAN', w: '15%' },
      { k: 'tglDitetapkan', l: 'TANGGAL DITETAPKAN', w: '14%' },
      { k: 'tentang',       l: 'TENTANG', w: '300px' },
      { k: 'noDiundangkan', l: 'NOMOR DIUNDANGKAN DALAM BERITA DESA', w: '13%' },
      { k: 'tglDiundangkan',l: 'TANGGAL DIUNDANGKAN DALAM BERITA DESA', w: '13%' },
      { k: 'ket',           l: 'KET.', w: '7%' }
    ]},
    { id: 'A3', kode: 'A.3', judul: 'BUKU PERATURAN BERSAMA KEPALA DESA', cols: [
      { k: 'no', l: 'NO', w: '5%', ro: true },
      { k: 'noDitetapkan',  l: 'NOMOR DITETAPKAN', w: '15%' },
      { k: 'tglDitetapkan', l: 'TANGGAL DITETAPKAN', w: '14%' },
      { k: 'tentang',       l: 'TENTANG', w: '300px' },
      { k: 'noDiundangkan', l: 'NOMOR DIUNDANGKAN DALAM BERITA DESA', w: '13%' },
      { k: 'tglDiundangkan',l: 'TANGGAL DIUNDANGKAN DALAM BERITA DESA', w: '13%' },
      { k: 'ket',           l: 'KET.', w: '7%' }
    ]},
    { id: 'A4', kode: 'A.4', judul: 'BUKU KEPUTUSAN KEPALA DESA', cols: [
      { k: 'no', l: 'NO', w: '8%', ro: true },
      { k: 'noDitetapkan',  l: 'NOMOR DITETAPKAN', w: '15%' },
      { k: 'tglDitetapkan', l: 'TANGGAL DITETAPKAN', w: '14%' },
      { k: 'tentang',       l: 'TENTANG', w: '300px' },
      { k: 'ket',           l: 'KET.', w: '7%' }
    ]},
    { id: 'A5', kode: 'A.5', judul: 'BUKU AGENDA SURAT MASUK', group: 'SURAT MASUK', cols: [
      { k: 'no',       l: 'NO', w: '8%', ro: true },
      { k: 'nomor',    l: 'NOMOR', w: '16%' },
      { k: 'tanggal',  l: 'TANGGAL', w: '16%' },
      { k: 'pengirim', l: 'PENGIRIM', w: '20%' },
      { k: 'uraian',   l: 'URAIAN', w: '300px' },
      { k: 'ket',      l: 'KET.', w: '7%' }
    ]},
    { id: 'A6', kode: 'A.6', judul: 'BUKU AGENDA SURAT KELUAR', group: 'SURAT KELUAR', cols: [
      { k: 'no',      l: 'NO', w: '8%', ro: true },
      { k: 'nomor',   l: 'NOMOR', w: '16%' },
      { k: 'tanggal', l: 'TANGGAL', w: '16%' },
      { k: 'kepada',  l: 'KEPADA', w: '20%' },
      { k: 'uraian',  l: 'URAIAN', w: '300px' },
      { k: 'ket',     l: 'KET.', w: '7%' }
    ]}
  ];

  var YEARS = ['2021','2022','2023','2024','2025','2026','2027','2028','2029'];

  // ── State ─────────────────────────────────────────────────
  var myUsername  = 'Perangkat Desa';
  var activeBook  = 'A1';
  var activeYear  = String(new Date().getFullYear());
  var isWriting   = false;
  var currentView = 'table'; // 'table' | 'card'
  var dbt         = {};      // debounce timers

  var desaInfo = {
    desa: '...', kecamatan: '...', kabupaten: '...', provinsi: '...', tahun: String(new Date().getFullYear())
  };

  var tableData = {};
  function _resetTableData() {
    BOOKS.forEach(function (b) {
      tableData[b.id] = Array.from({ length: 10 }, function (_, i) { return { no: String(i + 1) }; });
    });
  }
  _resetTableData();

  // ── Firebase listeners ────────────────────────────────────
  // Refs yang perlu di-off saat switchYear
  var _dataListenerRefs = [];

  function _clearDataListeners() {
    _dataListenerRefs.forEach(function (ref) { ref.off(); });
    _dataListenerRefs = [];
  }

  function setupListeners() {
    // desaInfo — global, tidak perlu di-off saat switchYear
    db.ref('desaInfo').on('value', function (snap) {
      var v = snap.val();
      if (v && !isWriting) { Object.assign(desaInfo, v); BRUI.renderHeader(); BRUI.renderFooter(); }
    });

    _attachYearListeners(activeYear);
  }

  function _attachYearListeners(year) {
    _clearDataListeners();

    // tableData per buku
    BOOKS.forEach(function (book) {
      var ref = db.ref('data/' + year + '/tableData/' + book.id);
      ref.on('value', function (snap) {
        var v = snap.val();
        if (isWriting) return;
        if (v) {
          tableData[book.id] = Array.isArray(v) ? v : Object.values(v);
        } else {
          tableData[book.id] = Array.from({ length: 10 }, function (_, i) { return { no: String(i + 1) }; });
        }
        if (book.id === activeBook) _softUpdate(book.id);
      });
      _dataListenerRefs.push(ref);
    });

    // lockedRows — delegasi ke BRLock
    BRLock.attachLockedRowsListener(year);
  }

  // ── Soft update (update textarea tanpa re-render penuh) ───
  function _softUpdate(bookId) {
    var rows = tableData[bookId];
    var book = BOOKS.find(function (b) { return b.id === bookId; });
    rows.forEach(function (row, ri) {
      book.cols.forEach(function (col) {
        if (col.ro) return;
        var ta = $id('c_' + ri + '_' + col.k);
        if (ta && document.activeElement !== ta) {
          var nv = row[col.k] || '';
          if (ta.value !== nv) {
            ta.value = nv;
            ta.parentElement.classList.add('cell-updated');
            setTimeout(function () { ta.parentElement.classList.remove('cell-updated'); }, 2000);
          }
        }
      });
    });
  }

  // ── updateCell (dengan debounce + history) ────────────────
  function updateCell(bookId, ri, key, val) {
    var oldVal = (tableData[bookId][ri][key] || '');
    tableData[bookId][ri][key] = val;
    var tk = bookId + '_' + ri + '_' + key;
    clearTimeout(dbt[tk]);
    dbt[tk] = setTimeout(function () {
      BRUI.setSyncInfo('⏫ Menyimpan...', true);
      isWriting = true;
      _recordHistory(bookId, ri, key, oldVal, val);
      db.ref('data/' + activeYear + '/tableData/' + bookId + '/' + ri)
        .set(tableData[bookId][ri])
        .then(function ()  { BRUI.setSyncInfo('✅ Tersync', false); isWriting = false; })
        .catch(function (e){ BRUI.setSyncInfo('❌ ' + e.message, false); isWriting = false; });
    }, 600);
  }

  // ── Record history ────────────────────────────────────────
  // Bug fix: path konsisten → history/{bookId}/{ri}/{pushId}
  function _recordHistory(bookId, ri, key, oldVal, newVal) {
    if (oldVal === newVal || newVal === '') return;
    var book = BOOKS.find(function (b) { return b.id === bookId; });
    var col  = book ? book.cols.find(function (c) { return c.k === key; }) : null;
    var entry = {
      user    : myUsername,
      bookId  : bookId,
      ri      : ri,
      key     : key,
      colLabel: col ? col.l : key,
      newVal  : newVal,
      ts      : Date.now()
    };
    var ref = db.ref('history/' + bookId + '/' + ri);
    ref.push(entry);
    // Batasi max 50 per baris
    ref.once('value', function (snap) {
      var all = snap.val();
      if (!all) return;
      var keys = Object.keys(all);
      if (keys.length > 50) {
        keys.slice(0, keys.length - 50).forEach(function (k) { ref.child(k).remove(); });
      }
    });
  }

  // ── RENDER BOOK ───────────────────────────────────────────
  function renderBook() {
    var view = currentView || BRUI.getCurrentView();
    if (view === 'card') {
      _renderCardView();
    } else {
      _renderTableView();
    }
  }

  // ── TABLE VIEW ────────────────────────────────────────────
  function _renderTableView() {
    var book  = BOOKS.find(function (b) { return b.id === activeBook; });
    var rows  = tableData[activeBook];
    var sheetLocked = BRLock.isSheetLocked(activeBook);

    // Build thead
    var thead = '';
    if (book.group) {
      var mid = book.cols.filter(function (c) { return c.k !== 'no' && c.k !== 'ket'; });
      thead =
        '<thead><tr>' +
        '<th rowspan="3" style="width:8%">NO</th>' +
        '<th colspan="' + mid.length + '">' + book.group + '</th>' +
        '<th rowspan="3" style="width:10%">KET.</th>' +
        '<th rowspan="3" style="width:28px" title="Kunci Baris">🔒</th>' +
        '<th rowspan="3" style="width:32px">📋</th>' +
        '<th rowspan="3" style="width:28px"></th>' +
        '</tr><tr>' +
        mid.map(function (c) { return '<th style="min-width:' + c.w + '">' + c.l + '</th>'; }).join('') +
        '</tr><tr>' +
        mid.map(function (_, i) { return '<th class="num-row">' + (i + 2) + '</th>'; }).join('') +
        '</tr></thead>';
    } else {
      thead =
        '<thead><tr>' +
        book.cols.map(function (c) { return '<th style="min-width:' + c.w + '">' + c.l + '</th>'; }).join('') +
        '<th style="width:28px" title="Kunci Baris">🔒</th>' +
        '<th style="width:32px" title="Riwayat">📋</th>' +
        '<th style="width:28px"></th>' +
        '</tr><tr>' +
        book.cols.map(function (_, i) { return '<th class="num-row">' + (i + 1) + '</th>'; }).join('') +
        '<th class="num-row"></th><th class="num-row"></th><th class="num-row"></th>' +
        '</tr></thead>';
    }

    // Build tbody
    var tbody = rows.map(function (row, ri) {
      return '<tr id="row_' + ri + '">' +
        book.cols.map(function (col) {
          if (col.ro) return '<td class="td-no">' + (row.no || ri + 1) + '</td>';
          return '<td><textarea id="c_' + ri + '_' + col.k + '" data-book="' + activeBook + '" data-ri="' + ri + '" data-key="' + col.k + '">' + (row[col.k] || '') + '</textarea></td>';
        }).join('') +
        '<td class="td-lock"><button class="btn-lock" data-book="' + activeBook + '" data-ri="' + ri + '" title="Kunci baris">🔓</button></td>' +
        '<td class="td-del" style="width:32px;text-align:center;vertical-align:middle;"><button class="btn-hist" data-book="' + activeBook + '" data-ri="' + ri + '">📋</button></td>' +
        '<td class="td-del"><button class="btn-del" data-ri="' + ri + '" title="Hapus baris">×</button></td>' +
      '</tr>';
    }).join('');

    var mainContent = $id('mainContent');
    mainContent.innerHTML =
      '<div class="book-header">' +
        '<span class="book-badge">' + book.kode + '</span>' +
        '<span class="book-title">' + book.judul + '</span>' +
      '</div>' +
      '<p class="hint-box">💡 Ketik di sel mana saja — tersync otomatis ke semua perangkat dalam ~1 detik.</p>' +
      '<div class="tbl-wrap"><table>' + thead + '<tbody id="tBody">' + tbody + '</tbody></table></div>' +
      '<button class="btn-add-row" id="btnAddRow">+ Tambah Baris</button>';

    // Attach events
    mainContent.querySelectorAll('textarea').forEach(function (ta) {
      if (sheetLocked) { ta.readOnly = true; ta.style.cursor = 'not-allowed'; }
      ta.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = this.scrollHeight + 'px';
      });
      ta.addEventListener('change', function () {
        var book_  = this.dataset.book;
        var ri_    = parseInt(this.dataset.ri);
        var key_   = this.dataset.key;
        if (BRLock.isSheetLocked(book_)) {
          this.value = tableData[book_][ri_][key_] || '';
          BRUI.showToast('🔒 Buku ini terkunci! Klik "Masukkan PIN" untuk membuka.');
          return;
        }
        if (BRLock.isRowLocked(book_, ri_)) {
          this.value = tableData[book_][ri_][key_] || '';
          BRUI.showToast('🔒 Baris ini terkunci! Klik 🔒 di ujung baris untuk membuka.');
          return;
        }
        updateCell(book_, ri_, key_, this.value);
      });
      ta.addEventListener('keydown', function (e) {
        if (BRLock.isSheetLocked(this.dataset.book)) {
          e.preventDefault();
          BRUI.showToast('🔒 Buku ini terkunci!');
          return;
        }
        if (BRLock.isRowLocked(this.dataset.book, parseInt(this.dataset.ri))) {
          e.preventDefault();
          BRUI.showToast('🔒 Baris ini terkunci!');
        }
      });
    });

    mainContent.querySelectorAll('.btn-del').forEach(function (btn) {
      btn.addEventListener('click', function () { deleteRow(parseInt(this.dataset.ri)); });
    });
    mainContent.querySelectorAll('.btn-hist').forEach(function (btn) {
      btn.addEventListener('click', function () {
        BRUI.showRowHistory(this.dataset.book, parseInt(this.dataset.ri));
      });
    });
    mainContent.querySelectorAll('.btn-lock').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        BRLock.toggleRowLock(this.dataset.book, parseInt(this.dataset.ri));
      });
    });

    $id('btnAddRow').addEventListener('click', addRow);
    BRLock.applyAllRowLocks();
  }

  // ── CARD VIEW ─────────────────────────────────────────────
  function _renderCardView() {
    var book  = BOOKS.find(function (b) { return b.id === activeBook; });
    var rows  = tableData[activeBook];
    var sheetLocked = BRLock.isSheetLocked(activeBook);

    var editableCols = book.cols.filter(function (c) { return c.k !== 'no'; });

    var cardsHTML = rows.map(function (row, ri) {
      var isLocked = BRLock.isRowLocked(activeBook, ri);
      return '<div class="entry-card' + (isLocked ? ' locked-card' : '') + '" id="card_' + ri + '">' +
        '<div class="card-no">No. ' + (row.no || ri + 1) + '</div>' +
        editableCols.map(function (col) {
          var val = row[col.k] || '';
          return '<div class="card-field">' +
            '<div class="card-field-label">' + col.l + '</div>' +
            '<div class="card-field-val' + (!val ? ' empty' : '') + '">' + (val || '—') + '</div>' +
          '</div>';
        }).join('') +
        '<div class="card-actions">' +
          (!sheetLocked && !isLocked
            ? '<button class="btn-card-edit btn-ripple" data-ri="' + ri + '">✏️ Edit</button>'
            : '<button class="btn-card-edit btn-ripple" data-ri="' + ri + '" disabled style="opacity:.5;cursor:not-allowed">🔒 Terkunci</button>'
          ) +
          '<button class="btn-card-lock btn-ripple" data-book="' + activeBook + '" data-ri="' + ri + '" title="' + (isLocked ? 'Buka kunci' : 'Kunci') + '">' + (isLocked ? '🔒' : '🔓') + '</button>' +
          '<button class="btn-hist btn-ripple" data-book="' + activeBook + '" data-ri="' + ri + '">📋</button>' +
          '<button class="btn-card-del btn-ripple" data-ri="' + ri + '">🗑️</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var mainContent = $id('mainContent');
    mainContent.innerHTML =
      '<div class="book-header">' +
        '<span class="book-badge">' + book.kode + '</span>' +
        '<span class="book-title">' + book.judul + '</span>' +
      '</div>' +
      '<div class="card-view-wrap">' +
        '<div class="card-grid">' + cardsHTML + '</div>' +
      '</div>' +
      '<button class="btn-add-card btn-ripple" id="btnAddRow">+ Tambah Entri</button>';

    // Edit card → buka modal edit sederhana
    mainContent.querySelectorAll('.btn-card-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        _openCardEditModal(parseInt(this.dataset.ri));
      });
    });
    mainContent.querySelectorAll('.btn-card-lock').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        BRLock.toggleRowLock(this.dataset.book, parseInt(this.dataset.ri));
        renderBook(); // re-render card karena tampilan berubah
      });
    });
    mainContent.querySelectorAll('.btn-hist').forEach(function (btn) {
      btn.addEventListener('click', function () {
        BRUI.showRowHistory(this.dataset.book, parseInt(this.dataset.ri));
      });
    });
    mainContent.querySelectorAll('.btn-card-del').forEach(function (btn) {
      btn.addEventListener('click', function () { deleteRow(parseInt(this.dataset.ri)); });
    });
    $id('btnAddRow').addEventListener('click', addRow);
  }

  // ── Card edit modal (inline sederhana) ───────────────────
  function _openCardEditModal(ri) {
    var book = BOOKS.find(function (b) { return b.id === activeBook; });
    var row  = tableData[activeBook][ri];
    var editableCols = book.cols.filter(function (c) { return c.k !== 'no'; });

    var fieldsHTML = editableCols.map(function (col) {
      return '<div class="form-row">' +
        '<label>' + col.l + '</label>' +
        '<input id="cedit_' + col.k + '" value="' + (row[col.k] || '').replace(/"/g, '&quot;') + '">' +
      '</div>';
    }).join('');

    $id('cardEditBody').innerHTML = fieldsHTML;
    $id('cardEditOverlay').classList.add('open');
    $id('cardEditTitle').textContent = '✏️ Edit ' + book.kode + ' Baris ' + (ri + 1);

    $id('btnCardEditSave').onclick = function () {
      editableCols.forEach(function (col) {
        var inp = $id('cedit_' + col.k);
        if (inp) updateCell(activeBook, ri, col.k, inp.value);
      });
      $id('cardEditOverlay').classList.remove('open');
      renderBook();
    };
    $id('btnCardEditCancel').onclick = function () {
      $id('cardEditOverlay').classList.remove('open');
    };
  }

  // ── CRUD ─────────────────────────────────────────────────
  function addRow() {
    var rows = tableData[activeBook];
    rows.push({ no: String(rows.length + 1) });
    isWriting = true;
    db.ref('data/' + activeYear + '/tableData/' + activeBook)
      .set(rows)
      .then(function () { BRUI.setSyncInfo('✅ Baris ditambah', false); isWriting = false; });
    renderBook();
  }

  function deleteRow(idx) {
    if (tableData[activeBook].length <= 1) { alert('Minimal 1 baris!'); return; }
    tableData[activeBook].splice(idx, 1);
    tableData[activeBook].forEach(function (r, i) { r.no = String(i + 1); });
    isWriting = true;
    db.ref('data/' + activeYear + '/tableData/' + activeBook)
      .set(tableData[activeBook])
      .then(function () { BRUI.setSyncInfo('✅ Baris dihapus', false); isWriting = false; });
    renderBook();
  }

  // ── Switch book ───────────────────────────────────────────
  function switchBook(id) {
    activeBook = id;
    BRUI.renderTabs();
    renderBook();
    BRLock.updateLockBar();
  }

  // ── Switch year ───────────────────────────────────────────
  // Bug fix: off semua listener data lama, reset lockedRows via BRLock
  function switchYear(year) {
    if (year === activeYear) return;
    activeYear = year;

    // Reset data lokal
    _resetTableData();

    // Putus semua listener lama (data per tahun)
    _clearDataListeners();

    // Reset lock state dan re-attach lockedRows listener untuk tahun baru
    BRLock.onYearSwitch(year);

    // Attach listener data tahun baru
    _attachYearListeners(year);

    BRUI.renderYearSelect();
    BRUI.renderAll();
  }

  // ── Edit info desa ────────────────────────────────────────
  function openEditInfo() {
    $id('f_desa').value       = desaInfo.desa;
    $id('f_kecamatan').value  = desaInfo.kecamatan;
    $id('f_kabupaten').value  = desaInfo.kabupaten;
    $id('f_provinsi').value   = desaInfo.provinsi;
    $id('f_tahun').value      = desaInfo.tahun;
    $id('modalOverlay').classList.add('open');
  }

  function closeEditInfo() {
    $id('modalOverlay').classList.remove('open');
  }

  function saveInfo() {
    desaInfo = {
      desa       : $id('f_desa').value.trim()      || desaInfo.desa,
      kecamatan  : $id('f_kecamatan').value.trim() || desaInfo.kecamatan,
      kabupaten  : $id('f_kabupaten').value.trim() || desaInfo.kabupaten,
      provinsi   : $id('f_provinsi').value.trim()  || desaInfo.provinsi,
      tahun      : $id('f_tahun').value.trim()     || desaInfo.tahun
    };
    closeEditInfo();
    db.ref('desaInfo').set(desaInfo);
    BRUI.renderAll();
    BRUI.showToast('✅ Info desa tersimpan & tersync');
  }

  // ── Start (dipanggil oleh auth.js setelah login) ──────────
  var _started = false;

  function start(username) {
    _started = true;
    myUsername  = username;
    activeYear  = String(new Date().getFullYear());
    currentView = localStorage.getItem('brView') || 'table';

    // Tampilkan app shell
    $id('appScreen').style.display = 'block';

    // Init modules
    BRUI.init(myUsername);
    BRLock.init();
    BRExport.init();

    // Firebase listeners
    setupListeners();

    // Render awal
    BRUI.renderAll();

    // Bind edit info modal
    $id('modalOverlay').addEventListener('click', function (e) {
      if (e.target === this) closeEditInfo();
    });
  }

  // ── Public API ────────────────────────────────────────────
  return {
    start          : start,
    renderBook     : renderBook,
    switchBook     : switchBook,
    switchYear     : switchYear,
    addRow         : addRow,
    deleteRow      : deleteRow,
    openEditInfo   : openEditInfo,
    closeEditInfo  : closeEditInfo,
    saveInfo       : saveInfo,
    updateCell     : updateCell,
    setIsWriting   : function (v) { isWriting = v; },
    setCurrentView : function (v) { currentView = v; },
    // Getters
    getBOOKS       : function () { return BOOKS; },
    getYEARS       : function () { return YEARS; },
    getActiveBook  : function () { return activeBook; },
    getActiveYear  : function () { return activeYear; },
    getActiveBookDef: function () { return BOOKS.find(function (b) { return b.id === activeBook; }); },
    getTableData   : function () { return tableData; },
    getDesaInfo    : function () { return desaInfo; },
    get _started()  { return _started; }
  };

})();

// === AUTO RELOAD JIKA ADA UPDATE SERVICE WORKER ===
if ('serviceWorker' in navigator) {

  navigator.serviceWorker.addEventListener('message', function (event) {
    if (event.data && event.data.type === 'RELOAD_PAGE') {
      console.log('🔥 Update detected → reload');
      window.location.reload();
    }
  });

  navigator.serviceWorker.register('/sw.js').then(function (reg) {

    // cek kalau ada update SW baru
    reg.onupdatefound = function () {
      const newWorker = reg.installing;

      newWorker.onstatechange = function () {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          
          console.log('🔥 New version ready');

          // kirim pesan ke client supaya reload
          navigator.serviceWorker.controller.postMessage({
            type: 'RELOAD_PAGE'
          });

        }
      };
    };

  });

}