# Monitor 3D: layar hidup di dalam kamar

Menggantikan bagian perilaku desktop/jendela di `2026-11-21-monitor-desktop-os-design.md`. Tanda **[usulan]** = keputusan Claude yang boleh dikoreksi; sisanya pilihan pemilik.

## Maksud dan alasan
Pemilik merasa monitor yang dibuka perlu lebih mulus dan tetap 3D seperti ruang utama (Blender + three.js). Sekarang kamera terbang ke monitor kosong, lalu panel HTML datar muncul setelah kamera berhenti (fade 0,6 d) dan menutup hampir semua pandangan; jendela proyek muncul dan hilang tanpa animasi.

## Tujuan
- Monitor terasa sebagai benda di kamar: isinya menempel di layar dan ikut bergerak bersama kamera.
- Masuk, buka proyek, tutup proyek, dan kembali ke kamar semuanya mulus.
- Proyek dibuka satu per satu.

## Bukan tujuan
- Standard View, mobile, HP, dan `RoomPanel` benda lain tidak berubah (kecuali gerak kamera, lihat di bawah).
- Tidak ada perubahan Sanity, model Blender, atau dependensi baru.
- Banyak jendela, geser, tumpuk, dan maximize: dihapus.

## Anti-tujuan
- Teks detail proyek buram atau lebih sulit dibaca dari sekarang.
- Ada saat layar kosong atau konten terlihat "ditempel" setelah kamera tiba.
- Pengunjung tidak tahu cara keluar.

## Pendekatan
1. **HTML asli di permukaan layar 3D (dipilih).** Teks bisa diseleksi dan dibaca screen reader, tanpa pergantian. Risiko: ketajaman teks.
2. Gambar desktop saat terbang, HTML saat diam. Teks pasti tajam, tapi pergantian bisa terlihat dan tampilan dijaga di dua tempat.
3. Seluruh UI di WebGL. Dicoret: teks dan akses keyboard harus dibuat ulang.

## Alur

| Keadaan | Kamera | Layar |
|---|---|---|
| Kamar | Orbit bebas | Seperti sekarang (baris kode bercahaya) |
| Masuk | Terbang ke pose daftar | Daftar menyala bertahap selama terbang, penuh sebelum tiba |
| Daftar | Layar ±50% lebar pandangan pada 16:9; keyboard, lampu, PC terlihat | Daftar proyek, bisa dipakai setelah tiba |
| Buka proyek | Maju ke pose detail | Thumbnail membesar dari tempatnya sampai memenuhi layar |
| Detail | Layar ±86%, tegak lurus | Satu proyek, bisa di-scroll |
| Tutup proyek | Mundur ke pose daftar | Detail mengecil ke thumbnail; filter dan posisi scroll daftar tetap |
| Keluar | Mundur ke kamar | Meredup bertahap selama mundur |

Kontrol:
- Detail: tombol "Back to projects"; Esc juga kembali ke daftar. Daftar: tombol "Back to room"; Esc kembali ke kamar.
- Klik latar kosong dari daftar maupun detail langsung kembali ke kamar. Klik bingkai monitor tidak berefek.
- Benda lain dan tombol HUD tetap bisa diklik, dan membawa kamera langsung ke sana **[usulan]**. Klik tombol HUD "Projects" saat monitor terbuka keluar ke kamar, seperti sekarang.
- Esc atau tujuan baru di tengah gerakan langsung membalik atau mengalihkan gerakan dari posisi saat itu, tanpa lompat.

## Gerak **[usulan]**
- Semua penerbangan kamera di kamar memakai ease-in-out berdurasi tetap, ±1,1 d; daftar ↔ detail ±0,5 d. Ini mengganti damping sekarang, yang mulai mendadak dan berekor panjang. Berlaku untuk semua benda supaya konsisten. Gerak HP sendiri tetap; HP tetap menyala setelah kamera dan HP sama-sama tiba.
- Pembesaran thumbnail berjalan bersamaan dengan majunya kamera, durasinya sama. Jika thumbnail asal tidak terlihat saat menutup, pakai fade.
- `prefers-reduced-motion`: kamera melompat, tanpa animasi layar.

