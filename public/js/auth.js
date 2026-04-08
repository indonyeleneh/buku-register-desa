/**
 * auth.js
 * Buku Register Administrasi Desa — Karang Sengon
 *
 * Perbaikan:
 * - Logout tidak menghapus session (supaya bisa "Lanjut" cepat)
 * - Session card tetap muncul setelah logout
 * - Tombol "Lanjut" otomatis isi email, password kosong
 * - Tombol "Ganti Akun" juga mengingat email lama
 */

var BRAuth = (function () {
  'use strict';

  var _onAppPage = (window.location.pathname.indexOf('app.html') !== -1);

  function $id(id) { return document.getElementById(id); }

  function showLoginErr(msg) {
    var el = $id('loginErr');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
  }

  function hideLoginErr() {
    var el = $id('loginErr');
    if (el) el.style.display = 'none';
  }

  function setLoginBtnState(loading) {
    var btn  = $id('btnLogin');
    var text = $id('btnLoginText');
    if (!btn) return;
    btn.disabled = loading;
    if (text) text.textContent = loading ? '⏳ Memproses...' : '🔓 Masuk';
  }

  function friendlyError(code) {
    var map = {
      'auth/user-not-found'        : 'Email atau password salah!',
      'auth/wrong-password'        : 'Email atau password salah!',
      'auth/invalid-credential'    : 'Email atau password salah!',
      'auth/too-many-requests'     : 'Terlalu banyak percobaan, coba lagi nanti.',
      'auth/network-request-failed': 'Gagal terhubung ke jaringan. Periksa koneksi internet.',
      'auth/invalid-email'         : 'Format email tidak valid.'
    };
    return map[code] || 'Gagal login. Silakan coba lagi.';
  }

  function saveSession(user) {
    localStorage.setItem('brUser', JSON.stringify({
      email    : user.email,
      username : user.displayName || user.email.split('@')[0]
    }));
  }

  function loadSession() {
    try { return JSON.parse(localStorage.getItem('brUser')); }
    catch (e) { return null; }
  }

  // ── Session Card & Login Card ─────────────────────────────
  function showLoginCard() {
    var lc = $id('loginCard');
    var sc = $id('sessionCard');
    var ls = $id('loginScreen');
    if (lc) lc.style.display = 'block';
    if (sc) sc.style.display = 'none';
    if (ls) ls.style.display = 'flex';
    setTimeout(function () { var em = $id('loginEmail'); if (em) em.focus(); }, 100);
  }

  function showSessionCard(username, email) {
    var sn = $id('sessionName');
    var se = $id('sessionEmail');
    var sc = $id('sessionCard');
    var lc = $id('loginCard');
    var ls = $id('loginScreen');
    if (sn) sn.textContent = username || '—';
    if (se) se.textContent = email || '—';
    if (sc) sc.style.display = 'block';
    if (lc) lc.style.display = 'none';
    if (ls) ls.style.display = 'flex';
  }

  function hideLoading(callback) {
    var el = $id('loadingScreen');
    if (!el) { if (callback) callback(); return; }
    el.classList.add('fade-out');
    setTimeout(function () { el.style.display = 'none'; if (callback) callback(); }, 500);
  }

  // ── INIT index.html ──────────────────────────────────────
  function initLoginPage() {
    var savedTheme = localStorage.getItem('brTheme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    BRInitFirebase();
    var session = loadSession();

    var unsub = firebase.auth().onAuthStateChanged(function (user) {
      unsub();
      hideLoading(function () {
        if (user) {
          var username = user.displayName || (session && session.username) || user.email.split('@')[0];
          saveSession({ email: user.email, displayName: username });
          showSessionCard(username, user.email);
        } else if (session) {
          showSessionCard(session.username, session.email);
        } else {
          showLoginCard();
        }
      });
    });

    setTimeout(function () {
      var ld = $id('loadingScreen');
      if (ld && !ld.classList.contains('fade-out')) {
        hideLoading(function () {
          var s = loadSession();
          if (s) showSessionCard(s.username, s.email);
          else   showLoginCard();
        });
      }
    }, 5000);
  }

  // ── INIT app.html ────────────────────────────────────────
  function initAppPage() {
    var savedTheme = localStorage.getItem('brTheme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    BRInitFirebase();

    var unsub = firebase.auth().onAuthStateChanged(function (user) {
      unsub();
      if (user) {
        var session  = loadSession();
        var username = user.displayName || (session && session.username) || user.email.split('@')[0];
        saveSession({ email: user.email, displayName: username });
        if (typeof BRApp !== 'undefined' && BRApp.start) {
          BRApp.start(username);
        }
      } else {
        window.location.replace('index.html');
      }
    });

    setTimeout(function () {
      if (typeof BRApp !== 'undefined' && !BRApp._started) {
        window.location.replace('index.html');
      }
    }, 6000);
  }

  // ── doLogin ──────────────────────────────────────────────
  function doLogin() {
    hideLoginErr();
    var email = ($id('loginEmail').value || '').trim();
    var pwd   = $id('loginPassword').value || '';
    if (!email) { showLoginErr('Email wajib diisi!'); return; }
    if (!pwd)   { showLoginErr('Password wajib diisi!'); return; }

    setLoginBtnState(true);
    var auth = firebase.auth();
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
      .then(function () { return auth.signInWithEmailAndPassword(email, pwd); })
      .then(function (cred) {
        var username = cred.user.displayName || email.split('@')[0];
        saveSession({ email: email, displayName: username });
        setLoginBtnState(false);
        window.location.href = 'app.html';
      })
      .catch(function (e) {
        setLoginBtnState(false);
        showLoginErr(friendlyError(e.code));
      });
  }

  // ── doLanjut ─────────────────────────────────────────────
  function doLanjut() {
    var session = loadSession();
    if (!session) {
      showLoginCard();
      return;
    }

    var user = firebase.auth().currentUser;
    if (user) {
      window.location.href = 'app.html';
      return;
    }

    // Tampilkan form login dengan email sudah terisi
    showLoginCard();
    var emailEl = $id('loginEmail');
    if (emailEl && session.email) emailEl.value = session.email;

    var pwEl = $id('loginPassword');
    if (pwEl) pwEl.value = '';           // password harus diketik ulang

    setTimeout(function () {
      if (pwEl) pwEl.focus();
      else if (emailEl) emailEl.focus();
    }, 150);
  }

  // ── doGantiAkun ──────────────────────────────────────────
  function doGantiAkun() {
    showLoginCard();
    hideLoginErr();

    var session = loadSession();
    var emailEl = $id('loginEmail');
    if (session && session.email && emailEl) {
      emailEl.value = session.email;
    }

    var pwEl = $id('loginPassword');
    if (pwEl) pwEl.value = '';

    setTimeout(function () {
      if (pwEl) pwEl.focus();
      else if (emailEl) emailEl.focus();
    }, 150);
  }

  // ── doLogout ─────────────────────────────────────────────
  function doLogout() {
    // PENTING: JANGAN hapus session! Supaya setelah logout masih bisa "Lanjut"
    firebase.auth().signOut()
      .then(function ()  { window.location.replace('index.html'); })
      .catch(function () { window.location.replace('index.html'); });
  }

  // ── Auto-init ─────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    if (_onAppPage) { initAppPage(); }
    else            { initLoginPage(); }
  });

  return { 
    doLogin: doLogin, 
    doLanjut: doLanjut, 
    doGantiAkun: doGantiAkun, 
    doLogout: doLogout 
  };

})();