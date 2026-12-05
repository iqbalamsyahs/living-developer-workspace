# Kamar Blender dengan cahaya yang di-bake

## Maksud dan alasan
Kamar 3D di desktop sekarang dibangun dari kotak, silinder, dan bola di kode (`lib/room.ts` dan `components/scene/DesktopScene.tsx`). Pemilik ingin visualnya dibuat ulang lewat Blender. Ada tiga keluhan, semuanya dari pemilik:

- **Bentuk terlalu kaku:** semuanya kotak, tanpa bevel, lengkungan, atau bentuk organik.
- **Cahaya kurang hidup:** lampu dan bayangan kurang hangat.
- **Kurang personal:** kamar terasa seperti kamar developer generik.

Hasil yang dituju: kamar malam yang sama, dengan tata letak dan interaksi yang sama, tetapi bendanya terlihat seperti dimodelkan dan cahaya lampu meja serta cahaya monitor terasa hangat, lembut, dan menyatu. Gayanya "stylized baked", seperti diorama kamar isometrik yang cozy.

## Keputusan pemilik
- **Lingkup: ganti visual saja.** Tata letak kamar, keenam benda yang bisa diklik, pemetaan benda ke konten, panel, kamera dan orbit, layar monitor (desktop OS), HP (kontak), Standard View, dan mobile 2D tetap seperti sekarang.
- **Gaya: stylized baked.** Low/mid-poly yang rapi, dengan cahaya hangat dipanggang ke tekstur.
- **Pembuat model: skrip Python Blender (bpy).** Claude menulis skripnya. Pemilik cukup memasang Blender dan menjalankan skrip itu. Tidak ada pemodelan tangan dan tidak ada aset unduhan.
- **Pendekatan A** (dipilih pemilik, lihat Pendekatan).
- **Siapa yang menjalankan Blender:** builder memasang Blender 4.2 LTS sendiri lewat winget, lalu menjalankan skrip secara headless dan memperbaikinya berulang kali. Setiap putaran mengeluarkan render pratinjau dan atlas dalam PNG supaya hasilnya bisa diperiksa. Pemilik hanya menilai hasil akhirnya.
- **Personal:** pemilik belum menyebut barang tertentu. Skrip punya daftar dekorasi yang gampang diganti, dengan isi awal tebakan Claude (lihat "Keputusan Claude").

## Tujuan
- Bentuk benda terbaca "dimodelkan": tepi ber-bevel, sudut membulat, dan bentuk khas (bantal menggembung, selimut bergelombang, daun tanaman, kabel, kap lampu).
- Cahaya lampu meja, monitor, dan bulan dari jendela dipanggang ke satu lightmap: ada bayangan lembut, *ambient occlusion* di sudut, dan cahaya yang terpantul.
- Satu file `room.glb` yang kecil (target ≤ 3 MB termasuk tekstur) dengan 60 FPS di laptop biasa.
- Skrip bisa diulang: jalankan sekali dan file GLB yang sama muncul lagi. Kamar bisa diubah lewat kode, bukan lewat klik di Blender.
- Semua interaksi yang ada tetap berfungsi persis sama.

## Bukan tujuan
- Perubahan tata letak, isi kamar, atau pemetaan konten.
- Cahaya yang berubah saat situs berjalan (siklus siang/malam, tombol lampu).
- Mengunggah model dari Sanity (fitur v2 di PRD tetap v2).
- Perubahan mobile, Standard View, panel, atau skema Sanity.
- Animasi benda baru selain yang sudah ada (HP bergetar dan terangkat).

## Anti-tujuan (gagal walau secara teknis jalan)
- Gaya, warna, atau pencahayaan benda tidak seragam, seperti GLB meja unduhan dulu.
- Pengunjung tidak tahu lagi benda mana yang bisa diklik karena efek hover hilang di material unlit.
- Layar monitor atau HP tidak lagi pas dengan overlay desktop OS atau layar kontak.
- Muncul layar kosong atau putih selama GLB dimuat, atau saat file gagal dimuat.
- Halaman menjadi berat (GLB puluhan MB) sampai first load terasa lambat.
- Bake bernoda (*seam*, bintik noise, kebocoran cahaya di sudut).

