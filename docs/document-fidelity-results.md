# Verifikasi fidelitas dokumen

## Ringkasan

Perubahan lokal mempertahankan versi 0.0.1. Pengukuran mengacu pada commit awal 1e59ac8 dan build kerja. Uji siklus memakai DOM simulasi, uji visual memakai Chrome. Hasil satu fixture visual tidak mewakili semua browser atau seluruh dokumen.

## Reproduksi, penyebab dan perubahan

Masukkan gabungan format, grid dan attributes dari scripts/fixtures/fidelity.mjs ke editor awal dan ambil HTML. Pada build awal atribut paragraf dan sel dibatasi pada properti internal, tabel selalu membungkus baris dengan tbody dan penanda mentah di antara baris rentan dipindahkan oleh parser HTML.

| Pemeriksaan aktual | Awal | Sesudah |
|---|---|---|
| Font paragraf contoh | font-size hilang | 11pt |
| Kolom eksplisit pada grid | 0 col | 3 col dengan lebar 30%, 5%, 65% |
| Sel pertama | padding dan border hilang | 4px dan 1px solid hitam |
| data-section | hilang | s |
| Token name dalam sel | teks utuh | token atom opsional, teks utuh saat ekspor |
| Total dist/lib dan dist/browser, termasuk CSS dan notices | 3.914.398 byte | 2.987.885 byte |
| IIFE tanpa kompresi | 1.300.231 byte | 1.335.781 byte |

Tiptap diimpor sebagai dependensi pada paket React. Total berkas distribusi di atas tidak mengukur unduhan dependensi transitive maupun total JavaScript yang dijalankan konsumen. Bundle standalone tetap menyertakan dependensinya.

## Berkas dan kontrak

- fidelity.ts, documentFile.ts, documentNodes.ts, formatting.ts dan extensions.ts menangani parsing, kebijakan resource, CSS, atribut, token, kontrol transaksi dan serialisasi. tableCommands.ts dan TableLayoutTab.tsx memperbarui metadata lebar kolom.
- AksaraDoc.tsx, runningParts.ts, control.tsx, browser.tsx, library.ts, DocumentActions, StatusBar dan TabBar menghubungkan callback, snapshot, kontrol eksternal, fitur dan mode HTML. Kontrak publik terletak di types/integration.d.ts dan types/index.d.ts. Tidak ada generator deklarasi baru. Tes konsumen menguji import tipe dan callback.
- flow.ts, PageSheet.tsx, print.ts dan index.css menangani pemisahan halaman dan ukuran paragraf kosong. word/exportDocx.ts menambahkan representasi teks placeholder dan peringatan untuk metadata HTML tertentu.
- package.json, package-lock.json, tsconfig.json dan vite.config.ts mengatur dependensi dan verifikasi. scripts/ memuat pengujian. Contoh yang dapat dijalankan ada di examples/integration.

Lihat [API](editor-api.md) untuk ref, layout, history, event dan metode ekspor. [Panduan migrasi](migration-guide.md) menjelaskan kompatibilitas saved document, versi plugin dan perubahan elemen penutup.

## HTML, JSON dan keamanan

Setiap fixture diimpor, hasil pertama dibandingkan dengan atribut dan struktur terpilih, lalu dilakukan sepuluh siklus HTML dan pemulihan dari JSON. Pengujian meliputi tabel bertingkat, caption, section, colspan, rowspan, heading, section template, row loop, gambar, atribut pilihan, unit campuran, slot dan daftar. Perbandingan stabilitas mengacu pada hasil kanonis pertama. Tes tambahan memasang Node Tiptap dan memeriksa header/footer, kebijakan blok, paste, sumber tidak tepercaya, multi-instance, penyisipan token dan isolasi perubahan.

Temuan iterasi yang sudah diperbaiki meliputi p tambahan dari trailingNode, shorthand CSS pada JSDOM, metadata lebar numerik, urutan atribut gambar, integrasi galeri tanpa provider dan simulasi paste tanpa ClipboardEvent global. Pemeriksaan resource menggunakan origin uji yang dicegat di Chrome. Tidak ada permintaan ke origin tersebut pada skenario uji. Ini bukan audit penetrasi.

