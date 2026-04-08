/**
 * lock.js
 * Buku Register Administrasi Desa — Karang Sengon
 * Handles: sheet lock (PIN), row lock, master password
 * Depends: firebase-config.js, app.js (BRApp)
 * Bug fix: listener sheetLocks tidak perlu re-attach saat switchYear
 */

var BRLock = (function () {
  'use strict';

  function $id(id) { return document.getElementById(id); }

  // ── Konstanta ─────────────────────────────────────────────
  var LOCKED_BOOKS   = ['A1', 'A2', 'A3', 'A4'];

  // ── State ─────────────────────────────────────────────────
  var sheetLocks     = {};   // dari Firebase: sheetLocks/globalLock
  var unlockedSheets = {};   // sesi ini saja (tidak disimpan)
  var lockedRows     = {};   // dari Firebase: data/{year}/lockedRows
  var pinMode        = '';   // 'lock' | 'unlock'

  // ── Helpers ───────────────────────────────────────────────
  function sheetKey() { return 'globalLock'; }

  function simpleHash(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return String(Math.abs(hash));
  }

  function rowKey(bookId, ri) { return bookId + '__' + ri; }

  // ── Sheet Lock API ────────────────────────────────────────
  function isSheetLocked(bookId) {
    if (!LOCKED_BOOKS.includes(bookId)) return false;
    var sk = sheetKey();
    return !!(sheetLocks[sk] && sheetLocks[sk].locked) && !unlockedSheets['global'];
  }

  function isGlobalLocked() {
    var sk = sheetKey();
    return !!(sheetLocks[sk] && sheetLocks[sk].locked) && !unlockedSheets['global'];
  }

  function hasPin() {
    var sk = sheetKey();
    return !!(sheetLocks[sk] && sheetLocks[sk].pinHash);
  }

  // ── Row Lock API ──────────────────────────────────────────
  function isRowLocked(bookId, ri) {
    return !!lockedRows[rowKey(bookId, ri)];
  }

  function toggleRowLock(bookId, ri) {
    var k = rowKey(bookId, ri);
    if (lockedRows[k]) {
      delete lockedRows[k];
    } else {
      lockedRows[k] = true;
    }
    var activeYear = BRApp.getActiveYear();
    db.ref('data/' + activeYear + '/lockedRows').set(lockedRows);
    _updateRowLockUI(bookId, ri);
  }

  function _updateRowLockUI(bookId, ri) {
    if (bookId !== BRApp.getActiveBook()) return;
    var tr = $id('row_' + ri);
    if (!tr) return;
    var locked = isRowLocked(bookId, ri);
    var btn = tr.querySelector('.btn-lock');
    tr.querySelectorAll('textarea').forEach(function (ta) { ta.readOnly = locked; });
    if (locked) {
      tr.classList.add('row-locked');
      if (btn) { btn.textContent = '🔒'; btn.title = 'Klik untuk buka kunci baris'; }
    } else {
      tr.classList.remove('row-locked');
      if (btn) { btn.textContent = '🔓'; btn.title = 'Klik untuk kunci baris'; }
    }
  }

  function applyAllRowLocks() {
    var rows = BRApp.getTableData()[BRApp.getActiveBook()];
    if (!rows) return;
    rows.forEach(function (_, ri) {
      _updateRowLockUI(BRApp.getActiveBook(), ri);
    });
  }

  // ── Firebase Listeners ────────────────────────────────────
  // sheetLocks adalah GLOBAL (tidak per-tahun), attach sekali saja
  function attachSheetLocksListener() {
    db.ref('sheetLocks').on('value', function (snap) {
      sheetLocks = snap.val() || {};
      if (typeof BRUI !== 'undefined') BRUI.renderTabs();
      updateLockBar();
    });
  }

  // lockedRows adalah PER-TAHUN, re-attach saat switchYear
  var _lockedRowsRef = null;
  function attachLockedRowsListener(year) {
    if (_lockedRowsRef) _lockedRowsRef.off();
    _lockedRowsRef = db.ref('data/' + year + '/lockedRows');
    _lockedRowsRef.on('value', function (snap) {
      lockedRows = snap.val() || {};
      applyAllRowLocks();
    });
  }

  // Reset state saat ganti tahun
  function onYearSwitch(newYear) {
    lockedRows     = {};
    unlockedSheets = {};
    attachLockedRowsListener(newYear);
  }

  // ── PIN Modal ─────────────────────────────────────────────
  function openPinModal(mode) {
    pinMode = mode;
    $id('pinInput').value = '';
    $id('pinError').textContent = '';
    $id('masterSection').classList.remove('show');
    if ($id('masterInput'))  $id('masterInput').value  = '';
    if ($id('masterError'))  $id('masterError').textContent = '';
    if ($id('newPinInput'))  $id('newPinInput').value  = '';

    if (mode === 'lock') {
      $id('pinTitle').textContent = '🔒 Kunci Buku Register';
      $id('pinDesc').textContent  = 'Buat PIN 4–6 angka. Berlaku untuk semua buku A.1–A.4.';
      $id('pinResetLink').style.display = 'none';
    } else {
      $id('pinTitle').textContent = '🔓 Buka Kunci Buku Register';
      $id('pinDesc').textContent  = 'Masukkan PIN untuk membuka semua buku A.1–A.4 di sesi ini.';
      $id('pinResetLink').style.display = 'block';
    }

    $id('pinOverlay').classList.add('open');
    setTimeout(function () { $id('pinInput').focus(); }, 100);
  }

  function confirmPin() {
    var pin = $id('pinInput').value.trim();
    if (pin.length < 4) { $id('pinError').textContent = 'PIN minimal 4 angka!'; return; }
    if (!/^\d+$/.test(pin)) { $id('pinError').textContent = 'PIN hanya boleh angka!'; return; }

    var sk = sheetKey();

    if (pinMode === 'lock') {
      var pinHash = simpleHash(pin);
      sheetLocks[sk] = { locked: true, pinHash: pinHash };
      db.ref('sheetLocks/' + sk).set({ locked: true, pinHash: pinHash });
      delete unlockedSheets['global'];
      $id('pinOverlay').classList.remove('open');
      if (typeof BRUI !== 'undefined') BRUI.renderTabs();
      updateLockBar();
      BRUI.showToast('🔒 Semua buku A.1–A.4 berhasil dikunci!');
    } else {
      var stored = sheetLocks[sk];
      if (!stored || simpleHash(pin) !== stored.pinHash) {
        $id('pinError').textContent = 'PIN salah! Coba lagi.';
        $id('pinInput').value = '';
        $id('pinInput').focus();
        return;
      }
      unlockedSheets['global'] = true;
      $id('pinOverlay').classList.remove('open');
      if (typeof BRUI !== 'undefined') BRUI.renderTabs();
      updateLockBar();
      BRUI.showToast('🔓 Semua buku A.1–A.4 terbuka untuk sesi ini!');
    }
  }

  // ── Reset PIN ─────────────────────────────────────────────
  function doResetPin() {
    var master = $id('masterInput').value.trim();
    var newPin = $id('newPinInput').value.trim();
    $id('masterError').textContent = '';

    if (!master) { $id('masterError').textContent = 'Master password wajib diisi!'; return; }
    if (newPin.length < 4) { $id('masterError').textContent = 'PIN baru minimal 4 angka!'; return; }
    if (!/^\d+$/.test(newPin)) { $id('masterError').textContent = 'PIN hanya boleh angka!'; return; }

    db.ref('masterHash').once('value').then(function (snap) {
      var storedHash = snap.val();
      if (!storedHash) {
        $id('masterError').textContent = 'Master password belum diset. Hubungi admin!';
        return;
      }
      if (simpleHash(master) !== storedHash) {
        $id('masterError').textContent = 'Master password salah!';
        $id('masterInput').value = '';
        $id('masterInput').focus();
        return;
      }
      var sk = sheetKey();
      var newHash = simpleHash(newPin);
      sheetLocks[sk] = { locked: true, pinHash: newHash };
      db.ref('sheetLocks/' + sk).set({ locked: true, pinHash: newHash });
      unlockedSheets['global'] = true;
      $id('pinOverlay').classList.remove('open');
      if (typeof BRUI !== 'undefined') BRUI.renderTabs();
      updateLockBar();
      BRUI.showToast('✅ PIN berhasil direset & buku terbuka untuk sesi ini!');
    });
  }

  // ── Ganti Master Password ─────────────────────────────────
  function openChangeMaster() {
    $id('cm_old').value = '';
    $id('cm_new').value = '';
    $id('cm_confirm').value = '';
    $id('cmError').textContent = '';
    $id('chMasterOverlay').classList.add('open');
    setTimeout(function () { $id('cm_old').focus(); }, 100);
  }

  function doChangeMaster() {
    var oldPwd  = $id('cm_old').value.trim();
    var newPwd  = $id('cm_new').value.trim();
    var confirm = $id('cm_confirm').value.trim();
    $id('cmError').textContent = '';

    if (!oldPwd)          { $id('cmError').textContent = 'Master password lama wajib diisi!'; return; }
    if (newPwd.length < 6) { $id('cmError').textContent = 'Master password baru minimal 6 karakter!'; return; }
    if (newPwd !== confirm) { $id('cmError').textContent = 'Konfirmasi password tidak cocok!'; return; }

    db.ref('masterHash').once('value').then(function (snap) {
      var storedHash = snap.val();
      if (!storedHash) {
        db.ref('masterHash').set(simpleHash(newPwd));
        $id('chMasterOverlay').classList.remove('open');
        BRUI.showToast('✅ Master password berhasil dibuat!');
        return;
      }
      if (simpleHash(oldPwd) !== storedHash) {
        $id('cmError').textContent = 'Master password lama salah!';
        $id('cm_old').value = '';
        $id('cm_old').focus();
        return;
      }
      db.ref('masterHash').set(simpleHash(newPwd));
      $id('chMasterOverlay').classList.remove('open');
      BRUI.showToast('✅ Master password berhasil diubah!');
    });
  }

  // ── Lock Bar Update ───────────────────────────────────────
  function updateLockBar() {
    var globalLocked = isGlobalLocked();
    var btn   = $id('btnManageLock');
    var badge = $id('lockStatusBadge');
    var isLockable = LOCKED_BOOKS.includes(BRApp.getActiveBook());

    if (!btn) return;

    if (globalLocked) {
      btn.textContent = isLockable ? '🔓 Masukkan PIN' : '🔒 Terkunci';
      btn.className   = 'btn-tool btn-lock-main is-locked';
      if (badge) {
        badge.textContent = '🔒 A.1–A.4 Terkunci';
        badge.className   = 'lock-status-badge locked';
        badge.style.display = 'inline-block';
      }
    } else {
      var hp = hasPin();
      btn.textContent = hp ? '🔓 Buku Terbuka' : '🔒 Kunci Buku';
      btn.className   = 'btn-tool btn-lock-main' + (hp ? ' is-unlocked' : '');
      if (badge) {
        if (hp) {
          badge.textContent = '🔓 Terbuka sesi ini';
          badge.className   = 'lock-status-badge unlocked';
          badge.style.display = 'inline-block';
        } else {
          badge.style.display = 'none';
        }
      }
    }
  }

  // ── Init ─────────────────────────────────────────────────
  function init() {
    // Sheet locks listener (sekali saja, tidak per tahun)
    attachSheetLocksListener();

    // Event listeners modal PIN
    $id('btnManageLock').addEventListener('click', function () {
      openPinModal(isGlobalLocked() ? 'unlock' : 'lock');
    });
    $id('btnCancelPin').addEventListener('click', function () {
      $id('pinOverlay').classList.remove('open');
    });
    $id('btnConfirmPin').addEventListener('click', confirmPin);
    $id('pinInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') confirmPin();
    });
    $id('pinOverlay').addEventListener('click', function (e) {
      if (e.target === this) this.classList.remove('open');
    });

    // Lupa PIN
    $id('btnForgotPin') && $id('btnForgotPin').addEventListener('click', function () {
      $id('masterSection').classList.toggle('show');
      if ($id('masterSection').classList.contains('show')) {
        setTimeout(function () { $id('masterInput').focus(); }, 100);
      }
    });
    $id('btnDoReset') && $id('btnDoReset').addEventListener('click', doResetPin);
    $id('masterInput') && $id('masterInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doResetPin();
    });

    // Ganti master password
    $id('btnChangeMaster') && $id('btnChangeMaster').addEventListener('click', openChangeMaster);
    $id('btnCancelMaster').addEventListener('click', function () {
      $id('chMasterOverlay').classList.remove('open');
    });
    $id('btnConfirmMaster').addEventListener('click', doChangeMaster);
    $id('chMasterOverlay').addEventListener('click', function (e) {
      if (e.target === this) this.classList.remove('open');
    });
    [$id('cm_old'), $id('cm_new'), $id('cm_confirm')].forEach(function (el) {
      if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') doChangeMaster(); });
    });
  }

  // ── Public API ────────────────────────────────────────────
  return {
    init                  : init,
    isSheetLocked         : isSheetLocked,
    isGlobalLocked        : isGlobalLocked,
    isRowLocked           : isRowLocked,
    toggleRowLock         : toggleRowLock,
    applyAllRowLocks      : applyAllRowLocks,
    attachLockedRowsListener : attachLockedRowsListener,
    onYearSwitch          : onYearSwitch,
    updateLockBar         : updateLockBar,
    openChangeMaster      : openChangeMaster,
    LOCKED_BOOKS          : LOCKED_BOOKS
  };

})();
