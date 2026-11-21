# Monitor interaktif: desktop OS untuk proyek

## Maksud dan alasan
Pemilik terinspirasi oleh https://library.jjangik.kr/ (rak berisi buku catatan; pilih buku, kamera mendekat, buku terbuka, isinya bisa dicoba). Yang membuat pemilik bilang "wah" adalah urutannya: **pilih benda → zoom ke benda → benda terbuka → isinya muncul**.

Arah yang dipilih pemilik: konten tetap di benda-benda kamar yang sekarang, tapi **setiap benda punya interaksi "terbuka" khasnya sendiri**. Pekerjaan dikerjakan satu benda per satu; dokumen ini hanya untuk **monitor (Proyek)**. Benda lain akan punya dokumen sendiri.

Sekarang klik monitor menerbangkan kamera ke pose yang menaruh monitor di kiri layar, lalu `RoomPanel` (panel DOM kanan) menampilkan daftar kartu proyek, dan klik kartu membuka `Modal`. Itu diganti dengan pengalaman "menyalakan komputer".

## Tujuan
- Klik monitor: kamera zoom sampai layar monitor memenuhi pandangan, lalu layar "menyala" menjadi desktop OS mini.
- Desktop langsung menampilkan app **"Proyek"** yang sudah terbuka (ala Finder):
  - Sidebar kiri: **Semua**, **Dashboards**, **Web Apps**, **E-Learning**, **Websites**, dengan jumlah per kategori dihitung dari data CMS (target akhir 21 proyek; kategori kosong tetap tampil dengan angka 0 atau disembunyikan, pilihan builder).
  - Area kanan: grid **thumbnail preview** tiap proyek dengan nama, plus label kecil konteks kerja: **Kantor**, **Freelance**, atau **Personal**.
- Klik thumbnail membuka **jendela baru di atas app** berisi detail proyek.
- **Beberapa jendela proyek bisa terbuka bersamaan**: bisa digeser, saling menumpuk (yang diklik naik ke depan), ditutup, dan di-maximize memenuhi layar monitor untuk membaca studi kasus.
- Klik thumbnail proyek yang jendelanya sudah terbuka membawa jendela itu ke depan, bukan membuka salinan kedua.
- Keluar (klik di luar monitor, tombol kembali, atau Esc saat tidak ada jendela terbuka): layar meredup, kamera mundur ke pandangan kamar.
- Semua proyek yang ada di CMS tampil (pemilik: semua 21 tampil begitu sudah diisi).

## Isi jendela proyek
Diambil dari field yang sudah ada (`ContentItem`), dengan memakai ulang `components/showcase/ProjectDetail.tsx` sebisa mungkin:
- Bar judul: nama proyek, tombol tutup dan maximize (tanpa minimize; tidak ada taskbar untuk memulihkannya).
- Galeri (cover + gallery), ringkasan, role, periode, label konteks.
- Tech stack, highlights, outcomes, studi kasus (rich text) yang di-scroll di dalam jendela.
- Link hanya jika proyek memilikinya di CMS. Aturan per proyek (mis. proyek kantor hanya *sanitized screenshots*, tanpa link) sudah dijaga di isi CMS; UI tidak menambah link apa pun sendiri.

## Data (perubahan schema Sanity)
Proyek belum punya kategori maupun konteks. Ditambahkan ke `studio-portofolio/schemaTypes/documents/project.ts`, diteruskan lewat `lib/sanity/queries.ts` dan `lib/portfolio.ts`:
- `category`: salah satu `dashboards | web-apps | e-learning | websites`.
- `context`: salah satu `office | freelance | personal` (label tampil: Kantor, Freelance, Personal).

Keduanya boleh kosong: proyek tanpa kategori tetap muncul di **Semua**; tanpa konteks, labelnya tidak ditampilkan.

Pembagian awal (diusulkan Claude dari draft di `docs/projects/`, disetujui pemilik):

| Kategori | Proyek |
|---|---|
| Dashboards (8) | cmms, cmms-distribusi, newvc, dpdanareksa, ipl, mbka-cms, internal-ops, kmeans-literasi |
| Web Apps (5) | cengli, myfoster, visit-request, berjaya-shop, remi-indo |
| E-Learning (3) | british-english-feast, mindtrex, vyneapple |
| Websites (5) | acfc, community-cms, kudik-trans, wedding-gan, wedding-sipa |

Konteks (usulan Claude, dari catatan sumber tiap draft): **Kantor** = cmms, cmms-distribusi, community-cms, mindtrex, newvc, vyneapple; **Personal** = cengli, remi-indo, wedding-gan; sisanya **Freelance** (termasuk proyek tim Zynera dan klien lewat nuratecq). Nilai ini diisi di CMS, bukan di kode. Tabel ini acuan untuk pengisian nanti.

