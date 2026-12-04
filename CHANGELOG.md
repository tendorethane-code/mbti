# Catatan rilis

## Belum dirilis (branch `claude/epic-goldberg-0761qj`)
### PDF Bagian 2 rapi di iPad/iPhone
- Masukan pemilik (PDF dari iPad, 13 halaman): di "Angka di balik hasilmu" baris teks terbelah dua di batas halaman (mis. "Introverted Thinking"), kartu "Tim di kepalamu" dan Big Five terpotong, halaman terakhir putih separuh, isi menempel ke tepi.
- Diuji dengan **WebKit sungguhan** (WebKitGTK 2.52, mesin layout yang sama dengan Safari) dengan area cetak iOS (A4, 495 x 707 pt): PDF yang sama persis dengan milik pemilik muncul lagi (13 halaman, potongan di tempat yang sama). Penyebab: WebKit tidak bisa memecah isi grid/flex di batas halaman, jadi bagian yang lebih tinggi dari satu halaman (Cognitive functions, Big Five) diiris begitu saja. `break-after:avoid` juga tidak dihormati WebKit.
- Perbaikan (khusus WebKit saat mencetak, Chrome tidak berubah: tetap 13 halaman untuk ENTP, INFP, ISTJ): isi dibagi jadi blok `.keep` yang tidak terbelah (judul + tim, tiap fungsi + penjelasannya, tabel urutan, i/e, skor mentah); kolom skor fungsi ditumpuk; kartu Big Five jadi baris yang utuh dan Big Five mulai di halaman baru; "Seberapa bisa dipegang" jadi halaman penuh (tidak putih separuh); jarak tepi 8 mm. Hasil uji WebKit: 15 halaman, tidak ada teks atau kartu yang terbelah (ENTP, INFP, ISTJ).
- Tetap tidak bisa diubah dari halaman: tepi kertas putih dan baris URL/nomor halaman dari iOS.

### Video momen terungkap untuk Story, bagikan kartu ke Story
- Masukan teman pemilik: animasi terungkap lebih menarik kalau bisa disimpan jadi video atau dibagikan ke Instagram Story.
- **Video untuk Story** (`video.js`, **1080x1920** (ukuran asli Story), ±15 detik, 30 fps konstan, H.264 ±8–12 Mbps): telur bayangan bergetar dan pecah, 16 kotak siluet disaring sesuai urutan kecocokan (sama jujurnya dengan layar: yang paling tidak cocok keluar duluan), tinggal 3, duel, karakter keluar dengan sinar dan konfeti, empat huruf, family + kecocokan, "Hampir: …". Ada nama (kalau diisi) di atas dan alamat situs di bawah. Musiknya potongan rekaman yang sama (intro, break saat tinggal 3, roll saat duel, anthem saat karakter keluar); kalau suara mati atau rekaman gagal dimuat, videonya tanpa suara.
- Dibuat langsung di browser. Jalur utama **WebCodecs**: tiap frame digambar lalu dikodekan satu per satu dengan cap waktu pasti, jadi hasilnya selalu mulus 30 fps di HP mana pun (HP lambat hanya butuh waktu lebih lama); musik dicampur di luar waktu nyata lalu dikodekan AAC (Opus kalau AAC tidak ada), disusun jadi MP4 oleh `vendor/mp4-muxer.js` (MIT, dimuat hanya saat membuat video). Gambar karakter digambar 3x lebih besar supaya tajam di 1080p. Cadangan untuk browser tanpa WebCodecs: rekam langsung (MediaRecorder) 1080x1920 selama ±15 detik. Urutan demi Instagram: AAC lewat jalur mana pun didahulukan; Opus atau WebM hanya kalau tidak ada pilihan lain (WebM diberi peringatan).
- Dibuka dari tombol **"Simpan momen ini jadi video"** di akhir momen terungkap dan **"Video untuk Story"** di Simpan & bagikan. Setelah jadi: **Bagikan ke Story** (menu bagikan HP; pilih Instagram lalu Story) dan **Simpan video**.
- **Bagikan kartu ke Story**: kartu PNG bisa langsung dibagikan lewat menu bagikan HP (muncul hanya kalau browser mendukung berbagi file). Kalau browser menolak karena ketukan sudah kedaluwarsa, tombol meminta ketuk sekali lagi.
- Batasan web: tidak bisa membuka editor Story Instagram langsung; jalurnya menu bagikan HP. Belum diuji di iPhone/Android asli (server: Chromium, hasil MP4 H.264 + Opus; Chrome/Safari asli biasanya memakai AAC).

