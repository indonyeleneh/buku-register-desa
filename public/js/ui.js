/**
 * ui.js
 * Buku Register Administrasi Desa — Karang Sengon
 * Handles: render tabs, sidebar, theme, toast, presence, history, dropdown
 * Changes:
 *   - Header tidak tampilkan TA
 *   - "perangkat online" → "user online"
 *   - Settings dropdown fix stopPropagation
 */

var BRUI = (function () {
  'use strict';

  function $id(id) { return document.getElementById(id); }

  function escStr(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Toast ─────────────────────────────────────────────────
  function showToast(msg) {
    var t = $id('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('show'); }, 3000);
  }

  // ── Sync info bar ─────────────────────────────────────────
  function setSyncInfo(msg, syncing) {
    var el = $id('syncInfo');
    if (!el) return;
    el.textContent = msg;
    el.className   = 'sync-info' + (syncing ? ' syncing' : '');
    if (!syncing) {
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.textContent = ''; }, 3000);
    }
  }

  // ── Render tabs (sidebar items A.1–A.6) ──────────────────
  function renderTabs() {
    var tabsEl = $id('sidebarNav');
    if (!tabsEl) return;
    var BOOKS      = BRApp.getBOOKS();
    var activeBook = BRApp.getActiveBook();

    var oldItems = tabsEl.querySelectorAll('.sidebar-item[data-id]');
    oldItems.forEach(function (el) { el.remove(); });

    var insertBefore = tabsEl.querySelector('.sidebar-books-end');

    BOOKS.forEach(function (b) {
      var globalLocked = BRLock.isGlobalLocked();
      var isLockable   = BRLock.LOCKED_BOOKS.includes(b.id);
      var lockIcon     = isLockable ? (globalLocked ? '🔒' : '🔓') : '';

      var item = document.createElement('div');
      item.className = 'sidebar-item' + (b.id === activeBook ? ' active' : '');
      item.dataset.id = b.id;
      item.innerHTML =
        '<span class="sidebar-item-icon">📋</span>' +
        '<span class="sidebar-item-label">' +
          '<span style="font-weight:800;font-size:11px;">' + b.kode + '</span>' +
          ' <span style="font-size:10.5px;opacity:.85;">' + b.judul + '</span>' +
        '</span>' +
        (lockIcon ? '<span class="sidebar-lock-badge">' + lockIcon + '</span>' : '');

      item.addEventListener('click', function () {
        BRApp.switchBook(this.dataset.id);
      });

      if (insertBefore) tabsEl.insertBefore(item, insertBefore);
      else              tabsEl.appendChild(item);
    });
  }

  // ── Render header (tanpa TA) ──────────────────────────────
  function renderHeader() {
    var d  = BRApp.getDesaInfo();
    var t  = $id('headerBarTitle');
    var s  = $id('headerBarSub');
    if (t) t.textContent = 'Desa ' + d.desa;
    if (s) s.textContent = 'Kecamatan ' + d.kecamatan + '  Kabupaten ' + d.kabupaten;
  }

  // ── Render footer ─────────────────────────────────────────
  function renderFooter() {
    var d  = BRApp.getDesaInfo();
    var el = $id('footer');
    if (el) el.textContent = 'Desa ' + d.desa + ' · Kec. ' + d.kecamatan + ' · Kab. ' + d.kabupaten + ' · Buku Register Administrasi Desa';
  }

  // ── renderAll ─────────────────────────────────────────────
  function renderAll() {
    renderHeader();
    renderTabs();
    BRApp.renderBook();
    renderFooter();
    BRLock.updateLockBar();
  }

  // ── Theme toggle ──────────────────────────────────────────
  function initTheme() {
    var saved = localStorage.getItem('brTheme') || 'dark';
    _applyTheme(saved);
  }

  function _applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('brTheme', theme);
    // Sidebar icon
    var icon = $id('themeIcon');
    if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    var label = $id('themeLabel');
    if (label) label.textContent = theme === 'dark' ? 'Mode Terang' : 'Mode Gelap';
    // Status bar icon
    var iconS = $id('themeIconStatus');
    if (iconS) iconS.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') || 'dark';
    _applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  // ── Sidebar toggle (hamburger mobile) ────────────────────
  function initSidebar() {
    var sidebar   = document.querySelector('.sidebar');
    var overlay   = $id('sidebarOverlay');
    var hamburger = $id('btnHamburger');

    if (hamburger) {
      hamburger.addEventListener('click', function () {
        sidebar.classList.toggle('mobile-open');
        if (overlay) overlay.classList.toggle('show');
      });
    }
    if (overlay) {
      overlay.addEventListener('click', function () {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('show');
      });
    }
  }

  // ── Year select ───────────────────────────────────────────
  function renderYearSelect() {
    var el = $id('yearSelect');
    if (!el) return;
    var YEARS      = BRApp.getYEARS();
    var activeYear = BRApp.getActiveYear();
    el.innerHTML = YEARS.map(function (y) {
      return '<option value="' + y + '"' + (y === activeYear ? ' selected' : '') + '>' + y + '</option>';
    }).join('');
    el.onchange = function () { BRApp.switchYear(this.value); };
  }

  // ── Presence ──────────────────────────────────────────────
  function setupPresence(myUsername) {
    var uid = myUsername.replace(/[^a-zA-Z0-9]/g, '_') + '_' + Date.now();
    var ref = db.ref('presence/' + uid);
    ref.set({ name: myUsername, ts: Date.now() });
    ref.onDisconnect().remove();

    db.ref('presence').on('value', function (snap) {
      var val   = snap.val() || {};
      var users = Object.values(val);

      // Update teks di status bar online pill
      var countText = users.length + ' user online';
      var countS = $id('statusOnlineCount');
      if (countS) countS.textContent = countText;

      // Update panel list
      var list = $id('usersList');
      if (!list) return;

      if (users.length === 0) {
        list.innerHTML = '<div class="user-item"><span style="color:var(--text-muted);font-size:12px">Tidak ada yang online</span></div>';
        return;
      }

      users.sort(function (a, b) {
        if (a.name === myUsername) return -1;
        if (b.name === myUsername) return 1;
        return (b.ts || 0) - (a.ts || 0);
      });

      list.innerHTML = users.map(function (u) {
        var isMe  = u.name === myUsername;
        var waktu = u.ts ? _formatWaktu(u.ts) : '';
        return '<div class="user-item">' +
          '<span class="user-dot"></span>' +
          '<span class="user-name">' + escStr(u.name || 'Tidak dikenal') +
            (isMe ? ' <span style="background:var(--accent-light);color:var(--accent);font-size:9px;padding:1px 6px;border-radius:10px;font-weight:600">Anda</span>' : '') +
          '</span>' +
          '<span class="user-time">' + waktu + '</span>' +
        '</div>';
      }).join('');
    });
  }

  function _formatWaktu(ts) {
    var d  = new Date(ts);
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return 'Sejak ' + hh + ':' + mm;
  }

  // ── History panel ─────────────────────────────────────────
  function showRowHistory(bookId, ri) {
    var BOOKS = BRApp.getBOOKS();
    var book  = BOOKS.find(function (b) { return b.id === bookId; });
    $id('histTitle').textContent = '📋 Riwayat — ' + book.judul + ' Baris No.' + (ri + 1);
    $id('histBody').innerHTML    = '<div class="hist-empty">⏳ Memuat riwayat...</div>';
    $id('histOverlay').classList.add('open');

    db.ref('history/' + bookId + '/' + ri)
      .orderByChild('ts').limitToLast(50)
      .once('value', function (snap) {
        var val = snap.val();
        if (!val) {
          $id('histBody').innerHTML = '<div class="hist-empty">📭 Belum ada riwayat untuk baris ini.</div>';
          return;
        }
        $id('histBody').innerHTML = Object.values(val).reverse().map(function (e) {
          return _histItemHTML(e, false);
        }).join('');
      });
  }

  function showAllHistory() {
    var BOOKS      = BRApp.getBOOKS();
    var activeBook = BRApp.getActiveBook();
    var book       = BOOKS.find(function (b) { return b.id === activeBook; });
    $id('histTitle').textContent = '📋 Semua Riwayat Edit — ' + book.judul;
    $id('histBody').innerHTML    = '<div class="hist-empty">⏳ Memuat...</div>';
    $id('histOverlay').classList.add('open');

    db.ref('history/' + activeBook)
      .orderByChild('ts').limitToLast(200)
      .once('value', function (snap) {
        var val = snap.val();
        if (!val) {
          $id('histBody').innerHTML = '<div class="hist-empty">📭 Belum ada riwayat.</div>';
          return;
        }
        var all = [];
        Object.keys(val).forEach(function (ri) {
          var rows = val[ri];
          if (!rows || typeof rows !== 'object') return;
          Object.values(rows).forEach(function (e) {
            if (e && e.ts) all.push(Object.assign({ _ri: ri }, e));
          });
        });
        all.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
        $id('histBody').innerHTML = all.slice(0, 100).map(function (e) {
          return _histItemHTML(e, true);
        }).join('');
      });
  }

  function _histItemHTML(e, showRow) {
    var initial = (e.user || '?').charAt(0).toUpperCase();
    var waktu   = _formatTanggalWaktu(e.ts);
    var rowInfo = showRow ? ' — Baris No.' + ((parseInt(e.ri || e._ri || 0)) + 1) : '';
    return '<div class="hist-item">' +
      '<div class="hist-avatar">' + initial + '</div>' +
      '<div class="hist-info">' +
        '<div class="hist-name">' + escStr(e.user || 'Tidak dikenal') +
          (rowInfo ? '<span style="font-weight:400;color:var(--text-muted);font-size:11px">' + rowInfo + '</span>' : '') +
        '</div>' +
        '<div class="hist-action">Mengisi kolom <span>' + escStr(e.colLabel || e.key || '') + '</span></div>' +
        '<div class="hist-val">' + escStr(e.newVal || '') + '</div>' +
        '<div class="hist-time">' + waktu + '</div>' +
      '</div>' +
    '</div>';
  }

  function _formatTanggalWaktu(ts) {
    var d  = new Date(ts);
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var yy = d.getFullYear();
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    return dd + '/' + mm + '/' + yy + ' ' + hh + ':' + mi;
  }

  // ── Settings dropdown ─────────────────────────────────────
  function initSettingsDropdown() {
    var btnSettings  = $id('btnSettings');
    var settingsDrop = $id('settingsDropdown');
    if (!btnSettings || !settingsDrop) return;

    btnSettings.addEventListener('click', function (e) {
      e.stopPropagation();
      var expDrop = $id('exportDropdown');
      if (expDrop) expDrop.classList.remove('open');
      settingsDrop.classList.toggle('open');

      if (settingsDrop.classList.contains('open')) {
        setTimeout(function () {
          var rect = settingsDrop.getBoundingClientRect();
          var vw   = window.innerWidth;
          if (rect.right > vw - 8) { settingsDrop.style.left = 'auto'; settingsDrop.style.right = '0'; }
          if (rect.left < 8)       { settingsDrop.style.right = 'auto'; settingsDrop.style.left = '0'; }
        }, 10);
      }
    });

    settingsDrop.addEventListener('click', function (e) { e.stopPropagation(); });

    var btnEditInfo = $id('btnEditInfoMenu');
    if (btnEditInfo) {
      btnEditInfo.addEventListener('click', function (e) {
        e.stopPropagation();
        settingsDrop.classList.remove('open');
        BRApp.openEditInfo();
      });
    }

    var btnChMaster = $id('btnChangeMaster');
    if (btnChMaster) {
      btnChMaster.addEventListener('click', function (e) {
        e.stopPropagation();
        settingsDrop.classList.remove('open');
        BRLock.openChangeMaster();
      });
    }
  }

  // ── View toggle (Card / Tabel) ────────────────────────────
  function initViewToggle() {
    var btnCard  = $id('btnViewCard');
    var btnTable = $id('btnViewTable');
    if (!btnCard || !btnTable) return;
    var saved = localStorage.getItem('brView') || 'table';
    _setView(saved);
    btnCard.addEventListener('click',  function () { _setView('card');  });
    btnTable.addEventListener('click', function () { _setView('table'); });
  }

  function _setView(view) {
    localStorage.setItem('brView', view);
    var btnCard  = $id('btnViewCard');
    var btnTable = $id('btnViewTable');
    if (btnCard)  btnCard.classList.toggle('active',  view === 'card');
    if (btnTable) btnTable.classList.toggle('active', view === 'table');
    BRApp.setCurrentView(view);
    BRApp.renderBook();
  }

  function getCurrentView() {
    return localStorage.getItem('brView') || 'table';
  }

  // ── Users panel toggle (di sidebar & header) ──────────────
  function initUsersPanel() {
    // Status bar pill
    var pill  = $id('statusOnlinePill');
    var panel = $id('usersPanel');
    if (pill && panel) {
      pill.addEventListener('click', function (e) {
        e.stopPropagation();
        panel.classList.toggle('open');
      });
    }
    document.addEventListener('click', function () {
      if (panel) panel.classList.remove('open');
    });
  }

  // ── Init ─────────────────────────────────────────────────
  function init(myUsername) {
    initTheme();
    initSidebar();
    initSettingsDropdown();
    initViewToggle();
    initUsersPanel();
    renderYearSelect();

    // Theme button di status bar
    var btnThemeS = $id('btnThemeStatus');
    if (btnThemeS) btnThemeS.addEventListener('click', toggleTheme);
    // Juga bind sidebar toggle jika ada (hidden placeholder)
    var btnTheme  = $id('btnThemeToggle');
    if (btnTheme)  btnTheme.addEventListener('click', toggleTheme);

    // History
    $id('btnShowAllHist') && $id('btnShowAllHist').addEventListener('click', showAllHistory);
    $id('sidebarHistBtn') && $id('sidebarHistBtn').addEventListener('click', showAllHistory);
    $id('histClose')      && $id('histClose').addEventListener('click', function () {
      $id('histOverlay').classList.remove('open');
    });
    $id('histOverlay')    && $id('histOverlay').addEventListener('click', function (e) {
      if (e.target === this) this.classList.remove('open');
    });

    // Edit info modal
    $id('btnCancelModal') && $id('btnCancelModal').addEventListener('click', BRApp.closeEditInfo);
    $id('btnSaveInfo')    && $id('btnSaveInfo').addEventListener('click', BRApp.saveInfo);

    // Logout
    $id('btnLogout') && $id('btnLogout').addEventListener('click', BRAuth.doLogout);

    // Presence
    setupPresence(myUsername);

    // Connection dot
    db.ref('.info/connected').on('value', function (snap) {
      var on    = snap.val();
      var dot   = $id('connDot');
      var label = $id('connLabel');
      if (dot)   dot.className     = on ? 'conn-dot-online' : 'conn-dot-offline';
      if (label) label.textContent = on
        ? 'Terhubung — ' + myUsername
        : 'Offline — akan sync saat online';
    });

    // Nama user ditampilkan di status bar connLabel (sudah dihandle di connection listener)
    // sidebarUserName dihapus dari HTML, tidak perlu set lagi
  }

  return {
    init             : init,
    showToast        : showToast,
    setSyncInfo      : setSyncInfo,
    renderAll        : renderAll,
    renderTabs       : renderTabs,
    renderHeader     : renderHeader,
    renderFooter     : renderFooter,
    renderYearSelect : renderYearSelect,
    showRowHistory   : showRowHistory,
    showAllHistory   : showAllHistory,
    getCurrentView   : getCurrentView
  };

})();