## Cetak dan visual

Uji awal menemukan p kosong berdampak 0 px pada HTML dan 24 px pada hasil native. Selisih posisi tabel mencapai 28 px setelah perhitungan margin. Pseudo-element pada paragraf kosong di kolom cetak membuat tinggi baris ekuivalen. Pada uji perbaikan, posisi tabel sama pada y 168,375 CSS px dan lebar sel 180,203125, 30,03125, 390,453125 px. Hasil original, round dan native masing-masing satu halaman. Ekstraksi teks ketiganya menghasilkan “Alpha beta Gamma Name : {{name}}”. Tidak ada piksel melampaui toleransi pada perbandingan screenshot dan raster PDF. Tiga jalur memakai template halaman dan CSS yang sama. Detail metode ada di [testing.md](testing.md).

Uji terpisah membuka tabel panjang, memeriksa pengulangan header, 53 baris agenda, nomor halaman, urutan dan pola warna. Uji beban dua editor memeriksa isolasi read-only, 12 tabel, 12 gambar dan 300 token. Marker dihitung dari teks tampak karena atribut HTML juga menyimpan nilai token.

## Batas dan pekerjaan lanjutan

- Tinjau matriks [HTML](supported-html.md) dan [CSS](supported-css.md). Preservasi tidak mencakup seluruh HTML, CSS eksternal, bentuk mentah caption, beberapa kelompok colgroup atau marker yang terpecah lintas mark. Perlu lebih banyak fixture dari Office nyata dan pengujian Chrome, Safari dan Firefox.
- Pemisahan baris sangat tinggi dibatasi pada isi teks yang didukung. Preview dapat melaporkan overflow dan ekspor mandiri dapat menolak dokumen. Widow/orphan dan keep-with-next merupakan pendekatan berbasis geometri. Belum ada jaminan tinggi header kustom atau rendering font lintas OS.
- Kebijakan atribut dan resource tidak mencakup kode ekstensi tidak tepercaya. Pemeriksaan source terbatas. Aturan pemindahan dan penggantian konten bersarang, copy dan seleksi belum diuji di semua jalur native browser. Tetap terapkan otorisasi server.
- Dukungan DOCX bersifat konversi sebagian. Simpan JSON untuk struktur dan HTML sumber untuk template yang tidak didukung. Tidak ada jaminan DOCX pihak ketiga identik secara visual.
- Prioritas lanjutan mencakup pemecahan baris berisi objek dan validasi sintaks tambahan, isolasi penuh perintah kustom, pengukuran React produksi dan matriks visual lebih luas. Tidak semua kombinasi properti ribbon, ekstensi dan perintah diuji.

## Pengukuran browser

Satu pengambilan sampel Chrome, viewport 1280 × 900 dengan skala perangkat 1. Angka dalam milidetik dan bergantung pada beban mesin. Jumlah halaman dipastikan dengan menghitung elemen halaman hasil getPrintHTML. Setiap halaman memakai pemisah eksplisit dan tiga placeholder.

| Halaman | setHTML | getHTML | getPrintHTML |
|---|---:|---:|---:|
| 1 | 4,3 | 0,2 | 19,5 |
| 10 | 9,4 | 0,9 | 36,8 |
| 50 | 26,3 | 6,5 | 84,6 |
| 100 | 43,4 | 9,0 | 174,6 |

Uji campuran tujuh halaman mempertahankan 300 marker dan semua 12 tabel. Mount dua editor 731,7 ms, analisis 16,3 ms, setHTML 153,7 ms, jeda dua frame 503,9 ms, median 20 perintah insertText 2,2 ms, serialisasi 20,8 ms, persiapan HTML cetak 386,4 ms, heap perkiraan 18.200.000 byte. Angka ini satu sampel selama pengujian lain berlangsung. Waktu dua frame mencakup penjadwalan dan pekerjaan browser lainnya. Pengukuran React terpisah dicatat di bawah.

## Performa transaksi