## Batasan
- Next.js 16, React 19, TypeScript strict, Tailwind v4, pnpm. Baca `frontend/node_modules/next/dist/docs/` sebelum menyentuh API Next.
- `three` 0.185, `@react-three/fiber` 9, `@react-three/drei` 10 sudah terpasang. Jangan menambah dependensi baru kecuali yang benar-benar perlu untuk memuat GLB terkompresi; decoder Draco disediakan drei.
- Canvas tidak dimuat di mobile atau tanpa WebGL. Pola `dynamic(..., { ssr: false })`, `useWebGL`, dan `SceneBoundary` dipertahankan.
- Skrip menargetkan Blender 4.2 LTS atau lebih baru, dan dijalankan headless: `blender -b -P blender/build_room.py`.
- Koordinat three.js (y ke atas) di `lib/room.ts` tetap menjadi sumber kebenaran untuk kamera, batas orbit, layar monitor, dan HP.

## Pendekatan
**A. Kamar di-bake penuh, ditambah efek emissive (dipilih).** Skrip bpy membangun seluruh kamar, menyatukan warna dan cahaya ke satu atlas lightmap dengan Cycles, lalu mengekspor `room.glb` (Draco). Di R3F, kamar memakai `meshBasicMaterial` dengan tekstur hasil bake. Layar dan lampu mendapat material emissive plus bloom ringan. Hasilnya paling hangat dan paling ringan. Kekurangannya, cahaya statis, dan itu sudah disepakati sebagai bukan tujuan.

**B. Model dari Blender, cahaya tetap real-time.** Skrip hanya membangun bentuk, sedangkan lampu dan bayangan tetap dari R3F seperti sekarang. Ini menyelesaikan "bentuk kaku", tetapi "cahaya kurang hidup" hampir tidak berubah, dan bayangan real-time lebih berat. Ditolak.

**Dicoret: satu GLB dan satu bake per benda.** Banyak file dan tekstur, pemuatan lambat, tanpa manfaat untuk kamar yang statis.

## Desain

### Alur build
```
frontend/lib/room.ts ──(skrip node: ekspor jangkar)──▶ blender/anchors.json
blender/build_room.py + anchors.json ──(blender -b)──▶ frontend/public/models/room.glb
                                                     └▶ frontend/public/models/room-bake.webp (jika tidak di-embed)
```
- Skrip node kecil (`frontend/scripts/export-anchors.ts`, dijalankan dengan `pnpm tsx` atau sejenisnya) menulis posisi dan ukuran jangkar dari `room.ts` ke JSON: bounding box setiap benda, `MONITOR_SCREEN`, `PHONE_BODY`, `PHONE_SCREEN`, dinding, lantai, dan jendela. Dengan begitu skrip Blender memakai angka yang sama dan tidak ada dua sumber koordinat yang bisa berbeda.
- `blender/build_room.py` membangun geometri yang lebih kaya di sekitar jangkar itu (bevel modifier, subdivision ringan, kurva untuk kabel, dan sebagainya), memberi warna sesuai palet `design.md`, memasang lampu (area light hangat di kap lampu, emissive monitor, sun light biru dari jendela), menjalankan bake, lalu mengekspor.
- `room.glb` hasil build di-commit ke repo. Deploy tidak menjalankan Blender.

### Struktur GLB (kontrak dengan kode)
- Node bernama sesuai `RoomId`: `about`, `showcase`, `stack`, `experience`, `journal`, `contact`. Masing-masing adalah group berisi mesh benda itu. Semua yang lain masuk ke node `decor`.
- `contact` (HP) adalah node terpisah dengan pivot di `PHONE_BODY.position`, supaya `PhoneRig` tetap bisa mengangkat dan menggetarkannya.
- Mesh layar `monitor_screen` dan `phone_screen` tidak di-bake dan memakai material emissive. Ukuran dan posisinya harus sama dengan `MONITOR_SCREEN` dan `PHONE_SCREEN`.
- Material emissive lain (bohlam lampu, LED PC, titik tab editor) diberi nama dengan prefiks `glow_` agar kode bisa mengenalinya.
- Satu atlas bake untuk semua mesh statis (2048², WebP/KTX2), ditambah UV khusus bake.