### iPad/iPhone putaran kedua: siluet tanpa filter SVG, audio AAC lebih kuat
- Masukan pemilik dari iPad: masih buram, masih tanpa suara. Keterangan teknis di iPad: `WebCodecs avc1.640028 + mp4a.40.2` (AAC sudah dibuat dan masuk file).
- **Siluet digambar sendiri di kanvas** (`KARAKTER.silCanvas`): bentuk hitam, aura warna family, cahaya pinggir, dan mata digambar dengan operasi kanvas biasa pada resolusi penuh, tanpa filter SVG (WebKit menggambar filter blur di dalam gambar SVG dengan resolusi rendah). Dipakai di telur kanvas, kotak momen terungkap (kini kanvas, disiapkan sejak telur menetas tampil), dan video. Dibandingkan berdampingan dengan versi filter SVG: sama.
- **Audio AAC**: data audio dikirim interleaved (`f32`), encoder diminta keluaran AAC mentah, header ADTS dibuang kalau ada, dan konfigurasi dekoder tanpa deskripsi tidak lagi menimpa konfigurasi AAC yang ditebak mp4-muxer (dugaan penyebab video tanpa suara di iPad). Baris teknis kini menyebut puncak audio dan jumlah potongan. Pratinjau di dialog tetap tanpa suara (aturan putar otomatis browser), dan kini ada keterangannya.
- `?v=2026-12-04-1` untuk semua script.

### iPad/iPhone: momen terungkap tajam, suara video, Story Instagram
- Masukan pemilik dari iPad (Android aman): kotak momen terungkap buram, video Story tanpa suara, dan di Instagram gambar/video tampil kecil.
- **Buram**: di WebKit, lapisan yang animasinya "menggantung" (WAAPI `fill: both`) dari skala 0,15 digambar sekali di skala kecil lalu diperbesar. Kini setiap gerak kotak menulis posisi akhirnya ke gaya lalu animasinya dilepas, dan `will-change` di kotak dihapus, jadi WebKit menggambar ulang setajam layar. Dicek di Chromium: 16/16 kotak tanpa animasi menggantung. Belum dicek di iPad.
- **Suara video**: (1) di iOS mesin suara kini "dibuka" dengan bunyi hening sesaat tepat saat tombol diketuk; (2) di perangkat Apple, kalau WebCodecs hanya bisa Opus (Foto/Instagram iPhone/iPad sering tidak memutar Opus di MP4), dipakai perekaman biasa (AAC); (3) keterangan teknis (jalur, kodek, dengan/tanpa suara dan sebabnya) kini selalu tampil di bawah video. WebKitGTK di server tidak punya encoder H.264, jadi jalur iPad tidak bisa diuji di sini.
- **Story kecil**: perilaku Instagram iPhone/iPad (media dari menu bagikan jadi stiker di atas latar warna), bukan ukuran file (1080x1920). Di iPhone/iPad kini ada petunjuk: Simpan Video/Gambar dari menu bagikan, lalu pilih dari galeri di Story (langsung penuh), atau cubit untuk memperbesar.

### Telur bayangan di satu kanvas (putaran keempat, dari angka HP pemilik)
- Uji ketiga di HP pemilik: diketuk 3x → mata kanvas 15, mata SVG 14, tanpa mata 6 frame patah; diagnostik menetas: frame panjang dengan skrip 0 ms dan gambar 30 ms. Artinya kode sudah ringan; yang berat adalah GPU HP menyusun puluhan lapisan bergerak (16 bayangan x aura, mata, transformasi) setiap kali telur bereaksi.
- **Telur hidup kini satu kanvas** (`telur-kanvas.js`) untuk 16 bayangan dan semua efeknya (melayang, goyang per family, mengintip, condong, membesar dan bergetar saat marah, aura merah, mata dengan kelopak/warna/cahaya, kedip, lirik, tanda seru, gelombang perisai). Semua gerak disalin dari aturan CSS versi DOM (keyframe, durasi, easing). Latar (nebula, arus bintang, cahaya inti, semburat merah), kaca, kilau, retakan, dan guncangan telur tetap lapisan DOM. Dibandingkan berdampingan dengan versi DOM, tenang dan marah: sama.
- Batas pengujian di server: Chromium di server tidak punya GPU, jadi kanvas digambar CPU dan disalin utuh tiap frame; hasil simulasinya untuk kanvas tidak bermakna (sebaliknya di HP, kanvas digambar GPU).
- **Hasil di HP pemilik (Android 10, 360 px x3), diketuk 3x: kanvas 1 frame patah (terlama 66 ms)**, DOM + mata kanvas 12, DOM + mata SVG 14, DOM tanpa mata 5; saat diam semuanya 0. Dikonfirmasi pemilik dengan jari: lancar. Kanvas jadi bawaan; versi DOM hidup tetap ada hanya sebagai pembanding di uji kelancaran `#dev`.

