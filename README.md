# 📋 Buku Register Administrasi Desa

**Desa Karang Sengon · Kec. Klabang · Kab. Bondowoso · Jawa Timur**

Aplikasi web (PWA) untuk pengelolaan Buku Register Administrasi Desa secara digital, realtime, dan multi-perangkat.

🌐 **Live:** https://buku-register-desa.web.app

---

## 📚 Buku yang Dikelola

| Kode | Nama Buku |
|------|-----------|
| A.1  | Buku Peraturan Desa |
| A.2  | Buku Peraturan Kepala Desa |
| A.3  | Buku Peraturan Bersama Kepala Desa |
| A.4  | Buku Keputusan Kepala Desa |
| A.5  | Buku Agenda Surat Masuk |
| A.6  | Buku Agenda Surat Keluar |

---

## ✨ Fitur Utama

- **Realtime multi-perangkat** — data tersync otomatis ke semua perangkat dalam ~1 detik
- **Sidebar navigasi** — akses cepat ke semua buku
- **Card view & Tabel view** — pilih tampilan sesuai perangkat
- **Kunci buku (PIN)** — A.1–A.4 bisa dikunci dengan PIN, reset via master password
- **Kunci per-baris** — baris yang sudah final bisa dikunci individual
- **Riwayat edit** — log perubahan per baris dengan nama user & timestamp
- **Multi-tahun** — data terpisah per tahun anggaran
- **Export PDF** — cetak buku aktif ke PDF landscape A4
- **Export Excel** — semua 6 buku dalam 1 file .xlsx
- **Backup & Restore JSON** — cadangan data lokal
- **Dark / Light mode** — tersimpan di localStorage
- **PWA** — bisa diinstall di HP/tablet seperti aplikasi native
- **Status online** — tampilkan siapa saja yang sedang membuka aplikasi

---

## 🗂️ Struktur File

```
buku-register-desa/
├── .github/workflows/deploy.yml   ← CI/CD otomatis GitHub → Firebase
├── docs/
│   ├── PANDUAN_FIREBASE.md
│   ├── PANDUAN_GITHUB.md
│   └── PANDUAN_PENGGUNAAN.md
├── public/
│   ├── index.html                 ← Login page
│   ├── app.html                   ← Aplikasi utama
│   ├── sw.js                      ← Service Worker (PWA offline)
│   ├── manifest.json
│   ├── css/style.css              ← Design system dark/light
│   ├── js/
│   │   ├── firebase-config.js     ← Firebase init
│   │   ├── auth.js                ← Login / session
│   │   ├── app.js                 ← Logika utama & render
│   │   ├── lock.js                ← Sistem PIN & row lock
│   │   ├── export.js              ← PDF, Excel, JSON
│   │   └── ui.js                  ← Sidebar, theme, toast, history
│   └── icons/                     ← Icon PWA 8 ukuran
├── .firebaserc
├── .gitignore
├── database.rules.json            ← Security rules Realtime DB
├── deploy.bat                     ← Deploy manual (Windows)
└── firebase.json
```

---

## 🚀 Deploy

### Otomatis (GitHub Actions)
Push ke branch `main` → deploy otomatis ke Firebase Hosting.

Syarat: tambahkan secret `FIREBASE_SERVICE_ACCOUNT_BUKU_REGISTER_DESA` di repo GitHub.
Lihat: [docs/PANDUAN_GITHUB.md](docs/PANDUAN_GITHUB.md)

### Manual (Windows)
```
Double-click deploy.bat
```

### Manual (Terminal)
```bash
firebase deploy --only hosting
```

---

## ⚙️ Firebase

- **Project ID:** `buku-register-desa`
- **Database:** Firebase Realtime Database (asia-southeast1)
- **Auth:** Email/Password
- **Hosting:** https://buku-register-desa.web.app

---

## 📖 Panduan

| Dokumen | Isi |
|---------|-----|
| [PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md) | Cara pakai aplikasi |
| [PANDUAN_FIREBASE.md](docs/PANDUAN_FIREBASE.md) | Setup Firebase & akun |
| [PANDUAN_GITHUB.md](docs/PANDUAN_GITHUB.md) | Setup repo & CI/CD |

---

## 🛠️ Teknologi

- HTML + CSS + Vanilla JavaScript (tanpa framework)
- Firebase Realtime Database + Firebase Auth + Firebase Hosting
- SheetJS (xlsx.js) — export Excel
- jsPDF + jspdf-autotable — export PDF
- Service Worker — PWA offline support

---

*Dikembangkan untuk Pemerintah Desa Karang Sengon — April 2026*