### Di R3F
- `DesktopScene` memuat `room.glb` dengan `useGLTF` (Draco) di dalam `Suspense`. Selama GLB dimuat, splash tetap tampil (lihat "Keputusan Claude"). Jika GLB gagal dimuat, `SceneBoundary` jatuh ke Standard View seperti saat WebGL hilang.
- Semua lampu real-time, `Environment`, `ContactShadows`, shadow map, dan `createKit` (tekstur prosedural) dihapus. Komponen `Boxes` tidak lagi dipakai untuk kamar.
- `RoomObject` membungkus node GLB menggantikan `Boxes`. Posisi label dihitung dari `Box3` node, bukan dari daftar kotak.
- **Hover:** karena material unlit tidak punya cahaya, benda yang di-hover dicerahkan dengan menaikkan `color` material (misalnya ×1,35), ditambah sedikit glow pada mesh `glow_`. Material per benda di-clone saat dimuat supaya hover tidak ikut mencerahkan benda lain.
- Bloom ringan (`@react-three/postprocessing` hanya kalau belum ada alternatif di drei; jika tidak, cukup emissive yang lebih terang tanpa bloom) untuk layar dan lampu.
- `lib/room.ts`: `OBJECTS[id].boxes` dan `DECOR` tidak lagi dipakai untuk render. Jangkar, kamera, `ORBIT_LIMITS`, `clampTarget`, dan pemetaan konten tetap ada. Data kotak yang tidak dipakai dihapus setelah skrip ekspor jangkar tidak lagi membutuhkannya (atau skrip membaca jangkar ringkas yang tersisa).

### Kualitas bake
- Cycles, sampel cukup (misalnya 256) ditambah denoise, margin UV ≥ 8px untuk mencegah seam.
- Lightmap pack dengan kepadatan texel seragam. Benda besar dan dekat kamera (kasur, meja) boleh mendapat bagian atlas lebih besar.
- Tone mapping di Blender diatur ke Standard dan di three ke `NoToneMapping` untuk material bake, supaya warna di Blender sama dengan warna di browser.

## Keputusan Claude (silakan dikoreksi)
- Dekorasi personal awal: gitar di sudut, figur kecil di rak dinding, poster band/film di dinding samping, mug di meja, headphone di monitor. Semuanya di satu daftar `PERSONAL_PROPS` di skrip. Pemilik bisa menggantinya nanti.
- **Tekstur kayu dan kain dibuang.** Gaya stylized baked memakai warna palet polos, dengan bentuk dan cahaya hasil bake sebagai sumber detail. Atlas 2048² untuk kamar seukuran ini kira-kira 3–5 mm per piksel, terlalu kasar untuk serat kayu. Kalimat "procedural only" di `design.md` ikut diperbarui.
- **Saat GLB dimuat:** splash pembuka (`HomeClient.tsx`, sekarang memakai timer tetap 1,1 detik) tetap tampil sampai scene memanggil callback `onReady` baru. Batas tunggunya 8 detik. Kalau lewat, situs pindah ke Standard View. Kamar kotak lama tidak dipertahankan sebagai pengganti sementara.
- Folder `blender/` di root repo, sejajar dengan `frontend/`.
- PRD 6.1, `design.md` bagian "What to Avoid", dan `AGENTS.md` bagian 5 diperbarui: dari "tanpa file model" menjadi "satu GLB yang dihasilkan skrip bpy di repo; tidak ada model dari CMS atau unduhan".

## Yang diserahkan ke builder
- Detail bentuk setiap benda dan teknik bpy-nya.
- Format atlas (WebP di dalam GLB atau KTX2) dan resolusinya, selama target ≤ 3 MB tercapai.
- Cara menjalankan skrip ekspor jangkar.
- Besar faktor pencerahan hover dan kekuatan bloom (disetel sambil melihat hasil).