### Ketukan telur: kode diperbaiki, mata kanvas (putaran ketiga, dari angka HP pemilik)
- Uji kedua di HP pemilik: mata HTML + gambar cahaya SVG lebih berat (diam 4, diketuk 13 patah, terlama 647 ms) daripada mata SVG lama (0 / 12) dan tanpa mata (0 / 4). Gagal, dibatalkan.
- Simulasi di server dicocokkan dengan HP pemilik: layar 360 px dengan kepadatan **3x** (sebelumnya diukur di 1x, itu sebabnya menyesatkan), CPU 8x lebih lambat. Urutan hasilnya sama dengan HP (mata HTML > mata SVG > tanpa mata), jadi dipakai untuk menyaring percobaan sebelum dikirim.
- **Biang yang ditemukan lewat jejak frame**: kode ketukan membaca posisi 16 bayangan satu per satu diselingi perubahan gaya (layout thrashing: browser menghitung ulang gaya/tata letak berkali-kali per ketukan), 171–197 ms di simulasi. Kini posisi dihitung dari letak tetap tiap bayangan + satu kali baca ukuran telur: 5–11 ms. Juga: variabel CSS keadaan marah (`--ld`, `--lr`, `--ns-eye`) dulu dipasang di elemen telur sehingga setiap ketukan menghitung ulang gaya seluruh isi telur; kini hanya untuk mata SVG. Tampilan tidak berubah sama sekali.
- **Mata kanvas** (bawaan): satu kanvas kecil per bayangan untuk sepasang matanya, digambar ulang hanya ±0,25 detik setelah keadaan berubah dengan gerak kelopak dan warna yang sama dengan mata SVG lama (kelopak turun dengan pantulan, cubic-bezier .3,1.4,.5,1); cahaya dari gambar yang diburamkan sekali per keadaan. Dibandingkan berdampingan dengan mata SVG lama di empat keadaan: sama. Percobaan mata 128 lapis PNG (lonjakan 383–617 ms di simulasi) dibuang.
- Uji kelancaran di `#dev` membandingkan mata kanvas, mata SVG lama (keduanya sudah dengan perbaikan kode), dan tanpa mata. Pilihan akhir menunggu angka HP pemilik.

### (Gagal di HP) Mata telur ringan, tampilan sama
- Uji kelancaran di HP pemilik (Android 10, 8 inti, layar 360 px x3): saat diam semua varian 0 frame patah; saat diketuk 3x: sekarang 14, **tanpa mata 4**, tanpa gerak 15, tanpa bingkai bulat 15, siluet bitmap 15. Jadi biang patahnya mata: 16 SVG dengan filter blur yang dihitung ulang tiap frame selama kelopak dan warnanya bertransisi (layar 3x = 9x piksel).
- Mata kini: inti dan kelopak = elemen HTML kecil tanpa filter (kelopak tetap bergeser halus, warna tetap berganti halus), cahaya = gambar yang diburamkan sekali per keadaan (tenang, menyipit, jingga, merah; kiri/kanan) dan hanya dipudarkan bergantian. Dibandingkan berdampingan dengan mata lama di keempat keadaan: tampak sama.
- Uji kelancaran di `#dev` kini membandingkan: mata baru, mata lama (SVG blur), tanpa mata. Menunggu angka dari HP pemilik sebelum dianggap selesai.

### Telur dikembalikan ke versi yang lancar, video bisa disimpan
- **Hasil di HP pemilik untuk versi "mata HTML + blur" (207326a): patah-patah parah di beranda maupun saat ketuk menetas.** Komponen telur (CSS + JS) dikembalikan persis ke versi `c54e7c2`, versi yang menurut pemilik "lumayan smooth tapi berasa". Pilihan mata di mode developer dihapus. Pelajaran: simulasi Chromium tanpa GPU di server tidak bisa dipakai untuk menilai kelancaran di HP; jangan rilis perubahan performa tanpa angka dari HP asli.
- **Mode developer: tombol "Uji kelancaran telur"** mengukur telur beranda di perangkat itu sendiri dalam lima varian (sekarang, tanpa mata, tanpa gerak, tanpa bingkai bulat, siluet bitmap), masing-masing diam 3 detik lalu diketuk 3x, dan menampilkan jumlah frame > 34 ms. Varian "tanpa …" hanya untuk mencari biang kerok; "siluet bitmap" (SVG yang sama digambar sekali jadi PNG 2x ukuran tampil) tampilannya sama (beda rata-rata 1,5/255 per piksel) dan jadi kandidat perbaikan. Perubahan performa berikutnya diputuskan dari angka HP pemilik (masukan: iPad lancar, HP masih patah).
- **Penyebab "video tidak bisa disimpan" (terbukti)**: dialog video yang dibuka dari layar momen terungkap ikut disembunyikan oleh aturan yang menyembunyikan semua elemen lain selama layar terungkap tampil (`visibility: hidden`), jadi tombolnya ditekan tapi tidak ada yang terlihat. Diperbaiki; ada tes baru untuk alur ini.
- Unduhan: tautan file dulu dihapus 2 detik setelah diketuk; untuk file besar (video ±15 MB) kini 2 menit, karena unduhan di HP bisa mulai belakangan.
- Selama dialog video terbuka, halaman di belakangnya tidak digambar dan animasinya berhenti (tenaga HP untuk membuat video). Fokus keyboard kembali ke tempat semula saat dialog ditutup.
- Kalau gagal, dialog video menampilkan keterangan teknis (jalur, kodek, alasan); di mode developer keterangan ini juga tampil saat berhasil.

