# Experience: ID card gantung (desain)

Disetujui pemilik 2026-12-11. Melanjutkan pola `2026-12-11-phone-3d-design.md`.

## Tujuan
Pengalaman kerja (yang paling dicari recruiter) punya benda yang langsung terbaca artinya. Poster pemandangan tidak. ID card dengan lanyard = "pernah kerja di sini".

## Bukan tujuan
Simple page, mobile, monitor, dan HP tidak berubah isinya. Tanpa perubahan Sanity, tanpa dependensi baru, tanpa logo perusahaan.

## Pendekatan
1. **Kartu 3D dari Blender + HTML di mukanya (dipilih).** Teknik HP; teks tajam dan bisa di-scroll.
2. Teks dicetak di tekstur. Buram, dan berubah tiap isi CMS berubah. Dicoret.
3. Panel kanan seperti sekarang. Menutupi sepertiga layar, tertinggal dari HP dan monitor. Dicoret.

## Benda
- Rel gantungan di dinding kiri, di celah antara rak kecil dan poster. Satu kartu + lanyard per pengalaman; jumlah mengikuti CMS. Tanpa pengalaman: rel kosong, tidak bisa diklik.
- Poster tetap di tempatnya sebagai hiasan.
- Strip tiap kartu berwarna beda dari palet. Kartu tidak membawa warna lampu dan tidak meninggalkan bayangan saat diangkat (seperti HP).
- Lampu dinding kecil hanya bila gantungan terlalu gelap. Ikon HUD Experience jadi ID card.

## Perilaku
- Klik kartu membuka kartu itu; rel atau tombol HUD membuka yang terbaru (masih berjalan dulu, lalu tanggal mulai terbaru).
- Kartu dan kamera berangkat dan tiba bersama (1,1 d ease-in-out, jam yang sama); tulisan muncul menjelang tiba.
- Isi: perusahaan di strip, foto (atau inisial), nama, jabatan, tahun, tugas (scroll bila panjang).
- `‹ 1 / 2 ›` di bawah kartu dan panah kiri/kanan: kartu lama kembali ke gantungan sambil yang baru terangkat. Satu kartu: tanpa tombol. Di ujung berhenti, tidak berputar.
- Esc, klik di luar, atau tombol HUD Experience: kembali ke kamar; fokus ke tombol HUD.
- Berbalik di tengah gerakan tanpa lompat; `prefers-reduced-motion`: langsung di tempat.

## Selesai bila
- HTML pas di kartu (≤2 px) di 1440×900, 1366×768, 800×700, dan teks 1:1.
- Alur penuh dengan mouse saja dan keyboard saja; data kosong/janggal tetap rapi.
- Kamar tampak sama selain gantungan. **Bila yang lain berubah, berhenti dan tunjukkan.**
- Tes, lint, build lulus; `PRD.md`/`DESIGN.md` diperbarui.