Node v24.19.0, 3.000 paragraf dan 87.300 kata. scripts/benchmark.mjs mengambil median waktu per transaksi dalam milidetik setelah pemanasan.

| Operasi | Awal | Sesudah | Sesudah ketika tes lain berjalan |
|---|---:|---:|---:|
| Menghitung ulang dokumen tanpa perubahan | 0,0005 | 0,0005 | 0,0008 |
| Mengedit | 0,6394 | 0,3908 | 1,0906 |
| Mengedit dengan pencarian aktif | 3,9817 | 3,6687 | 5,4313 |
| Navigasi sambil menghitung kata | 0,1301 | 0,1082 | 0,2644 |

Beban mesin memengaruhi hasil. Pengukuran ini hanya mencakup transaksi ProseMirror dengan plugin yang dipasang oleh benchmark. Angka tersebut tidak membuktikan percepatan impor HTML atau render React.

## Verifikasi distribusi

- Build demo, pustaka ESM dan CommonJS, serta standalone IIFE menghasilkan artefak produksi. Chunk demo terbesar 441,27 kB. IIFE berukuran 434,92 kB dengan gzip.
- scripts/build.mjs memproses satu stylesheet dengan Tailwind dan PostCSS sekali untuk semua target dalam satu proses. SHA-256 CSS demo, pustaka dan standalone sama dengan hasil masing-masing sebelum perubahan proses build. Vite tetap membuat daftar lisensi pihak ketiga. Pada beberapa percobaan muncul PLUGIN_TIMINGS untuk pemrosesan CSS atau pembuatan daftar lisensi. Tidak ada perubahan ambang batas atau penyaringan peringatan.
- npm test mencakup pemeriksaan TypeScript, contoh integrasi, tes lama, regresi baru, mount standalone dan instalasi TGZ ke proyek sementara. Pemeriksaan konsumen mencakup deklarasi publik, ESM, CommonJS, SSR, CSS, entry standalone dan build React produksi.
- Pengujian terpisah menggunakan Chrome, contoh React Strict Mode dan Next.js 16.5.3 App Router dengan React 19.3.1. Build produksi Next.js dan alur editor, halaman, cetak, template, DOCX, CSV, JSON serta XLSX berhasil dengan paket lokal.
- Tidak dilakukan publikasi npm, push ke GitHub atau perubahan versi. Konsumen npm yang sudah memasang versi demo tidak otomatis menerima perubahan lokal ini.

## Hasil siklus awal

- npm test selesai dengan kode keluar 0. Sebanyak 113 tes lulus, 0 gagal dan 0 dilewati. Terdapat 79 tes sebelumnya dan 34 tes fidelitas, termasuk 25 dari 25 fixture yang lulus pemeriksaan sepuluh siklus. Tidak ada fixture gagal pada pemeriksaan yang dijalankan. Pemeriksaan atribut terpilih dan stabilitas HTML tidak membuktikan preservasi setiap detail sumber.
- npm run build pada rangkaian terakhir selesai tanpa error atau warning untuk ketiga target. npm hanya menampilkan pemberitahuan versi patch baru. Build produksi dan tes Next.js juga selesai dengan kode keluar 0.
- Paket verifikasi lokal ada di releases/fidelity/verified. TGZ 903.350 byte berisi 30 berkas. SHA-256 hasil instalasi uji React dan paket yang dipasang di Next.js sama, yaitu E818F152D5645FCD8CB2055362756D001E1E2D942C32871B567EA82E88F506F4. Keempat berkas dalam ZIP standalone dibandingkan byte per byte dengan hasil build.

## Siklus lanjutan sesuai spesifikasi

Lihat [checklist](DOCUMENT-FIDELITY-CHECKLIST.md) untuk pemetaan 17 fase. Angka distribusi dan hash di bagian sebelumnya berlaku bagi siklus awal.

