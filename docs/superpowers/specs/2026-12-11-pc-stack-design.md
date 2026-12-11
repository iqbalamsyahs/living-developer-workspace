# PC: Stack di dalam casing (desain)

Disetujui pemilik 2026-12-11. Melanjutkan pola `2026-12-10-monitor-3d-design.md`.

## Tujuan
Stack adalah hal pertama yang dicari recruiter (PRD, persona 1). PC dibuka dan semua skill terbaca sekaligus: "ini isi mesin saya". Skill AI ikut tampil sebagai kelompok sendiri.

## Bukan tujuan
- Monitor dan badge tidak berubah. Tanpa dependensi baru, logo teknologi, atau persentase skill.
- Tidak boleh jadi: harus klik satu-satu untuk membaca skill, atau panel yang menutupi ruangan.

## Pendekatan
1. **PC tetap di meja, kamera mendekat, kaca terbuka (dipilih pemilik).** Teks besar dan tajam; teknik layar monitor. Gerakannya lebih tenang dari HP dan badge.
2. Komponen melayang keluar casing. Paling mencolok, tetapi enam benda berebut tempat dan tulisan mengecil. Dicoret.
3. Panel kanan seperti sekarang. Menutupi sepertiga layar. Dicoret.

## Benda
- Casing berongga dengan komponen yang terlihat dari balik kaca. Komponen tidak membawa warna lampu (seperti HP), jadi bisa menyala sendiri-sendiri.
- **PC diputar sekitar 15° menghadap kamar.** Wajib: lurus di depan kaca yang sekarang ada rak buku, jadi kamera akan terhalang. Posisinya tetap di kanan monitor, tidak menabrak apa pun.

| Komponen | Kelompok | Isi sekarang |
|---|---|---|
| CPU | Languages | PHP, JavaScript, TypeScript |
| GPU | Frameworks | Next.js (baru, paling depan), React JS, Laravel, Vue JS, Svelte (baru), dan 6 lainnya |
| NPU | AI (baru) | Claude Code, Codex, Gemini, dan satu kalimat |
| RAM | Tools | Sanity (baru), Git, Figma, Jira, dan 3 lainnya |
| SSD | Databases | MySQL, MongoDB |
| Kipas | Cloud & Infra | kosong: kipas tampak, tanpa tulisan |

Kalimat AI: *"AI-assisted development: I plan, build and review with Claude Code, and switch models when a task needs it."*

## Perilaku PC
- Klik PC atau tombol HUD Stack: kamera mendekat (1,1 d ease-in-out), kaca berayun terbuka ke samping; menjelang tiba, tiap baris dan komponennya menyala berurutan (total ≤0,6 d).
- Baris: nama komponen kecil, nama kelompok, daftar skill; dibaca dari atas sesuai tabel. Arahkan mouse ke baris atau komponennya: keduanya menyala, yang lain meredup. Hiasan saja, tidak menyembunyikan isi.
- Isi berlebih: bisa di-scroll. Kelompok tanpa isi tidak punya baris; kategori tak dikenal masuk Tools.
- Esc, klik di luar casing, atau tombol HUD Stack: kaca menutup, kamera kembali, fokus ke tombol HUD.
- Berbalik di tengah gerakan tanpa lompat. `prefers-reduced-motion`: langsung di tempat tanpa animasi.
- PC bisa diklik hanya bila ada stack (services tidak lagi dihitung).

## Services di HP
- Aplikasi ketiga di dock, "Services", hanya bila ada services. Isinya daftar nama dan penjelasan, lalu tombol yang membuka Messages (bila ada email).
- HP juga aktif bila yang ada hanya services. Simple page dan mobile tetap menampilkan services di tempat sekarang.

## CMS
- Kategori baru `ai` ("AI") di stack dan di label kategori, plus isian teks opsional `aiNote` di profile untuk kalimatnya. Skill AI dan kalimatnya juga muncul di Simple page dan mobile.
- `content/` diisi data AI, Next.js, Svelte, dan Sanity. **Data Sanity yang sudah live tidak saya ubah sendiri**: pemilik mengisi lewat Studio, atau menyetujui impor saat itu.

## Selesai bila
- Di 1440×900, 1366×768, 800×700: semua skill sekarang terbaca tanpa scroll (teks 1:1, ≥14 px), dan HTML pas di bukaan casing (≤2 px).
- Alur penuh dengan mouse saja dan keyboard saja; data kosong atau janggal tetap rapi; pindah langsung dari/ke monitor, HP, badge tidak macet.
- Kamar tampak sama selain PC, kabel, bayangan, dan pantulan cahayanya. **Bila yang lain berubah, berhenti dan tunjukkan.**
- `room.glb` ≤3 MB; tes, lint, build lulus; `PRD.md`/`DESIGN.md` diperbarui. Kemulusan di GPU asli dinilai pemilik.

## Diserahkan ke pembuat
Bentuk detail komponen, sudut putar persis, warna nyala, jarak dan ukuran teks (memakai token yang ada).

## Revisi 2026-12-11: isi PC seperti aslinya, klik untuk melihat skill
Disetujui pemilik setelah mencoba versi pertama; menggantikan "semua skill terbaca sekaligus".
- Isi casing realistis: motherboard, CPU dengan pendingin air, RAM, SSD M.2, GPU tiga kipas, chip AI (NPU), kipas depan, penutup power supply, kabel, lampu RGB, bayangan sungguhan.
- Tiap komponen berlabel ("GPU Frameworks") dan bisa diklik. Yang dipilih maju sedikit dan menyala; kartunya muncul di bawah, terhubung garis ke komponennya, sehingga tidak menutupi komponen lain. Klik komponen lain: kartu pindah.
- PC berdiri lurus di kamar; baru berputar 15° ke arah kamera sambil kacanya terbuka saat didekati (usul pemilik).
- Frameworks langsung terbuka di awal (bila kosong: kelompok pertama yang ada).
- Pendekatan lain: komponen diambil ke depan kamera (lebih mencolok, tiap pindah menunggu animasi; tidak dipilih); modal (menutupi isi PC; dicoret).
