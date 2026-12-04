# Catatan lanjutan (untuk sesi berikutnya)

Dokumen ini merangkum keadaan proyek dan keputusan yang sudah diambil bersama pemilik proyek, supaya sesi baru bisa melanjutkan tanpa mengulang. Baca seluruhnya sebelum mulai.

## Cara kerja dengan pemilik proyek
- Bahasa santai, tapi jujur dan kritis. Pemilik ingin mitra yang menantang ide, bukan yang selalu setuju. Sebutkan asumsi, risiko, dan bias, termasuk ketika hasil tesnya sendiri yang dipertanyakan.
- Sebelum menafsirkan jawaban yang ambigu, tetapkan aturan dulu dan umumkan, jangan mengubah aturan setelah melihat hasil.
- Jangan mengisi jawaban yang tidak ada buktinya.
- **Jangan merge PR apa pun tanpa kata "merge" dari pemilik.** Push ke branch PR boleh. Pemilik mencoba perubahan di HP lewat link pratinjau (lihat "Pratinjau di HP").
- Pemilik suka diberi contoh visual (screenshot/gambar) sebelum memutuskan, dan sering memberi masukan lewat screenshot yang dicoret.
- Untuk desain: tunjukkan beberapa draf, simpan semua draf ke `docs/desain/` (pemilik ingin semuanya disimpan), baru pasang yang dipilih.
- Situs live = `main` di GitHub Pages (`https://tendorethane-code.github.io/mbti/`).

## STATUS TERBARU (per 4 Des 2026) — baca ini dulu
Semua pekerjaan 3–4 Des ada di branch **`claude/epic-goldberg-0761qj`** (belum di-merge ke `main`, belum ada PR). Rincian lengkap tiap perubahan: bagian "Belum dirilis" di `CHANGELOG.md`.

**Sudah selesai dan dikonfirmasi pemilik**
- Telur Bayangan (beranda → soal → menetas → momen terungkap) satu cerita; diketuk makin marah, tidak pernah terungkap.
- Telur hidup digambar di satu kanvas (`telur-kanvas.js`): di HP Android pemilik lancar (1 frame patah vs 12–14 versi DOM).
- Dok bawah hasil selalu tampil; tombol/gesture Kembali = ke beranda.
- Momen terungkap hanya bisa dilewati dengan tombol Lewati.
- Video Story + bagikan kartu ke Story: di Android aman.

**Belum beres (iPad, pemilik mengetes di Chrome iPad = WebKit)**
1. Kotak momen terungkap (dan video) tampak buram di iPad. Sudah dicoba: (a) posisi akhir animasi ditulis ke gaya + `will-change` dihapus, (b) siluet digambar di kanvas tanpa filter SVG (`KARAKTER.silCanvas`, commit `96b7ba6`). Hasil (b) BELUM dicek pemilik. Kalau masih buram: minta screenshot zoom; kalau tulisan "INTJ" juga buram → masalah raster lapisan WebKit (coba hilangkan animasi skala 0,15 di `ungkap`, mis. muncul dengan opacity + translate saja, atau gambar kotak di kanvas); kalau hanya siluet → periksa ukuran kanvas `ungSilW`.
2. Video tanpa suara di iPad. Teknis di iPad: `WebCodecs avc1.640028 + mp4a.40.2` (AAC dibuat). Sudah dicoba di `96b7ba6`: data `f32` interleaved, `aac:{format:'aac'}`, buang header ADTS, konfigurasi tanpa deskripsi tidak menimpa tebakan mp4-muxer; baris Teknis kini menampilkan `audio puncak …, N potong`. BELUM dicek pemilik. Catatan: pratinjau di dialog sengaja muted (aturan autoplay) — pastikan pemilik mengecek dengan menyalakan suara/di file tersimpan. Kalau puncak 0 → masalah campuran OfflineAudioContext di Safari; kalau puncak > 0 tapi bisu → masalah kontainer (coba `.mov`/lihat `esds`, atau paksa jalur MediaRecorder di Apple).
3. Instagram iPhone/iPad menaruh media dari menu bagikan sebagai stiker kecil: perilaku Instagram, sudah ada petunjuk "Simpan Video lalu pilih dari galeri".
4. Belum dikonfirmasi: PDF dari iPad (Bagian 2 tidak terpotong, commit `e69ac36`).