| Pemeriksaan | Sebelum | Sesudah |
|---|---|---|
| Isi sel DOCX pada fixture baru | null | #f8d012, padding empat sisi, tiga garis dan vertical-align dipertahankan |
| Pemindahan blok di dalam kutipan dengan movable false | berhasil | ditolak, penyuntingan yang diizinkan tetap berhasil |
| Tag bersilangan dalam sumber | tidak dilaporkan | lokasi 2:14, isi lama tetap tersimpan |
| Baris sangat tinggi pada versi awal pemisahan di halaman tanpa DOCTYPE | 672 dari 900 kata di PDF | 900 dari 900 pada Chrome dan Edge, dengan dan tanpa DOCTYPE |
| Perbandingan visual satu halaman | Chrome | Chrome dan Edge, 0% piksel melampaui ambang pada screenshot dan raster PDF |

Pemisahan dilakukan pada fragmen pengukuran. Widget dan dekorasi editor menjaga dokumen sumber tetap utuh. Pengukuran tabel dalam mode quirks sebelumnya memakai font dan perilaku spasi yang berbeda dari HTML cetak. Aturan pewarisan eksplisit menyamakan keduanya. Empat PDF tabel panjang masing-masing menghasilkan enam halaman, header berulang, satu sel pendek, satu placeholder dan satu baris penutup. Verifikasi membandingkan urutan w0000 sampai w0899 dari PDF, bukan hanya isi DOM.

Tes React Profiler pada contoh pengembangan Strict Mode mencatat 10 commit dalam rangkaian lima karakter dengan interval 80 ms dan jeda akhir 350 ms. Jumlah actualDuration 560,6 ms tanpa mount ulang. Angka tersebut mencakup seluruh pohon contoh dan pekerjaan efek. Uji campuran terakhir mencatat median insertText 1,6 ms dan persiapan cetak 233,4 ms. Benchmark transaksi terakhir menghasilkan 0,0006 / 0,5683 / 6,1480 / 0,1722 ms mengikuti urutan tabel sebelumnya. Pencarian aktif lebih lambat pada sampel ini. Beban mesin berubah antar pengukuran.

Chrome dan Edge memakai mesin Chromium. Hasil ini tidak memverifikasi Firefox, Safari atau mesin cetak fisik. Pemisahan baris berisi sel gabungan vertikal, objek kompleks, tinggi tetap dan tata letak multikolom ekstrem masih terbatas. Word dapat membulatkan ukuran ke twip, menyederhanakan border dan mengubah tema tabel. Validasi tag berpasangan membantu mendeteksi kesalahan, bukan pemeriksa HTML lengkap. Proteksi editor tidak menggantikan otorisasi server.

### Regresi ekspor yang ditemukan pada verifikasi akhir

Pemeriksaan teks DOM terhadap HTML asli mendeteksi tambahan label antarmuka Page break pada fixture agreement dan breaks. Serializer kini mempertahankan atribut pemisah pada div kosong. Tes baru membandingkan teks hasil impor pertama dengan sumber, jumlah pemisah dan atributnya, serta stabilitas selama sepuluh siklus. Kedua kasus lulus dalam pengujian ulang seluruh 25 fixture. Pengujian ini memeriksa teks DOM dan atribut yang dipilih, tidak membuktikan semua properti CSS di seluruh platform.

## Verifikasi akhir siklus lanjutan

- npm run build dan npm test berhasil, exit 0 tanpa error atau warning. Sebanyak 117 tes lulus, tidak ada kegagalan atau tes yang dilewati. Terdapat empat tambahan sejak siklus awal, yaitu gaya sel Word, pemisahan baris, perpindahan blok bersarang dan diagnosis sumber. Tes fixture juga diperketat.
- Build demo terbesar 441,27 kB per chunk. Distribusi lib dan browser 3.005.903 byte, termasuk notices. IIFE 1.341.052 byte atau 437,03 kB gzip.
- React produksi, SSR, TypeScript, ESM, CommonJS, standalone dan Next.js App Router berhasil. Paket React dan paket yang diuji di Next.js identik dengan SHA-256 DBA57BFF02455BBE16EBA8F0E898B9984F888255A9ECA692092E0ABAFE74B311. Arsip 909.691 byte, 30 berkas, diperiksa terhadap workspace. ZIP standalone berisi empat berkas yang dibandingkan dengan dist. Lokasi lokal releases/fidelity/spec. Log perintah utama releases/fidelity/spec-build.log dan releases/fidelity/spec-test.log.
- Tidak ada fixture gagal pada rangkaian akhir. Cakupan dan batas uji di atas tetap berlaku. Versi 0.0.1, tanpa publikasi dan tanpa push.