### (Dibatalkan) Telur lebih ringan saat diketuk, kualitas tetap penuh
- Diagnostik dari HP pemilik (ketukan menetas 5x): skrip 0 ms, gambar berat (frame terlama 232 ms, 23 frame > 34 ms). Dugaan penyebab: 16 SVG mata dengan filter blur yang digambar ulang tiap frame selama kelopak dan warna mata bertransisi.
- Permintaan pemilik: kualitas tidak boleh turun. Percobaan pertama (mata langsung berubah tanpa transisi, perisai tanpa pola jari-jari) **dibatalkan** karena menurunkan kualitas.
- Sekarang: mata berupa elemen HTML (kelopak, lirikan, kedip bergerak halus di GPU, warna berganti halus lewat `@property`), cahaya mata = salinan mata yang sama diburamkan (cahaya hanya dari bagian mata yang terbuka, dibandingkan berdampingan dengan versi lama: sama). Perisai kembali dengan cincin bercahaya + jari-jari cahaya, digambar sekali sebagai gambar lalu hanya diperbesar dan dipudarkan.
- Simulasi di server (Chromium tanpa GPU) terlalu naik-turun untuk memastikan mana yang lebih ringan di HP, jadi **mode developer punya pilihan "Mata telur: HTML (baru) / SVG + blur (lama)"** untuk membandingkan langsung di HP lewat baris diagnostik.

### Telur Bayangan: satu cerita dari beranda sampai momen terungkap
`?v=2026-12-03-1` untuk semua script (karakter.js berubah).
- Pemilik memilih draf B (siluet) dengan syarat: tidak terungkap saat diketuk, siluetnya "super cool", reaksi diketuk lebih sangar, dan animasinya disambung jadi cerita.
- **Beranda**: peta 16 tipe diganti telur kaca berisi 16 siluet (hitam pekat, aura warna family, cahaya pinggir dari kiri atas, mata menyala setengah terpejam yang berkedip dan melirik ke kursor/jari, sesekali satu mendekat ke kaca). Legenda 4 family tetap.
- **Diketuk makin marah** (tiga tingkat): menyipit → mata jingga dan miring, membesar → mata merah, bergetar, aura merah, telur bergemuruh, gelombang "perisai" di kaca dari titik ketuk, "!"/"!!" di atas yang terdekat, keterangan "Hm?" / "Mereka tidak suka diganggu." / "Tak tersentuh.". Tenang lagi ~2,6 detik setelah ketukan terakhir. Warna asli tidak pernah terbuka.
- **Satu telur untuk seluruh cerita**: progres (cahaya, bintang, retakan per modul) tampil di telur yang sama di beranda dan layar selesai modul; kotak "Telur misterius" di beranda tidak dipakai lagi untuk progres. Telur mini di kepala kartu soal: kaca gelap dengan sepasang mata menyala.
- **Menetas**: telur bergetar; ketukan 1–4 menambah retakan (telur yang sama, tidak digambar ulang) dan menaikkan tingkat marah; ketukan ke-5 membuka momen terungkap.
- **Momen terungkap**: telur yang pecah adalah telur bayangan, dan 16 kotak yang disaring berisi siluet yang sama (dengan mata menyala). Kotak pemenang berubah jadi karakter berwarna, lalu karakter keluar seperti sebelumnya.
- **Lewati hanya lewat tombol Lewati**. Masukan pemilik: banyak yang tidak tahu ada animasinya karena mengetuk telur cepat-cepat, ketukan berikutnya jatuh di panggung dan melewati animasi. Ketukan di panggung dan Esc kini tidak melewati apa pun (Esc tetap menutup setelah selesai).
- Setelah menetas, bayanganmu menyala berwarna di telur beranda.
- Performa (Chromium, CPU diperlambat 6x, layar HP): telur diam 60 fps tanpa frame panjang; saat diketuk 3x ada beberapa frame > 34 ms (p95 50 ms). Perlu dicek di HP pemilik lewat `#dev`.
- Tes: 180 E2E (baru: telur beranda 16 siluet + marah lalu tenang, ketukan/Esc tidak melewati animasi).

### Navigasi di hasil
- **Tombol/gesture Kembali** (geser dari tepi di iPad/iPhone, tombol back Android) kini membawa ke beranda. Dulu halaman hasil dan soal tidak punya entri riwayat, jadi Kembali keluar dari situs. Antarlayar (soal → selesai → hasil) entrinya diganti, bukan ditambah. Link hasil yang dibuka langsung tidak diberi entri, jadi Kembali tetap ke aplikasi asal link.
- **Dok bawah (Beranda, Ke atas, Bagikan) selalu tampil** setelah tombol Bagikan di atas terlewat. Dulu hanya muncul saat menggulir ke atas, dan di iPad susah dimunculkan. Jarak dalam dok sama di semua sisi (7 px, tombol Bagikan tidak lagi mepet ke tepi), latar lebih padat supaya teks di belakangnya tidak mengganggu, jarak dari bawah layar memperhitungkan area aman iPhone, dan halaman hasil diberi ruang di bawah supaya isi terakhir tidak tertutup dok.

### Peta 16 tipe di beranda (iPad/iPhone)
- Efek hover sel hanya di perangkat yang punya hover. Di iPad, :hover "nyangkut" setelah diketuk, jadi satu sel (di screenshot pemilik: ISFJ) tampak lebih besar dan naik.
- Draf pengganti peta: telur kaca berisi 16 karakter, `docs/desain/pratinjau-telur-beranda.html`; pemilik memilih B (siluet), lanjutannya B2 "Mata di Kegelapan" di `docs/desain/pratinjau-telur-bayangan.html` (belum dipasang).

