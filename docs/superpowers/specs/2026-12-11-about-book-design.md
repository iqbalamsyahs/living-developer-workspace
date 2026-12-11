# About: buku dari rak (desain)

Disetujui pemilik 2026-12-11. Melanjutkan pola `2026-12-11-experience-badges-design.md`.

## Tujuan
About adalah benda terakhir yang masih membuka panel kanan. Satu buku ditarik dari rak dan terbuka di depan kamera, sehingga profil terbaca sekali klik, sekeluarga dengan HP dan badge.

## Bukan tujuan
- Services tetap di HP (keputusan pemilik).
- Monitor, PC, badge, HP, Simple page, dan mobile tidak berubah. Tanpa perubahan Sanity, tanpa dependensi baru.
- Tanpa barang pajangan di rak.
- Tidak boleh jadi: perlu beberapa klik untuk membaca profil, atau ruangan tertutup panel.

## Pendekatan
1. **Satu buku terbuka di depan kamera (dipilih pemilik).** Langsung terbaca, teknik badge. Raknya sendiri hampir tidak berubah.
2. Rak jadi pajangan, tiap barang bisa diklik. Lebih pribadi, tetapi isi sekarang hanya cukup untuk dua barang. Tidak dipilih; bisa ditambahkan nanti.
3. Panel kanan seperti sekarang. Menutupi ruangan. Dicoret.

## Benda
- Satu buku di rak, kira-kira setinggi mata, dengan punggung amber (`primary`) supaya menonjol. Posisi dan ukuran rak tetap: kamera PC bergantung padanya.
- Dua sampul berengsel di punggung buku. Warnanya tidak membawa cahaya lampu (seperti badge): diredupkan di rak, terang di tangan. Tempatnya di rak kosong selama buku diangkat.
- Satu bake ulang (sekitar 22 menit), setelah bentuknya selesai.

## Isi
| Halaman kiri | Halaman kanan |
|---|---|
| Foto (atau inisial), nama, filosofi | Judul "About", bio, lalu daftar jurnal bila ada |

- Halaman kanan bisa di-scroll bila panjang. Bagian tanpa isi tidak tampil.
- Jurnal membuka modal baca yang sudah ada. Setelah modal ditutup, buku tetap terbuka.
- **FAQ di bukaan kedua** (revisi pemilik 2026-12-11): pertanyaan dan jawaban dibagi dua halaman, semuanya langsung terlihat. Pindah dengan tombol "FAQ" / "About" di pojok halaman atau panah kiri/kanan; lembar kanan berbalik ke kiri (sekitar 0,6 d). Tanpa FAQ: tanpa tombol. Buku selalu dibuka di bukaan pertama.
- Buku lain di rak tetap hiasan; mengkliknya membuka buku About.
- Halaman memakai warna gelap token yang ada, bukan kertas putih, supaya tidak menyilaukan di kamar malam.

## Perilaku
- Klik rak, buku, atau tombol HUD About: buku keluar lurus dulu dari rak (tidak menembus buku sebelahnya), lalu terbang ke kamera sambil membuka. Buku dan kamera tiba bersama (1,1 d ease-in-out); tulisan muncul menjelang tiba.
- Esc, klik di luar buku, atau tombol HUD About: buku menutup dan kembali ke rak; fokus ke tombol HUD. Saat modal jurnal terbuka, Esc hanya menutup modal.
- Berbalik di tengah gerakan tanpa lompat. `prefers-reduced-motion`: langsung di tempat.
- About bisa diklik dengan syarat yang sama seperti sekarang.

## Kode yang hilang
Panel kanan (`RoomPanel`) tidak punya pemakai lagi, jadi dihapus beserta logika HUD-nya. `AboutModalContent` ikut dihapus bila tidak ada pemakai lain.

## Selesai bila
- HTML pas di buku (≤2 px) di 1440×900, 1366×768, 800×700, teks 1:1 dan ≥14 px. Di 1440×900 profil sekarang terbaca tanpa scroll.
- Alur penuh dengan mouse saja dan keyboard saja; data kosong atau janggal tetap rapi; pindah langsung dari/ke monitor, HP, badge, PC tidak macet.
- Kamar tampak sama selain buku itu. **Bila yang lain berubah, berhenti dan tunjukkan.**
- `room.glb` ≤3 MB; tes, lint, build lulus; `PRD.md`/`DESIGN.md` diperbarui. Kemulusan di GPU asli dinilai pemilik.

## Diserahkan ke pembuat
Ukuran dan letak persis buku, sudut bukaan sampul, jarak, dan ukuran teks (memakai token yang ada).