## Verifikasi lanjutan tabel kompleks dan DOCX

Setelah siklus 117 tes, empat regresi baru menghasilkan total 121 lulus dan 0 dilewati. npm test dan npm run build terpisah selesai dengan exit 0 tanpa error atau warning. Notifikasi patch npm hanya bersifat informasi. Pengujian konsumen terakhir mencakup instalasi tarball, TypeScript, ESM, CommonJS, SSR, CSS, standalone dan produksi React. Log berada di releases/fidelity/complex-final-test.log dan complex-final-build.log.

| Kasus | Sebelum | Sesudah |
|---|---|---|
| Grup rowspan lebih tinggi dari halaman | Tidak dapat dipecah | 84 baris, colspan dua, empat halaman dan satu label Region |
| Baris campuran | Pemisahan ditolak saat ada blok nonteks | 620 kata, daftar, gambar dan tabel bersarang, lima halaman |
| Caption dan grid Word | Caption hilang dan lebar disederhanakan | Caption, perataan kanan, header gabungan dan lebar 30%, 5%, 65% lulus impor ulang |
| Tabel Word bersarang | Perkiraan awal 529 dan 1586 twip | 720 dan 2160 twip dari sel induk 2880 twip |

Chrome 150, Firefox 153 dan Playwright WebKit 26.5 pada Windows lulus dua kasus tabel kompleks. Saat peluncuran Firefox pertama, editor belum siap dalam 30 detik. Uji ulang tanpa memperpanjang batas waktu lulus, termasuk pada build akhir. Pada Firefox dan WebKit, uji 900 penanda menghasilkan enam halaman, hitungan 1/10/50/100 halaman sesuai, dan piksel melewati ambang pada contoh satu halaman 0% dibandingkan baseline masing-masing mesin. PDF Chrome berisi seluruh 84 baris dan 620 kata berurutan. Tidak ada PDF Firefox maupun WebKit yang diklaim.

Safari asli belum diuji karena host Apple atau layanan pengujian Safari tidak tersedia. Halaman lokal releases/fidelity/cek-tabel.html lulus di Playwright WebKit. Batas tersisa meliputi objek tunggal melebihi halaman, baris individual terlalu tinggi di dalam kelompok rowspan dan pembulatan satuan saat konversi Word. Pembukaan di Microsoft Word desktop belum diuji.

## Gambar dan Picture Format

Tombol Home sebelumnya hanya memperbarui paragraf dan judul. Perintah gambar kini mempertahankan seleksi node saat meratakan, mengganti ukuran dan memutar. Gambar baru mengikuti perataan paragraf bila tersedia. Pegangan dan tab tidak menjadi bagian dari konten. Perubahan ukuran saat menyeret dicatat sebagai satu transaksi setelah dilepas.

Pada Chrome, Firefox dan WebKit, PNG uji bertambah dari sekitar 331 ke 411 CSS px saat ditarik dan mempertahankan rasio 2:1. Pengujian juga memperkecil gambar pada zoom 110%, menetapkan lebar 6 cm, memeriksa perataan Home, pintasan, perubahan float, bingkai, sepia, HTML setelah dibuka ulang, posisi cetak dan mode baca. Uji berkas memeriksa pembacaan ulang ukuran serta rata kanan DOCX. Efek dan bingkai CSS belum dikonversi ke Word. Lihat [cara menguji](testing.md).

Build terpisah dan npm test selesai dengan exit 0 tanpa error atau warning. 123 tes lulus, 0 gagal, dibatalkan atau dilewati. Pengujian konsumen paket berhasil. Notifikasi versi patch npm bersifat informatif. Versi tetap 0.0.1.

## Crop to Shape, Remove Background dan 3-D Rotation

