# HP 3D: layar hidup, model baru, isi layaknya HP sungguhan

Memperbarui `2026-12-05-phone-contact-design.md`; perilaku yang tidak disebut di sini tetap. Mengikuti pola `2026-12-10-monitor-3d-design.md`. **[usulan]** = keputusan Claude yang boleh dikoreksi.

## Maksud dan alasan
Pemilik ingin HP (Contact) "sebagus monitor". Sekarang: model seperti bingkai foto tebal dan cokelat (cahaya lampu ter-bake), layar kosong selama diangkat lalu muncul tiba-tiba, gerak tidak seirama kamera, pindah layar tanpa animasi, isi sepi tanpa wallpaper.

## Tujuan
- HP terlihat seperti HP sungguhan, dari meja sampai dipegang.
- Layar menyala dan bergerak bersama HP; tidak ada momen isi "ditempel".
- Semua perpindahan mulus.
- Recruiter bisa menghubungi dari lock screen tanpa membuka kunci.

## Bukan tujuan
- Standard View, mobile, monitor, dan benda lain tidak berubah (kecuali hasil bake ulang kamar).
- Tanpa perubahan Sanity, dependensi baru, kirim pesan lewat server, atau suara.
- Tidak ada app baru.

## Anti-tujuan
- Teks buram, terutama saat mengetik pesan.
- HP menjadi mainan yang memperlambat orang yang hanya mau menghubungi.
- Kamar berubah rupa karena bake ulang.

## Pendekatan
1. **HTML ditempel ke layar HP 3D, bodi dibuat ulang di Blender (dipilih).** Teknik layarnya sudah terbukti di monitor.
2. Tetap overlay HTML datar yang muncul setelah HP tiba, hanya dipercantik. Lebih murah, tapi momen "ditempel" tetap ada. Dicoret.
3. Bodi dibuat langsung di three.js. Tanpa bake ulang, tapi gayanya beda dari benda lain. Dicoret.

## Model (Blender)
- Bodi tipis, sudut membulat, bezel hitam tipis dan rata, tombol samping, dan modul kamera di belakang. Layar ikut bersudut bulat.
- Warna bodi gelap netral: tidak membawa warna cahaya lampu saat dipegang di depan kamera.
- Saat HP diangkat, meja di bawahnya tidak boleh menyisakan bayangan hitam berbentuk HP (sekarang ada).
- Dibangun oleh skrip di `blender/`, ukuran dari `lib/room.ts`; `room.json` dan `room.glb` diperbarui bersama. `room.glb` tetap ≤3 MB dan tes `room-glb.test.ts` lulus. Letak HP di meja tetap.
- Kamar lain harus tampak sama; bandingkan tangkapan layar sebelum dan sesudah bake.

## Gerak
- **Angkat:** HP dan kamera berangkat dan tiba bersamaan, ±1,1 d ease-in-out (jam yang sama dengan kamera). HP naik sambil berputar dari telentang ke tegak menghadap kamera, melengkung sedikit **[usulan]**. Layar menyala bertahap setelah HP lepas dari meja dan penuh saat tiba.
- **Turun:** dibalik. Berlaku untuk semua cara keluar; layar meredup selama turun. Tidak lagi menunggu animasi padam dulu.
- Esc atau benda lain di tengah gerakan membalik dari posisi saat itu, tanpa lompat.
- Getaran di meja untuk memancing klik tetap ada.
- `prefers-reduced-motion`: HP langsung di tempat, tanpa animasi layar apa pun.

## Layar
Bahasa Inggris. Wallpaper: gradasi malam ungu ke amber dari token warna, dibuat dengan CSS, di lock dan home; app memakai latar polos.

```
       LOCK                                  HOME
 ┌────────────────┐                      ┌────────────────┐
 │     23:56      │                      │ 23:56        ● │
 │ Thu, 10 Dec·WIB│                      │ ┌────────────┐ │
 │  ● Available   │     Unlock           │ │ foto  Nama │ │
 │ ┌────────────┐ │   ───────────────►   │ │ ● Available│ │
 │ │New message │ │   klik / geser atas  │ └────────────┘ │
 │ └────────────┘ │                      │ [in] [ig]  [X] │
 │     Unlock     │                      │ ╭────────────╮ │
 │ (Email) (in)   │                      │ │Messages Mail││
 └────────────────┘                      └────────────────┘
```

- **Lock:** jam, tanggal + zona pemilik, status ketersediaan, notifikasi pesan (ke Messages), "Unlock" (klik, atau geser layar ke atas dengan mouse/sentuh). Dua tombol pintas di bawah: **Email** membuka app Mail di HP; **LinkedIn** membuka profil di tab baru. Masing-masing hanya ada bila datanya ada di CMS.
- **Home:** widget berisi foto, nama, dan status; tidak bisa diklik **[usulan]**. Ikon sosial di tengah, Messages dan Mail di dock bawah. Tanpa foto pakai inisial; tanpa status baris itu hilang; tanpa email dock hilang.
- **App:** membesar dari ikon/notifikasi/pintasan yang diklik (±0,35 d), dan mengecil kembali ke sana saat ditutup. Bila asalnya di lock screen, tutup menuju home dan app mengecil ke ikonnya di dock. Lock → home: lock bergeser ke atas.
- Ikon X dan Facebook memakai logo yang benar (sekarang burung Twitter dan ikon rantai).
- Isi dan perilaku Messages dan Mail tetap (mailto, salin, batas panjang).

## Batasan teknis
- `<Html transform>` harus ikut grup HP yang bergerak, lewat portal di luar wadah kanvas yang `aria-hidden`, sama seperti monitor. Ukuran layar dikunci ke piksel bulat, skala 1:1 saat dipegang, supaya teks tajam.
- HTML selalu tergambar di atas kanvas: jangan menyala saat ada benda di antara HP dan kamera.
- Layar tidak bisa diklik atau difokus selama bergerak; klik ganda yang jatuh ke kanvas di tengah gerakan tidak boleh menutup HP.
- `phone.ts` menyimpan rasio layar; harus mengikuti ukuran baru di `room.ts`.
- Fokus dan Esc seperti sekarang: app → home; home/lock → kamar. Setiap buka dimulai dari lock screen. Keluar mengembalikan fokus ke tombol HUD "Contact".
- Semua data CMS nullable.

## Urutan dan titik henti
1. Tempel HTML yang ada ke HP dan uji ketajaman teks saat dipegang (DPR 1 dan 2) terhadap HTML biasa. **Jika jelas lebih buram, berhenti dan tanyakan pemilik.**
2. Model dan bake. **Jika kamar tampak berubah selain HP, berhenti dan tunjukkan.**
3. Gerak, lalu isi dan animasi layar.

## Selesai bila
- Di 1440×900, 1366×768, dan 800×700: tepi HTML pas dengan layar HP (≤2 px) saat dipegang dan tetap menempel di tengah gerakan; layar tidak menutupi kontrol HUD.
- Alur penuh bisa dengan mouse saja dan keyboard saja; Esc di tengah tiap gerakan aman; resize saat terbuka aman.
- CMS tanpa email, tanpa sosial, tanpa foto, atau tanpa status tetap tampil rapi.
- Tes, lint, dan build lulus; `DESIGN.md`/`PRD.md` diperbarui bila menyebut HP.
- Pemilik mencoba kemulusannya di GPU asli.

## Diserahkan ke builder
Ukuran persis model dan layar, kurva lengkung gerak, struktur komponen, nilai warna wallpaper dalam palet, dan cara membuat bodi bebas warna lampu saat bake.
