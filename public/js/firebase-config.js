/**
 * firebase-config.js
 * Buku Register Administrasi Desa — Karang Sengon
 * Firebase Realtime Database config & init
 */

var FB_CFG = {
  apiKey      : 'AIzaSyAOVbb6cCwHf-48-JqUbezPO0C58a0yDeA',
  authDomain  : 'buku-register-desa.firebaseapp.com',
  databaseURL : 'https://buku-register-desa-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId   : 'buku-register-desa'
};

// db akan diisi oleh BRAuth.initFirebase()
var db = null;

function BRInitFirebase() {
  if (firebase.apps.length === 0) {
    firebase.initializeApp(FB_CFG);
  }
  db = firebase.database();
  return firebase.auth();
}
