# Kiosk Jadwal Shalat - V2

Aplikasi layar TV / Kiosk Jadwal Shalat berbasis web yang ringan dan portabel.

## Cara Menjalankan di PC Lain (Paling Mudah)

Cukup salin (**copy**) seluruh folder `jadwal-shalat - V2` ke PC tujuan (via flashdisk, ZIP, atau cloud):

### Windows (Tanpa Perlu Install Apa Pun)
1. Buka folder `jadwal-shalat - V2`.
2. Klik dua kali file **`JALANKAN.bat`**.
3. Browser akan otomatis terbuka ke aplikasi (`http://localhost:8000`).
4. Tekan **`F11`** di browser untuk tampilan layar penuh (mode TV/Kiosk).

> **Catatan:** `JALANKAN.bat` otomatis memakai Python jika tersedia. Jika PC target tidak punya Python, skrip otomatis menggunakan server bawaan Windows PowerShell (`start-server.ps1`) tanpa perlu install apa pun.

### macOS / Linux
Jalankan di terminal dari dalam folder proyek:
```bash
chmod +x jalankan.sh
./jalankan.sh
```

### Docker (Opsional)
```bash
docker compose up -d
```
Lalu buka `http://localhost:8000`.

## Fitur Portabel
- **Auto-port:** Jika port `8000` sedang dipakai aplikasi lain, server otomatis mencari port kosong (`8001`–`8010`).
- **Akses jaringan lokal:** Server juga menampilkan alamat IP LAN (mis. `http://192.168.x.x:8000`) agar bisa dibuka dari TV/HP lain di Wi-Fi yang sama.
- **Cache offline:** Jadwal shalat terakhir disimpan otomatis di `localStorage` sehingga tetap tampil meski internet sementara terputus.