**Alat bantu**
- `#dev` → "Uji kelancaran telur" (angka asli HP; jangan putuskan performa dari simulasi server: tanpa GPU, kanvas & penyusunan lapisan tidak bisa dinilai).
- Baris "Teknis" di dialog video selalu tampil.
- WebKit asli di server: `apt-get install gir1.2-webkit2-4.1`, jalankan dengan `xvfb-run /usr/bin/python3.12` (contoh skrip cetak PDF ada di CHANGELOG/LANJUTAN); WebKitGTK tidak punya encoder H.264, jadi tidak bisa meniru jalur video iPad.

**Langkah pertama sesi berikutnya**: tanya hasil uji iPad (poin 1–2), lanjutkan dari situ. Jangan merge tanpa kata "merge" dari pemilik.

## Status (per 27 Nov 2026)
Rilis **2026-11-27** sudah di-merge ke `main` (squash, urutan #1 → #3 → #5 → #2 → #4). Branch PR lama (`claude/kuis-seru`, `claude/karakter`, `claude/pendalaman-fungsi`, `claude/penjelasan`) harus dihapus karena riwayatnya memuat data pribadi yang sudah dihapus dari file; sesi Claude tidak bisa menghapus branch (proxy menolak), jadi pemilik menghapusnya di GitHub (Code → Branches). `claude/hopeful-dijkstra-5g5kvh` dimulai ulang dari `main` untuk PR #6. Isi rilis: lihat `CHANGELOG.md`. Sebelum merge sudah lewat cek rilis lengkap pada gabungan kelima PR (51 unit, 156 E2E); pemilik mengecek di HP setelah deploy.

| PR | Branch | Base | Isi |
|---|---|---|---|
| #6 | (sudah di-merge, rilis kedua 2026-11-27) | `main` | Momen terungkap + suara/musik (Ballad D minor) + mode developer `#dev`. Draf: `docs/desain/pratinjau-terungkap.html`, `docs/desain/musik-terungkap-draf.js`, `docs/desain/musik-soal-draf.js`. |
| #7 | `claude/hopeful-dijkstra-5g5kvh` | `main` | Suara adaptif untuk HP lemah + diagnostik di mode developer (masukan pemilik: suara putus-putus di HP-nya). |

### Yang sedang ditunggu / berikutnya (per 27 Nov 2026 malam)
1. **PR #7 di-merge (rilis ketiga, 28 Nov 2026)**: musik momen terungkap diputar dari rekaman `audio/musik-terungkap.mp3` (render kualitas penuh lewat `tools/render-musik.mjs`; jalankan ulang setiap musik diubah), sintesis langsung jadi cadangan. Ketukan telur: telur tetap di lapisan grafisnya sendiri, percikan SVG (bukan clip-path). Di HP pemilik (Android kelas menengah): suara lancar, frame lambat setelah ketukan 35 → 0–2. Belum disentuh karena pemilik tidak merasakannya: satu frame ~100 ms sesekali saat ketukan (kemungkinan persiapan suara), peralihan ketukan ke-5 ~240–300 ms. Pelajaran: jumlah inti/RAM bukan penanda HP lemah (HP pemilik 8 inti/8 GB tetap putus); ukur dulu di HP asli lewat diagnostik `#dev` sebelum memangkas efek. Safari belum dicek otomatis (WebKit tidak terpasang di lingkungan ini); pemilik bisa cek di iPad.
2. **Logo E "Rasi Empat" dipasang** (PR #8, sudah live): `ikon.svg` (tab browser + tanda merek bilah atas), `ikon-180.png` (apple-touch-icon), `ikon-192.png` (Android). PNG dirender dari SVG tanpa sudut bulat. Ganti `?v=` di tag ikon kalau logonya diubah. Pertanyaan terbuka ke pemilik: pasang juga di kartu PNG dan sampul PDF?
3. **PDF di Safari/iOS** (PR #9): iOS memakai margin cetak sendiri (A4 ~495 x 707 pt) dan menyesuaikan skala dengan lebar dokumen (diukur dengan `docs/desain/tes-cetak.html`). Zoom tidak bisa dipakai (dibatalkan pembesaran iOS). Solusi: `@media print{html.wk body{width:186mm}}` + lembar 258/255 mm. Simulasi Chromium dengan halaman 660 x 942,67 px (= 495 x 707 pt) mereproduksi PDF pemilik (20 halaman tanpa perbaikan). Menunggu konfirmasi pemilik di iPad.
4. **PDF Bagian 2 di iPad** (branch `claude/epic-goldberg-0761qj`, 3 Des 2026): WebKit mengiris isi grid di batas halaman. Sekarang bisa diuji dengan WebKit sungguhan di lingkungan ini: `apt-get install gir1.2-webkit2-4.1`, lalu cetak lewat `WebKit2.PrintOperation` (python3.12 + xvfb-run) dengan margin A4 50/67,5 pt (area iOS). Hasil WebKit 15 halaman tanpa irisan; menunggu konfirmasi pemilik di iPad. Telur Bayangan sudah dipasang (beranda → soal → menetas → momen terungkap, satu cerita; diketuk = tiga tingkat marah; komponen `nestHTML`/`nestLive`/`nestSet` di index.html, siluet `KARAKTER.sil`). Momen terungkap hanya bisa dilewati lewat tombol Lewati. **Kelancaran telur SELESAI (4 Des 2026)**: telur hidup digambar di satu kanvas (`telur-kanvas.js`); di HP pemilik diketuk 3x = 1 frame patah (versi DOM 12–14), pemilik: "lancar". Pelajaran yang mahal: (1) ukur dengan kepadatan layar HP (x3), bukan x1; (2) Chromium server tanpa GPU tidak bisa menilai kanvas maupun beban GPU/penyusunan lapisan; (3) jangan kirim perubahan performa tanpa angka dari tombol "Uji kelancaran telur" di `#dev` di HP pemilik; (4) puluhan lapisan DOM yang bergerak bersamaan adalah beban terbesar di HP kelas menengah, bukan skrip. Kalau mengubah gerak telur, ubah di DUA tempat: CSS versi DOM (masih dipakai telur statis dan pembanding) dan `telur-kanvas.js`. Video momen terungkap untuk Story (`video.js`) + bagikan kartu ke Story; belum diuji di HP asli (format MP4/AAC vs Opus, menu bagikan ke Instagram). Dok hasil kini selalu tampil dan Kembali = ke beranda (masukan pemilik: susah kembali ke beranda di iPad).
5. Pemilik belum menghapus branch lama di GitHub (lihat paragraf di atas).

Keputusan pemilik yang sudah final: musik momen terungkap **Ballad D minor** (gaya `manis`, apa adanya, tanpa struktur "naik terus"); layar soal **tanpa musik**; efek suara dipertahankan; mode developer `#dev` dipakai untuk mengecek semua tipe.

Cara merge yang dipakai untuk PR bertumpuk: sebelum merge, gabungkan branch dasarnya ke branch PR (`git merge`, bukan rebase/force-push); setelah induknya di-squash, ganti base ke `main` lalu gabungkan `main` ke branch PR dan selesaikan konflik ("ambil dua-duanya"). Bandingkan tree akhir dengan gabungan yang sudah dites.

**Tambahan baru dari pemilik**: tanya dulu masuk ke PR mana. Aturan praktis: perbaikan untuk rilis utama ke #1; hal yang berkaitan dengan Pendalaman ke #2; layar soal ke #3; fitur baru yang besar ke branch/PR baru dari branch #1.

## Pratinjau di HP
Pemilik mencoba lewat raw.githack, dikunci ke commit supaya tidak kena cache:
`https://raw.githack.com/tendorethane-code/mbti/<SHA commit>/index.html`
Selalu berikan link dengan SHA terbaru setelah push. Data di raw.githack terpisah dari situs live (beda alamat), jadi uji upgrade data lama baru bisa setelah merge.

## Keadaan sekarang (`main`; tes: 51 unit, 156 E2E sebelum #6)
- 189 soal di 4 modul utama + Pendalaman adaptif (`DEEP` di `data.js`, aturan `PROBE_RULES` di `core.js`). Bahasa "kamu"/"saya", tanpa perkiraan waktu. Soal sudah diaudit dan dicocokkan dengan IPIP-NEO-120.
- File jawaban v3 per id soal; v1/v2 dibaca lewat `legacy.js`. Data browser versi lama dimigrasi otomatis, dan beranda memberi tahu berapa soal yang perlu dijawab lagi.
- **Hasil web** (alur cerita, sama dengan PDF): hero (tipe bergradien, hook "yang paling khas", 3 tipe teratas, kotak **"Kenapa X, bukan Y?"** dari `typeWhy()` kalau huruf dan urutan fungsi menunjuk tipe berbeda atau selisih < 2 poin, tombol Simpan & bagikan) → Bab 1 satu kalimat + peta → Bab 2 kekuatan → Bab 3 tiga temuan paling khas (`storyFindings`) → Bab 4 keseharian → Bab 5 yang perlu dijaga + orang terdekat → penutup → "Angka di balik hasilmu" → "Seberapa bisa dipegang".
- **Navigasi**: bilah atas satu baris (logo = ke beranda, tema ikon ☾/☀, tombol Riwayat berangka), sembunyi saat menggulir ke bawah. **Riwayat** dan **Simpan & bagikan** berupa popup (panel bawah di HP, jendela di desktop; `openSheet`/`closeSheets`, Esc, klik latar). Di hasil ada dok kaca kecil (Beranda, Ke atas, Bagikan) yang muncul hanya saat menggulir ke atas dan setelah tombol atas lewat.
- **PDF**: sampul dengan motif khas tiap tipe (`drawMotif`) + cap family (`drawStamp`) + tanggal di bawah; latar bersemburat warna tipe (`typeSurf`); Bab 1 memuat kotak "Kenapa…"; bagian angka tidak terbelah. Gambar sampul dipasang sebagai `<img>` PNG, **bukan canvas** (Chrome HP mencetak canvas dengan latar putih). Motif sampul digambar saat browser senggang dan cadangan sinkron saat `beforeprint`.
- **Motif**: 16 motif per tipe dalam bahasa family (NT kisi, NF riak, SJ garis rapi, SP diagonal). Pemilik ingin motif ramai dan bercampur dengan judul (halus, bertekstur), versi besar ENTP/ISFJ/ESFJ/ENTJ dipertahankan. **INFP harus selalu paling kaya**; yang dipasang: H+ (gerhana dengan korona yang tumbuh jadi taman, bunga tersembunyi, manik cahaya, kelopak cahaya), dengan versi terang khusus.
- **Warna**: palet per tipe (`TYPE_PAL`, `typePal()`) dipakai di seluruh hasil, kartu, dan PDF.
- **Kartu PNG** 1080×1920, 8 gaya: Karakter (bawaan, karakter besar + balon "INI AKU"), Poster (dengan motif tipe dan maskot mini), Takaran, Mozaik, Peta, Editorial, Aura, Koleksi. Ditolak: Konstelasi, Jurnal, Paspor, Piringan (arsip di `docs/desain/arsip/`).
- **Performa**: kartu dan motif digambar berskala, bertahap (idle/IntersectionObserver), dan di-cache. Script memakai `?v=` (ganti angkanya setiap rilis; lihat README bagian Rilis).

## Arsip desain (`docs/desain/`)
13 draf motif INFP (A Malam Danau, B Taman, B+, B++, C Bangau, D Kosmos, E Jendela, F Taman Kosmos, G Lubang Hitam, H Gerhana, H+ dipakai, H++ Pusaran, H3 Pita Sutra) dengan `pratinjau-infp.html`, kartu yang ditolak, dan motif versi lama. Pemilik tidak suka elemen menjuntai (wisteria) dan planet bercincin ("agak alay"); suka sulur mengalir (B), kosmos cat air (D), gerhana (H+), dan pita tipis yang mengitari (H3).

## Karakter dan animasi seru (permintaan 26 Nov 2026)
Pemilik minta animasi yang fun, seru, kreatif, dan karakter lucu per tipe (chibi atau apa saja yang eye-catching). Keputusan dan batasan yang sudah disampaikan ke pemilik:
- Orisinal, jangan mirip ilustrasi 16Personalities (figur manusia low-poly).
- Selama mengisi soal yang tampil hanya **Telur Nebula** yang netral (rencana awal maskot Pemandu diganti telur); karakter tipe baru muncul saat menetas, supaya tidak memengaruhi jawaban.
- Karakter adalah hiasan/identitas; teks hasil tetap dari skor (jangan menambah klaim stereotip).
- SVG buatan kode, animasi transform/opacity saja, hormati "kurangi gerakan".
- Rencana setelah pemilik memilih: 16 karakter (draf dulu, simpan semua), karakter di hero hasil + animasi hasil terungkap, di kartu Poster dan sampul PDF (SVG → canvas/PNG), animasi seru di layar soal (masuk #3). Semua sudah dirilis kecuali momen terungkap (#6).

Keputusan pemilik sejauh ini (detail di `docs/desain/README.md`):
- Gaya **Roh Peta** (`docs/desain/karakter-roh.js`), versi **jalan tengah**: badan unik per tipe (`rohUnik`) dengan **tekstur + pin** family (`{tex: true, pin: true}`) dan gaya gerak per family. ENTJ roket, ISTJ jam weker, ESTJ lencana perisai.
- INFP: **Kosmos Gerhana** (badan jeli kosmos + gerhana sebagai lingkaran cahaya di belakang kepala).
- Dipilih pemilik (27 Nov): progres **E1 Telur Nebula** (`pratinjau-progres.html`), kartu **gaya baru "Karakter" jadi bawaan** dengan balon kata "INI AKU: …" + **maskot mini di bilah bawah Poster**, sampul PDF **karakter di kiri bawah** (cap family tetap kanan bawah), **karakter melambai di halaman penutup PDF**. Ikon emoji tidak disukai: pakai ikon/gambar buatan sendiri.
- Kapan karakter muncul (dijawab ke pemilik): menetas setelah **4 modul utama** selesai (tipe final butuh modul fungsi; Pendalaman tidak mengubah tipe). Sebelum itu hasil sementara menampilkan telur dengan progres modul. Di halaman hasil karakter tampil di hero (dengan tombol putar ulang animasi menetas), juga di riwayat.
- Rencana teknis: branch `claude/karakter` menggabungkan #3 (layar soal) dulu, lalu `karakter.js` produksi (port dari `docs/desain/karakter-*.js`, hanya versi terpilih) + telur E1 kecil di kepala kartu soal dan besar di beranda/layar selesai modul; menetas di layar selesai modul terakhir; gambar karakter untuk kartu/PDF lewat SVG → Image → canvas/PNG (bukan canvas langsung di cetak). PR-nya nanti base #3.

## Ide yang sudah dibahas tapi belum dikerjakan
- Kartu lain diberi motif juga (sekarang hanya Poster). Saranku: jangan, supaya gaya lain tetap punya karakter sendiri.
- Motif tipe lain dinaikkan setara kekayaannya dengan INFP (dengan INFP tetap paling kaya).

## Data pribadi pemilik
File jawaban pemilik **tidak disimpan di repo** karena berisi data pribadi dan repo ini publik. Minta pemilik mengunggahnya di sesi baru kalau perlu membuat PDF/PNG untuknya. **Jangan menulis nama, skor, atau hasil tes pemilik (atau temannya) di file mana pun di repo**, termasuk gambar contoh: pakai data buatan bernama "Contoh".

## Cara membuat file untuk pemilik
- PDF/PNG dibuat dari web sungguhan dengan Playwright: layani file repo di URL `https://tendorethane-code.github.io/mbti/` (route ke file lokal), buka file jawaban lewat `#fileIn`, tunggu `#pcType`/`#pcStamp` punya `dataset.ok`, kirim `beforeprint`, tunggu `#pcMotif` `dataset.ok`, lalu `emulateMedia({media:'print'})` + `page.pdf({printBackground:true, preferCSSPageSize:true})`.
- Semua gaya kartu bisa digambar langsung: `drawCard(resultOf(sanitizeImport(data).c), nama, gaya)`.
- Data uji 16 tipe: `answersFor(C, tipe, 'A'|'T', kekuatan)` dari `tests/helpers.mjs`.