## 2026-11-28 (rilis keempat): soal diperjelas, PDF rapi di iPad/iPhone, URL kartu
`?v=2026-11-28-1` untuk semua script (data.js berubah).
- Masukan pembaca: beberapa soal ambigu (contoh: "…lawan bicaramu kenalan:", "kenalan" terbaca "berkenalan"). Semua 238 teks soal dibaca ulang; 103 perbaikan: label kurung di awal soal ("(Kenalan) Dia…") jadi kalimat utuh, rujukan kabur diperjelas, pertanyaan menyebut siapa yang menjawab, tanda baca kutipan dirapikan. Daftar lengkap sebelum → sesudah: `docs/audit-soal-2026-11-28.md`.
- Makna dan arah jawaban tidak berubah: sumbu, kunci, id, dan urutan dicek otomatis sama persis, jadi skor dan jawaban tersimpan tidak terpengaruh.

### PDF rapi di Safari (iPad/iPhone)
- Masukan pemilik: PDF dari iPad jadi 20–21 halaman (Safari maupun Chrome iPad, keduanya mesin WebKit); bagian bawah tiap bab luber ke halaman baru yang hampir kosong.
- Percobaan pertama (zoom 0,9375 khusus WebKit) **gagal di perangkat**: PDF pemilik tetap 21 halaman. Diukur dengan halaman uji `docs/desain/tes-cetak.html` di iPad: kelas `wk` aktif dan zoom berlaku, tetapi iOS memakai margin sendiri (area cetak A4 ~495 x 707 pt) dan **menyesuaikan skala dengan lebar dokumen**, jadi zoom yang menyempitkan dokumen langsung dibatalkan oleh pembesaran iOS.
- Perbaikan: khusus WebKit saat mencetak, lebar dokumen dikunci 186 mm (= lebar halaman Chrome) sehingga tata letaknya identik dengan Chrome dan iOS mengecilkannya pas selebar kertas (tinggi satu halaman ~1003 px); lembar sedikit lebih pendek (bab 258 mm, sampul 255 mm). Simulasi dengan geometri iOS yang terukur cocok dengan perangkat (tanpa perbaikan 20 halaman, sama dengan PDF pemilik); dengan perbaikan 13 halaman untuk ISFP, ENTJ, INFJ, sama dengan Chrome laptop. Chrome laptop dan tampilan layar tidak berubah.
- Dikonfirmasi pemilik di iPad: PDF jadi 13 halaman, tiap bab utuh satu halaman.
- Kartu PNG: URL situs di desain Koleksi, Peta, dan Editorial kini dibatasi lebarnya (dipotong dengan "…" kalau terlalu panjang). Sebelumnya dengan alamat panjang (pratinjau githack) URL keluar dari bingkai Koleksi dan menimpa skala di Peta.
- Batasan iOS yang tidak bisa diubah dari halaman: tepi kertas putih dan baris URL/nomor halaman dari iOS.

## 2026-11-28: logo "Rasi Empat" (PR #8)
- Logo pilihan pemilik (draf E di `docs/desain/logo/`) dipasang: ikon tab browser (`ikon.svg`), ikon layar utama HP (`ikon-180.png` untuk iPhone/iPad, `ikon-192.png` untuk Android; tanpa sudut bulat karena HP memotong sudutnya sendiri), dan tanda merek di bilah atas (menggantikan kotak gradien). Terbaca di 16 px, latar terang maupun gelap.
- Belum dipasang di kartu PNG dan sampul PDF (belum diputuskan pemilik).

