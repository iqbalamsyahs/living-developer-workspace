# HP interaktif: lock screen, home, dan app Messages untuk Contact

## Maksud dan alasan
Lanjutan dari `2026-11-21-monitor-desktop-os-design.md`: setiap benda kamar punya cara "terbuka" khasnya sendiri dengan urutan **pilih benda → benda mendekat → benda terbuka → isinya muncul**, satu benda per dokumen. Monitor sudah selesai; dokumen ini untuk **HP (Contact)**. Kasur, PC, poster, dan rak buku tetap memakai `RoomPanel` sampai dokumennya masing-masing.

Contact adalah tujuan akhir pengunjung (recruiter/klien yang mau menghubungi). Datanya sedikit (email, blurb, LinkedIn, Instagram, status available, zona waktu), jadi kesan "wah" datang dari cara HP diangkat, menyala, dan dipakai, bukan dari banyaknya isi.

Sekarang: klik HP menerbangkan kamera ke HP yang tergeletak datar di meja (`OBJECTS.contact` di `lib/room.ts`), lalu `RoomPanel` menampilkan `ContactModalContent` (email + salin + link sosial). Itu diganti.

## Tujuan
1. **Umpan di kamar.** Saat pandangan umum (tidak ada benda terbuka), HP di meja sesekali **bergetar** dan layarnya menyala sebentar, memancing klik.
2. **Diangkat.** Klik HP (atau tombol nav "Contact"): HP **terangkat dari meja dan berputar menghadap pengunjung**, berhenti tegak di tengah pandangan; ruangan tetap terlihat di belakang.
3. **Lock screen** saat layar menyala: jam live di zona waktu pemilik (mis. "10:28 WIB"), status ketersediaan dari CMS, dan satu notifikasi "New message from {nama}" berisi potongan blurb. Ketuk notifikasi → langsung ke app Messages; tombol/area buka kunci → home screen.
4. **Home screen**: ikon app **Messages**, **Mail**, **LinkedIn**, **Instagram** (setiap ikon hanya ada bila datanya ada di CMS).
5. **Messages**: percakapan dengan pemilik. Pemilik sudah "mengirim" sapaan (blurb CMS). Pengunjung mengetik balasan; tombol kirim membuka aplikasi email pengunjung (mailto) dengan pesan terisi. Tanpa server.
6. **Mail**: alamat email pemilik dengan tombol **Copy** (konfirmasi "Copied") dan tautan buka di aplikasi email.
7. LinkedIn/Instagram membuka profil di tab baru.
8. **Keluar**: layar padam, HP turun kembali ke meja, kamera kembali ke pandangan umum; fokus keyboard kembali ke tombol nav "Contact".
9. **Bahasa Inggris** di seluruh UI HP. Sekaligus, teks desktop monitor yang masih bahasa Indonesia diganti ke bahasa Inggris supaya seragam (lihat "Penyeragaman bahasa").

## Pendekatan
Tiga cara dipertimbangkan:
- **A. Layar HP sebagai overlay DOM, pola monitor (dipilih pemilik).** HP 3D dianimasikan dari meja ke pose "dipegang" di depan kamera; setelah tiba (`onArrive`), layar menyala sebagai overlay HTML yang tepat menutupi layar HP 3D. Teks tajam, input dan keyboard normal, aksesibel, memakai ulang hitungan monitor (`screenFacingPose`/`screenRect`, `onArrive`, frameloop on-demand). Harga: layar baru menyala setelah HP berhenti; selama terangkat layar gelap/menyala polos.
- **B. UI di dalam 3D (`Html transform` drei).** Layar ikut bergerak sejak di meja, tapi teks bisa buram, input/fokus sering bermasalah di dalam transform CSS 3D, risiko FPS, pola beda dari monitor. Ditolak.
- **C. HP 2D meluncur dari tepi, tanpa 3D.** Paling murah, tapi menghilangkan urutan "benda terbuka". Ditolak.

## Perilaku rinci

### Getar (umpan)
- Hanya saat: `focus === null`, Contact aktif (ada email atau sosial), `prefers-reduced-motion` tidak aktif, dan HP belum pernah dibuka di kunjungan ini (state di memori; reload boleh mulai lagi).
- *(Claude)* Kira-kira tiap 20–30 detik: HP bergoyang/bergetar kecil di tempat ~0,6 detik, layar 3D-nya menyala lebih terang selama getar. Tanpa teks 3D; tanpa suara.
- Getar tidak boleh menggeser posisi klik HP secara berarti dan tidak memicu hover/label.