### Cakupan konten di pekerjaan ini (pemilik: "1 atau 2 project dulu")
Saat ini `content/data.mjs` hanya berisi 6 proyek lama (`cmms`, `new-virtual-cubicle`, `vyneapple-landing`, `vyneapple-app`, `vyneapple-cms`, `mindtrex-academy`); 15 lainnya baru draft di `docs/projects/`. Pekerjaan ini:
- **Menambah 2 proyek contoh dari draft** ke `content/data.mjs` lalu ke dataset: **Cengli** (`docs/projects/cengli.md`; Web Apps, Personal) dan **ACFC** (`docs/projects/acfc.md`; Websites, Freelance). Isi field diambil dari draft apa adanya, termasuk link yang sudah disetujui di draft; cover dan gallery dari screenshot yang dicentang di bagian "Screenshots" draft (`.playwright-mcp/cengli/`, `.playwright-mcp/acfc/`). Cover Cengli yang portrait ditaruh di kanvas 16:9 sesuai catatan draft. Butir "Before publish" yang belum dicentang dipatuhi sebagai batasan kata (mis. jangan klaim "atomic", jangan klaim punya pengguna).
- **Mengisi `category` dan `context` untuk 6 proyek lama** sesuai tabel di atas (cmms → Dashboards/Kantor; new-virtual-cubicle → Dashboards/Kantor; tiga entri vyneapple → E-Learning/Kantor; mindtrex-academy → E-Learning/Kantor).
- **Tidak** mengganti, menggabung, atau mengganti slug 6 entri lama, dan tidak memasukkan 13 draft sisanya. Penyelarasan slug (mis. tiga entri Vyneapple vs satu draft) diputuskan nanti saat semua proyek dimasukkan.

## Batasan
- Mengikuti `AGENTS.md`, `PRD.md`, `DESIGN.md`: semua 3D dari primitif di kode, Tailwind + token desain, konten dari Sanity dan nullable, 60FPS, tanpa 3D di mobile.
- Mobile dan Standard View (simple mode untuk recruiter) **tidak berubah**: tetap daftar + modal proyek yang ada.
- Pemetaan benda lain (PC, poster, HP, dll.) tetap seperti sekarang dan tetap memakai `RoomPanel` sampai dokumennya masing-masing dikerjakan.
- `prefers-reduced-motion`: zoom dan animasi menyala diganti transisi instan atau fade pendek (pola `reducedMotion` di `CameraRig` sudah ada).
- Aksesibilitas: app dan jendela bisa dipakai dengan keyboard (Tab ke thumbnail, Enter membuka, Esc menutup jendela teratas, lalu Esc berikutnya keluar dari monitor); fokus kembali ke tombol nav "Projects" saat keluar, seperti `closePanel` sekarang.
- Jika WebGL gagal, fallback ke Standard View yang sudah ada tetap berlaku.

## Bukan tujuan (untuk sekarang)
- Interaksi benda lain (PC, poster, bingkai foto, HP). Kasur dan rak buku jadi hiasan; itu diputuskan pemilik tapi dikerjakan di dokumen lain.
- Ikon terminal / app lain di dock. Dock boleh ada sebagai hiasan dengan satu ikon aktif (Proyek); terminal ditunda.
- Folder "Playground" (pemilik memilih empat kategori).
- Mengubah isi studi kasus proyek.

## Anti-tujuan
- Teks di layar buram atau sulit dibaca. Studi kasus harus senyaman dibaca seperti di modal sekarang.
- Pengunjung tersesat: harus selalu jelas cara menutup jendela dan cara keluar dari monitor.
- Frame drop saat zoom atau saat menggeser jendela.

## Diputuskan pemilik
- Proyek tetap di monitor (bukan buku di rak).
- Desktop OS, varian "app Proyek langsung terbuka" dengan preview thumbnail.
- Kategori per jenis karya (empat folder di atas) + label konteks kerja.
- Detail proyek sebagai jendela baru di atas app; beberapa jendela boleh terbuka sekaligus.
- Satu benda per satu; monitor dulu.

## Keputusan Claude (bisa dikoreksi)
- Animasi "menyala" singkat (< 1 detik) setelah kamera tiba.
- Pose kamera baru untuk monitor: menghadap layar lurus, layar mengisi sebagian besar viewport.
- Maximize = memenuhi area layar monitor, bukan seluruh jendela browser.
- Jendela tidak bisa digeser keluar dari area desktop.
- Tanpa tombol minimize (tidak ada taskbar untuk mengembalikannya).
- Viewport kecil (768–1024px): jika area layar monitor terlalu sempit untuk dibaca nyaman, area desktop boleh membesar melewati bingkai monitor. Keterbacaan menang atas ilusi. Jalur lama `RoomPanel` untuk proyek tidak dipertahankan.
- Contoh konten: Cengli dan ACFC (screenshot sudah siap, link sudah disetujui, kategori berbeda).
- Thumbnail memakai `coverImage`; jika kosong, placeholder bernuansa layar dengan inisial proyek.

## Diserahkan ke builder
- Cara merender UI desktop: overlay DOM yang disejajarkan dengan layar setelah kamera tiba, atau `Html transform` dari drei di permukaan layar. Syaratnya: teks tajam, input mouse/keyboard normal, dan memenuhi anti-tujuan di atas. Claude condong ke overlay DOM (teks tajam, aksesibel), dengan layar 3D cukup menyala di belakangnya.
- Batas jumlah jendela terbuka, posisi awal jendela baru (mis. bertingkat/cascade), dan detail visual chrome OS, selama mengikuti token `DESIGN.md`.
- Struktur komponen dan state jendela.