## 2026-11-28 (rilis ketiga): suara dan ketukan telur lancar di HP, kualitas tetap penuh
`?v=2026-11-27-3` untuk semua script (karakter.js berubah).
- Masukan pemilik: di iPad lancar; di HP-nya ketukan telur agak patah dan suara hilang-muncul, animasi momen terungkap sendiri lancar. Diminta: perbaiki yang rusak saja, kualitas tidak boleh turun.
- **Penyebab suara putus, diukur**: menyintesis musik orkestra secara langsung memakan rata-rata 40% satu inti prosesor desktop (puncak 84%); mode ringan pun masih sampai ~50%. Prosesor HP yang 2–4× lebih lambat tidak sanggup, jadi suara hilang-muncul. Efek suara sendiri cuma 4–7%.
- **Musik kini diputar dari rekaman** `audio/musik-terungkap.mp3` (820 KB): hasil render sintesis yang sama dengan kualitas penuh (`tools/render-musik.mjs`, jalankan ulang tiap musik diubah). Empat potongan dimulai tepat pada isyarat animasi yang sama (intro, break, roll, anthem); pergantian drive dan peak terekam pada jarak standar animasi. Dibanding sintesis langsung: waktu sama (selisih < 50 ms), kerasnya selisih ≤ 0,3 dB per tahap, spektrum ≤ 0,8 dB per oktaf. Semua perangkat mendapat versi penuh; mode ringan di HP lemah tidak dipakai lagi.
- Rekaman diunduh begitu telur tampil. Kalau gagal dimuat, musik tetap disintesis langsung (penuh atau ringan sesuai perangkat) seperti sebelumnya.
- **Efek suara selalu kualitas penuh**, dan **efek visual tidak lagi ikut turun** karena pengaturan suara; mode visual ringan hanya aktif kalau gambar benar-benar tersendat (seperti rilis kedua).
- **Ketukan telur lebih ringan**, tampilan sama: mesin suara (termasuk perhitungan gema) disiapkan saat senggang begitu telur tampil, bukan saat ketukan pertama (dulu macet ~370 ms di HP yang diperlambat 6×, sekarang tidak ada tugas panjang); tiap ketukan hanya menambah retakan pada telur yang sama, tidak menggambar ulang seluruh telur; animasi karakter yang masih tersembunyi di dalam telur ditahan sampai menetas.
- **Guncangan telur lebih mulus di HP** (diukur di HP pemilik: kode ketukan 0 ms, yang lambat menggambarnya): telur tetap di lapisan grafisnya sendiri selama menunggu ketukan, jadi tidak digambar ulang tiap guncangan; bintang percikan digambar sebagai SVG (bentuk sama) alih-alih clip-path yang mahal untuk chip grafis.
- Hasil di HP Android kelas menengah pemilik: suara tidak putus lagi; frame lambat setelah ketukan 35 → 0–2, respons ketukan terlama ~270 → 128–168 ms.
- Mode developer: diagnostik ketukan telur (respons, frame setelah ketukan, rincian frame panjang, peralihan ketukan ke-5).
- Perbaikan galat: permintaan melanjutkan suara yang tertunda tidak lagi menjadi galat saat momen ditutup.
- **Mode developer**: pilihan "Musik: Rekaman (otomatis) / Sintesis penuh / Sintesis ringan" untuk membandingkan; diagnostik menyebut sumber musik.