Delapan bentuk dan enam proyeksi menghasilkan PNG berbeda pada Chrome, Firefox dan WebKit Windows. Tes mencakup kuas, pembatalan, transparansi, pemulihan gambar dasar, HTML cetak dan kesamaan byte media DOCX. Tes terpisah memeriksa toleransi dan metadata HTML/JSON. Lihat [cara menguji dan batasan](testing.md).

npm run build dan npm test selesai dengan exit 0 tanpa error atau warning. 125 tes lulus, termasuk regresi baru, tanpa tes gagal atau dilewati. Pengujian standalone dan konsumen paket berhasil. Versi tetap 0.0.1.

## Gambar DOCX dengan properti DrawingML

Ekspor PNG datar untuk bentuk dan proyeksi diganti dengan gambar dasar dan properti Word. Chrome, Firefox dan WebKit Windows lulus skenario scripts/picture-browser.mjs. Di Word 16.0 untuk Windows, pengujian otomatis mengubah gambar inline menjadi Shape untuk mengakses ThreeD melalui COM. Word membaca X 33°, Y 1° dan kedalaman 4 pt. Setelah pengubahan dan penyimpanan, Word membaca ulang lebar 170 pt, kedalaman 8 pt dan Y 25°. AksaraDoc membuka hasil Word di Chrome dengan X 33°, Y 25°, kedalaman 8 pt, warna transparan FF0000, bentuk oval, Brighten dan garis 2 px. Uji terpisah di Word juga mengubah pemotongan sisi, kecerahan dan ketebalan garis. Impor AksaraDoc belum menerapkan potongan sisi bebas dari Word. Penghapusan latar dengan kuas disimpan dalam piksel, sementara mode warna transparan mempertahankan gambar asli.

npm test dan npm run build selesai dengan exit 0 tanpa error atau warning. 127 tes lulus, 0 gagal, dibatalkan atau dilewati. Standalone dan uji konsumen paket lulus. Versi tetap 0.0.1.

## Penyuntingan ulang sapuan dan potongan sisi bebas

Pengujian Word 16.0 pada Windows menggunakan gambar uji 480 × 240 yang sebelumnya disunting dengan Keep. Word membuka satu bagian XML kuas. Setelah Word memotong 36 pt kiri, 18 pt atas, 18 pt kanan dan 9 pt bawah, AksaraDoc membaca srcRect 10000,10000,5000,5000 dan menampilkan 408 × 204 piksel. Undo brush mengubah alfa sampel dari 255 ke 0. Setelah Keep Changes dan ekspor ulang, keempat nilai sama. Reset side crop memulihkan lebar 480 piksel.

Pengujian Chrome, Firefox dan WebKit mencakup pemulihan sapuan dari HTML dan DOCX, Undo dan Redo, potongan asimetris, penghapusan riwayat dan pemulihan sumber. Pengujian berkas memeriksa persentase, potongan negatif dan batas data kuas. Riwayat sapuan dapat disunting kembali di AksaraDoc. Word menampilkan hasil PNG. Lihat [batasan dan prosedur](testing.md).

npm run build dan npm test selesai dengan exit 0 tanpa error atau warning. 129 tes lulus, 0 gagal, dibatalkan atau dilewati. Standalone dan instalasi paket lulus. Versi tetap 0.0.1.

## Efek Remove Background asli Word

Pengujian melalui antarmuka Word 16.0 di Windows pada salinan WordBrushCheck.docx menunjukkan tanda plus dan minus hasil ekspor. Delete Mark menghapus tanda Keep di kiri atas. Mark Areas to Keep menambah tanda pada huruf A. Setelah Keep Changes dan penyimpanan, koordinat foregroundMark baru adalah 23958,41667 dalam satuan DrawingML. AksaraDoc membacanya sebagai piksel 115,100 pada gambar 480 × 240 dan mengekspor kembali koordinat tersebut. Tanda Remove tetap ada.

Ekspor menyertakan pratinjau transparan dan gambar sumber melalui relasi hdphoto. Jika riwayat dimatikan, ekspor tidak menyertakan lapisan sumber atau XML kuas. Tepi setelah Word menghitung ulang dapat berbeda karena Word memakai segmen panduan dan AksaraDoc memakai kuas beradius. Uji browser Chrome, Firefox dan WebKit lulus. Lihat [cara menguji](testing.md).