### Angkat dan pose
- Kamera terbang ke satu pose tetap di dekat meja (boleh `OBJECTS.contact.camera` yang di-tuning). HP bergerak dari transform mejanya ke pose "dipegang": tegak, layar menghadap kamera, di tengah viewport, ukuran sehingga tinggi layar HP mengisi sebagian besar tinggi viewport (*Claude*: sekitar 80%; nilai final ditentukan builder bersama overlay). Rumus jarak sama dengan `screenFacingPose` (jarak dari tinggi layar, fov, dan fill), hanya bendanya yang dipindah, bukan kamera.
- Urutan: kamera dan HP bergerak bersamaan atau HP menyusul setelah kamera tiba, pilihan builder; `onArrive` untuk Contact baru dipanggil setelah **HP** tiba.
- Bayangan: `shadowMap.autoUpdate` mati dan `ContactShadows` dipanggang sekali. HP yang pindah tidak boleh meninggalkan bayangan "hantu" di meja atau melayang tanpa bayangan yang mengganggu; builder memperbarui shadow map saat perlu atau mengecualikan HP dari cast shadow.
- Kembali: kebalikannya (layar padam → HP turun ke meja → kamera ke pandangan umum).

### Overlay layar
- `role="region"`, `aria-label="Phone"`, di atas HUD (z seperti `MonitorDesktop`), diletakkan pada rect tengah dengan rasio layar HP (`0,15 × 0,29` di `lib/room.ts`, potret). Rect dihitung fungsi murni (pola `screenRect`) dan dites dengan `node --test`.
- Viewport pendek: overlay boleh lebih besar dari bingkai HP 3D sampai ukuran minimum yang nyaman dibaca, tanpa menutupi bar atas HUD dan kolom nav (seperti perbaikan monitor). Keterbacaan menang atas ilusi.
- Animasi menyala < 1 detik; padam singkat saat keluar (pola `desktop-boot`/`desktop-leave`). Reduced motion: tanpa animasi, HP langsung di pose dipegang.
- Canvas memakai frameloop on-demand saat layar HP terbuka (seperti monitor).
- Bentuk HP di overlay: sudut membulat, status bar kecil (jam), home indicator di bawah. Detail visual mengikuti token `DESIGN.md`.

### Layar demi layar
- **Lock**: jam besar (zona dari `availability.timezone`, default `Asia/Jakarta`; pakai `useLocalTime`/`zoneLabel` yang sudah ada), tanggal opsional, status `availability.statusText` bila `isAvailable`. Notifikasi "New message from {profile.name}" + potongan blurb, hanya bila Messages tersedia. Tanpa Messages: hanya jam, status, dan buka kunci.
- **Home**: grid ikon dengan label. Messages dan Mail butuh `contact.email`. Satu ikon per item `contact.socials` (LinkedIn, Instagram, platform lain dengan ikon umum); link `target="_blank" rel="noopener noreferrer"`.
- **Messages**: header dengan nama (dan foto profil bila ada, opsional). Gelembung masuk = blurb (fallback "Hi! Got a project in mind? Let's talk."). Kolom tulis + tombol kirim; kirim nonaktif saat kosong. Kirim membuka `mailto:{email}?subject=Hello%20from%20your%20portfolio&body={pesan}` (di-encode). Setelah kirim, pesan pengunjung tampil sebagai gelembung keluar + keterangan kecil "Opening your mail app…", diikuti cadangan **"No mail app? Copy message · Copy email"** untuk pengunjung yang memakai email web (mailto tidak membuka apa-apa). Copy message menyalin teks pesan, Copy email menyalin alamat; keduanya dengan konfirmasi "Copied" + `aria-live` dan memakai logika salin yang sama dengan Mail. Pesan tidak disimpan di storage apa pun.
- **Mail**: email (selectable), Copy dengan "Copied" + `aria-live`, tautan "Open in mail app". Perilaku salin sama dengan `ContactModalContent` (gagal salin: diam, mailto tetap ada).
- Navigasi: tombol back di header app → home; home indicator → home.

### Keyboard dan fokus
- Saat layar menyala, fokus ke kontrol utama lock screen (notifikasi atau buka kunci).
- Esc: di dalam app → kembali ke home; di home atau lock → keluar dari HP. Selama HP masih terbang, Esc membatalkan (seperti monitor setelah perbaikan).
- Esc di dalam kolom tulis Messages tetap berlaku sebagai "kembali ke home" (*Claude*); teks yang belum dikirim boleh hilang.
- Keluar mengembalikan fokus ke `[data-room="contact"]`.
- Klik latar 3D di luar HP dan tombol nav Contact yang ditekan lagi = keluar.
- *(Claude)* Pindah ke benda lain saat HP dipegang (klik benda 3D lain atau tombol nav lain): overlay langsung hilang, lalu HP kembali ke meja **bersamaan** dengan kamera terbang ke benda baru. Tidak ada fase tunggu; `focus` berubah seketika seperti sekarang. Urutan padam → turun → terbang hanya untuk keluar ke pandangan umum lewat Esc/tombol di HP; keluar lewat klik latar atau nav boleh memakai jalur paralel yang sama.
- *(Claude)* Setiap kali HP dibuka, mulai dari lock screen dengan state baru: draf dan gelembung yang dikirim di-reset. State layar tinggal di dalam komponen overlay (direset saat mount). Pindah app → home → app dalam satu kali buka tetap mempertahankan gelembung yang sudah dikirim.