## Tampilan layar
- Daftar: tetap punya filter kategori dengan jumlah, cover (atau inisial), judul, label konteks, dan tombol kembali. Karena layarnya kecil, kategori dipindah dari sidebar ke satu baris di atas, dengan 3 thumbnail per baris **[usulan]**.
- Teks daftar dibesarkan supaya tampil ≥12 px di pose daftar pada viewport 1366×768 ke atas.
- Detail: satu bar (tombol kembali + judul), header tanggal/konteks/ringkasan yang ada, lalu `ProjectDetail`. Ukuran teks efektif sama dengan sekarang (skala 1:1 di pose detail).
- Viewport kecil (≥768 px): porsi layar dinaikkan seperlunya sampai teks daftar ≥12 px; terbaca lebih penting dari keyboard terlihat. Kontrol HUD tetap bisa diklik, tidak tertutup layar **[usulan]**.
- Arah layar di pose daftar bebas sedikit miring bila itu membantu keyboard terlihat; pose detail harus tegak lurus.

## Batasan teknis
- drei `<Html transform>` (sudah terpasang) di `MONITOR_SCREEN`, di grup monitor. Wadah kanvas sekarang `aria-hidden` dan `z-0`; konten layar harus lewat `portal` ke elemen di luar wadah itu.
- `<Html>` hanya menghitung posisi saat frame digambar. Kanvas sekarang `demand` saat monitor terbuka, jadi pindah daftar ↔ detail dan resize harus memicu frame.
- Wadah `<Html>` ber-`overflow:hidden`; fokus keyboard di dalamnya tidak boleh menggeser layar dari monitornya.
- Konten tetap terpasang selama penerbangan keluar, tidak bisa diklik selama terbang.
- Fokus: saat tiba ke thumbnail pertama; buka detail ke tombol kembali; tutup detail ke thumbnail asal (atau filter aktif bila thumbnail tidak ada); keluar ke tombol HUD "Projects" seperti sekarang. Daftar tidak bisa difokus selama detail terbuka.
- Data CMS nullable: tanpa proyek monitor tetap tidak bisa diklik; tanpa cover pakai inisial. WebGL gagal tetap ke Standard View.
- 60 fps di GPU biasa.

## Urutan dan titik henti
Uji dulu versi minimal: daftar/detail menempel di layar, kamera diam di kedua pose. Bandingkan tangkapan layar teks detail dengan HTML biasa pada DPR 1 dan 2. **Jika teks detail saat diam jelas lebih buram, berhenti dan tanyakan pemilik** sebelum lanjut (cadangannya pendekatan 2).

## Selesai bila
- Di 1440×900 dan 1366×768: tepi HTML pas dengan layar 3D (selisih ≤2 px) di kedua pose dan di tengah penerbangan; di pose daftar keyboard terlihat pada 1440×900 dan 1920×1080.
- Alur penuh bisa dijalankan dengan mouse dan keyboard saja, termasuk Esc di tengah tiap gerakan.
- Reduced motion, resize saat terbuka, dan 800×700 tetap bisa dipakai.
- `lib/desktop.ts` beserta tesnya dibersihkan dari kode jendela; pose kamera baru punya tes; `pnpm test`, lint, dan build lulus.
- Pemilik mencoba di GPU asli: tes otomatis hanya memakai SwiftShader, jadi kemulusan tidak bisa dibuktikan di sana.
- `PRD.md` dan `DESIGN.md` diperbarui pada bagian alur monitor.

## Diserahkan ke builder
Angka pose persis, kurva easing, teknik animasi thumbnail, struktur komponen, dan ukuran tata letak dalam piksel.