## 2026-11-27 (rilis kedua): momen terungkap
Perubahan sejak rilis 2026-11-27 pertama. `?v=2026-11-27-2` untuk semua script (core.js berubah).
- Ketukan ke-5 pada telur membuka **momen terungkap** layar penuh: telur pecah, cahayanya menjadi peta 16 tipe, lalu tipe tersingkir **sesuai urutan kecocokan dari jawabanmu** (yang paling tidak cocok padam duluan, jadi dua terakhir memang dua tipe teratas).
- Penyaringan makin pelan dan tegang: sorotan memindai peta, yang tersingkir menyala merah, bergetar, lalu pecah (16 → 11 → 7 → 5), lalu "Siapa yang keluar?" dan "Satu lagi…" dengan sorotan yang meloncat-loncat, tinggal 3 berdetak, tinggal 2 berduel. Kalau selisih kecocokan di bawah 2 poin, duelnya lebih lama dan tertulis "Ketat sekali!".
- Akhirnya: kilatan, karakter melompat keluar dengan konfeti, empat huruf tipe jatuh satu per satu dengan nama sumbunya, kilau emas, lalu family, kecocokan, dan "Hampir: <tipe kedua>". Tombol "Kenalan dengan karaktermu" menutupnya, lalu telur di layar menetas.
- Bisa dilewati (tombol Lewati, ketuk panggung, atau Esc). Kalau "kurangi gerakan" aktif, langsung tampil keadaan akhir. Juga dipakai oleh "Putar ulang menetas" di hasil.
- **Suara** yang disintesis langsung di browser (Web Audio), tanpa file musik dan tanpa lisensi. Efek mengikuti tiap kejadian: retakan tiap ketukan telur, dentuman dan denting saat telur pecah, pecahan kaca tiap tipe tersingkir, detak "Tinggal 3", drum dan suara naik saat duel, hening sesaat, simbal saat karakter keluar, dentang tiap huruf.
- **Musik latar** bertempo yang berubah per tahap, dipilih pemilik dari tujuh draf: **ballad orkestra D minor yang manis** (68 bpm): seluruh orkestra langsung masuk begitu telur pecah, akor berwarna (add9, maj7) dengan melodi biola dalam terts, piano, harpa, horn lembut, paduan suara samar, lalu mekar ke D mayor saat karakter keluar. Enam draf lain (Film, Ceria, Lembut, Orkestra F#, Orkestra D minor, Ballad D mayor "naik terus") diarsipkan utuh di `docs/desain/musik-terungkap-draf.js`.
- **Lebih lancar tanpa mengurangi efek**: selama layar ini tampil, halaman di belakangnya tidak digambar dan animasinya berhenti, pekerjaan latar (motif sampul PDF, gambar kecil kartu) ditunda sampai selesai, dan karakter baru digambar menjelang keluar. Jumlah partikel dan cahayanya sama dengan draf yang disetujui. Hanya kalau HP sangat lambat (median frame > 24 ms saat peta muncul; di uji CPU 10x lebih lambat pun tidak terpicu) efek dikurangi: partikel setengah, tanpa getar layar, sinar diam.

- **Mode developer** (`…/mbti/#dev`): panel 16 tipe di beranda, pilihan A/T dan jawaban jelas/tipis, tombol acak. Hasil dibuka dalam mode lihat (seperti link bagikan), jadi jawaban dan riwayat pengguna tidak tersentuh. Bukan hak akses (tidak ada server/akun): siapa pun yang tahu #dev bisa membukanya. Jawaban contoh memakai satu sumber dengan tes otomatis (`sampleAnswers` di `core.js`).

### Perbaikan
- Kartu: kalau kartu diunduh sebelum pratinjau di latar selesai dimuat, pratinjau ukuran penuh (1080 px, untuk tekan lama di HP) bisa tertimpa versi 540 px. Sekarang pratinjau hasil unduhan dipertahankan selama gaya, tema, dan data sama. Ditemukan lewat CI yang gagal sekali; ada tes E2E baru yang memunculkannya dengan pasti.

## 2026-11-27
Perubahan sejak versi live (`main` 244590f).

### Karakter per tipe
- **Roh Peta**: satu karakter orisinal per tipe, berupa SVG. Bentuk badannya unik per tipe (mis. ENTP bohlam, ENFP bintang, ISTJ jam weker, ESFP balon). INFP memakai badan jeli kosmos dengan gerhana sebagai lingkaran cahaya. Family tetap terbaca lewat tekstur halus di dalam badan, pin berlambang family, dan gaya gerak (Diplomat melayang, Analyst memiringkan kepala, Sentinel bernapas tenang, Explorer melompat).
- **Telur Nebula** selama mengisi soal: telur mini di kepala kartu soal dan di beranda. Bintang di dalamnya bertambah tiap jawaban, retak di akhir tiap modul, ada mata yang mengintip di 75%. Setelah 4 modul utama selesai, telur **tidak langsung menetas**: ketuk telurnya, tiap ketukan membuatnya bergetar dan retak bertambah, dan ketukan kelima membuatnya pecah (juga bisa dengan Enter/Spasi). Telur ini **netral**: hanya bergantung pada jumlah soal terjawab dan modul selesai, bukan isi jawaban. Karakter tipe tidak pernah muncul selama tes.
- **Hasil**: karakter di bagian atas (bisa diketuk, ada tombol putar ulang menetas); sebelum lengkap, tampil telur dengan progres modul. Karakter mini di riwayat.
- **Kartu**: gaya baru **Karakter** (jadi bawaan) dengan balon kata "INI AKU: …"; Poster mendapat maskot mini di bilah bawah.
- **PDF**: karakter di kiri bawah sampul (cap family tetap di kanan); karakter melambai di halaman penutup.
- Semua animasi memakai transform/opacity dan mati kalau pengguna memilih "kurangi gerakan".

### Mengisi soal jadi lebih seru
- **Rasi bintang**: setiap modul punya rasi sendiri (Kompas, Mozaik, Lima Arah, Delapan Cahaya, Lentera). Setiap jawaban menyalakan satu bintang, bintang yang berurutan tersambung garis, dan bintang berikutnya berkedip. Di layar selesai, rasinya tergambar utuh dengan percikan cahaya dan jumlah rasi yang sudah terkumpul.
- **Babak pendek**: tiap modul dibagi jadi babak berisi ~11 soal. Di awal babak baru muncul kartu jeda berisi satu fakta tentang kepribadian dan pilihan "istirahat dulu".
- **Perayaan kecil**: pesan di 25/50/75%, "Tinggal 5 lagi", "Satu lagi"; pilihan jawaban memantul sedikit saat dipilih; soal bergeser masuk dari kanan (dari kiri saat kembali).
- **Sapaan saat kembali**: beranda menampilkan "Selamat datang lagi" dengan sisa soal dan tombol Lanjutkan; kartu modul menampilkan rasi kecilnya.
- Semua hiasan **netral**: posisi bintang, pesan, dan fakta tidak bergantung pada isi jawaban, supaya tidak memengaruhi jawaban berikutnya. Animasi dimatikan kalau pengguna memilih "kurangi gerakan".

### Pendalaman per fungsi
- 12 soal Pendalaman baru untuk fungsi yang sebelumnya belum punya soal khusus (Fe, Ti, Te, Ni, Ne, Si, Se), terutama untuk memisahkan fungsi yang sering tertukar: Fi/Fe, Ti/Te, Ni/Ne, Si/Se. Setiap jawaban (termasuk tengah) menghasilkan temuan yang menyebut skor fungsinya.
- Soal dipilih kalau fungsi itu dominan/auxiliary atau bersaing ketat dengan kembarannya. Rata-rata per tipe kini lebih merata (simulasi: 9,9–13,8 soal; sebelumnya ENTP/ESTP ~6 vs INFP ~10), dan INFJ/ISFJ tidak lagi mendapat soal yang sama.
- Maksimal 16 soal per orang (soal lanjutan dan soal yang sudah dijawab tidak dibuang). Pengguna yang sudah selesai bisa mendapat 1–4 soal baru; ajakan Pendalaman menyebut sisa soalnya.

### Penjelasan istilah di halaman hasil
- **Cognitive functions**: pengantar singkat (teori Jung, bukan ukuran ilmiah), kartu **"Tim di kepalamu"** (Kapten, Co-pilot, Si Bungsu, Titik Buta) dengan ikon, nama asli (mis. Fi · Introverted Feeling), arti, dan contoh sehari-hari. Di HP kartunya digeser ke samping. Tiap fungsi bisa diketuk untuk penjelasan lengkap; penjelasan i/e.
- **Ikon garis buatan sendiri** untuk 8 fungsi dan 5 sifat Big Five (tanpa emoji), sebahasa dengan web (garis membulat, aksen bintang kecil).
- **Facet Step II**: arti kedua kutub tiap facet dan ke mana kamu condong (ketuk baris).
- **PDF ikut rinci**: kartu tim, arti dan contoh kedelapan fungsi, arti kutub facet yang menang, dan arti tiap facet Big Five ikut dicetak.
- **Big Five**: arti tiap sifat dan arti skormu (tinggi/sedang/rendah); tiap facet bisa diketuk untuk artinya.
- Penjelasan di `penjelasan.js`; tes unit memastikan semua istilah punya penjelasan.

### Tes
- Semua soal diaudit dan Big Five dicocokkan dengan IPIP-NEO-120; 9 soal diganti, beberapa diperjelas.
- Bahasa "kamu"/"saya" yang rapi, tanpa perkiraan waktu.
- Modul **Pendalaman** opsional dan adaptif untuk temuan khusus.
- File jawaban versi 3 (per id soal). File dan data browser versi lama tetap terbaca; soal yang isinya berubah dikosongkan, dan beranda memberi tahu berapa soal yang perlu dijawab lagi.

### Hasil
- Halaman hasil disusun sebagai alur cerita (hook, 5 bab, penutup, simpan & bagikan, lalu angka), sama dengan PDF.
- Ringkasan, kekuatan, yang perlu dijaga, keseharian (mengutip jawaban asli), tips untuk orang terdekat, temuan khusus.
- Riwayat tes di browser (maks. 30) dengan tabel perbandingan, dan link hasil (`#h=`) dengan mode lihat.
- Warna khas per tipe di seluruh halaman hasil, kartu, dan PDF.
- **Kenapa tipe ini?**: kalau huruf dan urutan fungsi menunjuk tipe berbeda, atau dua tipe teratas selisihnya < 2 poin, hasil dan PDF menjelaskan skor huruf, skor fungsi, dan gabungannya, serta menandai hasil yang hampir seri.
- Pintasan: **Riwayat** dibuka sebagai popup dari tombol di kanan atas (tidak lagi di bawah beranda). **Simpan & bagikan** dibuka sebagai popup (panel bawah di HP, jendela di desktop) dari tombol di atas hasil, tombol Bagikan yang mengambang, atau langsung dari beranda.
- Bilah atas satu baris yang sembunyi saat menggulir ke bawah dan muncul lagi saat menggulir ke atas; dok kecil (Beranda, Ke atas, Bagikan) ikut aturan yang sama. Logo di bilah atas kembali ke beranda.

### Kartu dan PDF
- Kartu PNG 1080×1920, 7 gaya: Poster (bawaan, dengan motif tipe), Takaran, Mozaik, Peta, Editorial, Aura, Koleksi. Pratinjau langsung dan contoh kecil tiap gaya.
- PDF: sampul dengan motif khas tiap tipe dan cap family, latar bersemburat warna tipe, bagian angka tidak terbelah antarhalaman. Motif INFP: gerhana (H+).

### Teknis
- Script memakai penanda versi (`?v=`) supaya cache GitHub Pages tidak mencampur file lama dan baru.
- Gambar kartu dan motif digambar bertahap dan di-cache supaya ringan di HP.
- Gambar sampul PDF (judul, motif, cap) dipasang sebagai PNG transparan, bukan canvas: Chrome di HP mencetak canvas dengan latar putih.
- Kartu tidak lagi menunggu font dari Google tanpa batas: kalau font lambat, kartu digambar dengan font cadangan dulu lalu digambar ulang begitu font datang.
- Unduh kartu cukup sekali mengubah kartu ke PNG (sebelumnya dua kali), pratinjau tidak lagi tertimpa gaya lama kalau gaya diganti saat unduhan berjalan, dan motif sampul PDF tidak digambar di latar selama popup simpan & bagikan terbuka. Ganti gaya kartu di HP lambat jadi jauh lebih cepat.
- Layar soal: tombol **Kembali** dan **Lanjut** (dan panah kiri/kanan), dua kolom sama lebar di semua ukuran layar dan ukuran huruf. Lanjut untuk meninjau jawaban maju-mundur tanpa memilih ulang; soal yang belum dijawab tidak bisa dilewati.
- Tombol beranda tersusun 2×2 sama lebar, tombol layar selesai modul rapi, dan riwayat di HP menumpuk info di atas tombol (sebelumnya teks terjepit satu kata per baris di HP dengan huruf besar).
- Tes: 51 unit, 156 cek E2E.

### Catatan untuk rollback
Versi lama tidak bisa membaca data browser format baru. Kalau situs dikembalikan ke versi lama, jawaban aktif pengguna yang sudah memakai versi baru akan tertimpa begitu mereka menjawab soal. Riwayat tidak terpengaruh. Utamakan perbaikan maju daripada revert.