npm test dan npm run build selesai dengan exit 0 tanpa error atau warning. 130 tes lulus, 0 gagal, dilewati atau dibatalkan. Uji standalone dan konsumen paket lulus. Versi tetap 0.0.1.

## Pengukuran tepi gambar di Word 16.0 Windows

Pada contoh AksaraDoc 480 × 240, versi dengan dan tanpa Add edge guides for Word memiliki kanal alfa identik setelah Word membuka dan menyimpan berkas. Pengujian menggeser batas kiri efek sebesar 0,1% lalu mengembalikannya ke nol untuk memicu penghitungan ulang. Jumlah selisih absolut alfa terhadap PNG semula dibagi 255 adalah 2367,37 piksel ekuivalen tanpa panduan dan 905,56 dengan panduan, turun 61,7% pada contoh ini. Nilai tersebut tidak menjamin kesamaan piksel untuk gambar lain atau suntingan yang mengubah area pilihan.

AksaraDoc membuka kembali hasil Word dan membaca 2 tanda manual dan 91 panduan. Ekspor ulang tanpa suntingan mempertahankan byte PNG hasil Word. Chrome, Firefox dan WebKit lulus pengujian ekspor kedua mode. Lihat [prosedur pengujian](testing.md).

npm test dan npm run build selesai dengan exit 0 tanpa error atau warning. 131 tes lulus, 0 gagal, dilewati atau dibatalkan. Uji standalone dan konsumen paket lulus. Versi tetap 0.0.1.

## Perbandingan saat Word menghitung ulang Remove Background

Word 16.0 di Windows membuka dan menyimpan sembilan DOCX tanpa mengubah kanal alfa pratinjau. Penggeseran sementara batas kiri seleksi memicu segmentasi ulang. Setiap baris membandingkan sumber yang sama dengan penanda manual saja (jika ada), dengan panduan pada resolusi asli, dan dengan panduan pada salinan kerja 3×.

| Gambar sintetis | Selisih tanpa panduan | Panduan 1× | Panduan 3× | Penurunan dari 1× | Soft IoU 3× |
|---|---:|---:|---:|---:|---:|
| Teks dan kuas | 2367,37 | 905,56 | 656,54 | 27,5% | 89,63% |
| Kurva dan lubang | 1597,45 | 651,75 | 446,89 | 31,4% | 98,64% |
| Garis tipis | 2170,25 | 2297,33 | 1931,26 | 15,9% | 90,63% |

Selisih dinyatakan dalam piksel buram ekuivalen. Soft IoU mengukur keseluruhan mask. Angka ini tidak menjamin tepi identik untuk gambar lain atau suntingan kuas berbeda. Batas pembesaran salinan kerja adalah 1800 piksel per sisi dan 2,4 megapiksel. Sumber asli AksaraDoc tetap berada di XML khusus saat riwayat aktif. Log pengukuran ada di `releases/fidelity/word-new.log`.


## Verifikasi kontrol penyuntingan

Chrome, Firefox dan WebKit lulus uji interaksi setelah build. Pengujian mencakup zoom melalui simulasi roda dan gestur, paragraf dengan spasi tepat 18 pt, galeri daftar, pemotongan sisi kanan sebesar 25%, ekspor dan pemulihan sumber. Belum ada pengujian trackpad fisik atau aplikasi Safari. npm test lulus 134/134 dan npm run build berhasil tanpa error atau warning. Pengujian standalone dan konsumen paket juga lulus.

## Bingkai gambar persegi di Word 16.0 Windows

Word membuka kedua DOCX dari pengujian Chrome dengan bingkai 165,75 × 165,75 pt. PictureFormat.Crop menunjukkan gambar sumber 165,75 × 82,875 pt untuk Fit dan 331,5 × 165,75 pt untuk Fill. Keduanya mempertahankan proporsi sumber 2:1. Pengukuran ini memakai satu contoh tanpa efek 3D.