### Data
Tidak ada perubahan schema. Semua dari `portfolio.profile.contact` (`email`, `blurb`, `socials`), `profile.availability`, `profile.name`, `profile.photo`. Semua nullable. Syarat Contact aktif tetap `activeRoomIds` (email atau sosial).

## Penyeragaman bahasa (monitor)
Ganti teks desktop monitor ke bahasa Inggris: "Proyek" → "Projects", "Semua" → "All", "Kantor" → "Office", "Kembali ke kamar" → "Back to room", "Tutup" → "Close", "Kategori proyek" → "Project categories", "Belum ada proyek di kategori ini." → "No projects in this category yet.". Label "Freelance", "Personal", kategori, "Maximize/Restore" sudah bahasa Inggris. Tes yang memeriksa label ikut disesuaikan. Spec monitor tetap dokumen sejarah; tidak perlu diubah.

## Batasan
- `AGENTS.md`, `PRD.md`, `DESIGN.md`: 3D dari primitif di kode, Tailwind + token, data Sanity nullable, 60 FPS, tanpa 3D di mobile, RSC default.
- Mobile dan Standard View tidak berubah (tetap bagian Contact yang ada).
- Tanpa dependensi baru dan tanpa layanan pengirim email.
- WebGL hilang/scene crash saat HP terbuka: fallback ke Standard View tanpa overlay tertinggal (overlay terikat ke `focus === "contact"` dan `showHUD`, seperti monitor).
- `ContactModalContent` masih dipakai Standard View/Modal; jangan dihapus kecuali tidak ada pemakai lain.

## Bukan tujuan
- Mengirim pesan dari server, formulir dengan nama/email pengunjung, anti-spam.
- Ikon kalender/booking (`bookingUrl`) di HP. Tombol "Hire me" di HUD tetap seperti sekarang.
- Notifikasi suara, getar perangkat asli (`navigator.vibrate`).
- Benda lain (kasur, PC, poster, rak buku).

## Anti-tujuan
- Pengunjung bingung cara keluar dari HP atau kembali dari app.
- Teks di layar HP buram atau terlalu kecil.
- Getar terasa mengganggu (terlalu sering, terus-menerus setelah dibuka, atau aktif untuk reduced motion).
- Frame drop saat HP terangkat.

## Diputuskan pemilik
- Mulai dari HP.
- Tujuan utama: chat yang membuka email pengunjung (mailto), tanpa server.
- Alur layar: lock screen → home screen dengan ikon app.
- Gerakan: HP terangkat ke kamera.
- Ekstra: HP bergetar di meja, jam & status live, salin email. Tidak memakai ikon booking.
- Cadangan untuk email web di Messages: tombol Copy message / Copy email setelah Send.
- Bahasa Inggris, termasuk menyeragamkan teks monitor.
- Pendekatan A (overlay DOM).

## Keputusan Claude (bisa dikoreksi)
- Frekuensi getar ~20–30 detik, berhenti setelah HP pernah dibuka, mati untuk reduced motion.
- Subjek email "Hello from your portfolio"; fallback sapaan bila blurb kosong.
- Ikon hanya muncul bila datanya ada; notifikasi lock hanya bila Messages ada.
- Esc di app → home; di home/lock → keluar.
- Tinggi layar HP ~80% viewport pada pose dipegang.
- Pindah benda saat HP dipegang: HP turun bersamaan dengan kamera terbang, tanpa fase tunggu.
- Setiap buka mulai dari lock screen; state direset per buka.

## Diserahkan ke builder
- Animasi angkat (kurva, apakah bersamaan dengan kamera), dan bagaimana HP dirender di pose dipegang (grup terpisah yang di-transform, atau memindahkan `OBJECTS.contact`).
- Cara menangani bayangan HP yang pindah.
- Ukuran minimum overlay dan rumus rect untuk viewport kecil, selama tidak menutupi HUD.
- Struktur komponen (mis. `components/phone/*`) dan state layar (lock/home/app).
- Desain ikon app (SVG sederhana, warna palet) dan detail visual chrome HP.
