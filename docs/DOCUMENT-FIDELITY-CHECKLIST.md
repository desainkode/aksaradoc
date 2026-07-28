# Checklist fidelitas AksaraDoc

Spesifikasi utama [DOCUMENT-FIDELITY-SPEC.md](DOCUMENT-FIDELITY-SPEC.md), §5–21. Gunakan §24 untuk urutan prioritas di dalam fase. Basis 1e59ac8, versi 0.0.1, tanpa publish atau push. [Audit](document-fidelity-audit.md) dan [hasil](document-fidelity-results.md). Siklus awal selesai dengan 113 tes. Daftar berikut melacak verifikasi ulang dan perbaikan lanjutan. Centang menandai verifikasi pada cakupan yang dicatat, bukan jaminan untuk semua dokumen.

- [x] Audit arsitektur, API, skema, paket, alur impor dan cetak. Bandingkan dokumen asli dengan lampiran, SHA-256 1283E05F8AC02700C3E39DA83209D9235269BA8C20A5B248B580BFEA56D47FB5.
- [x] F1 HTML dan JSON | fidelity.test.mjs · format, letter, order, nested, minutes
- [x] F2 CSS | fidelity.test.mjs · format, units, edits preserve
- [x] F3 Tabel dan DOCX | grid, merged, invoice, files.test.mjs, rowFlow
- [x] F4 Atribut dan node | attributes, extension, opaque fallback
- [x] F5 Ekstensi | custom extension, consumer ESM dan CJS
- [x] F6 Template | conditional, repeat, approval, token typing
- [x] F7 Proteksi | permissions, read-only
- [x] F8 API eksternal | controlled values, external selection
- [x] F9 Ribbon | disabled feature, fidelity-browser.mjs · Extra
- [x] F10 Header, footer, layout | saved document, files.test.mjs
- [x] F11 Pagination dan cetak | pagination.test.mjs, fidelity-browser.mjs
- [x] F12 Source | fidelity-browser.mjs · Apply, Cancel, invalid
- [x] F13 Laporan kompatibilitas | strict imports, opaque fallback
- [x] F14 Keamanan | blocked resources, fidelity-stress.mjs
- [x] F15 Performa | performance.test.mjs, benchmark.mjs, fidelity-stress.mjs
- [x] F16 Regresi | npm test, Chrome, Edge, compare-fidelity.py
- [x] F17 Integrasi | typecheck, package-test.mjs, examples/integration, Next.js

## Catatan untuk melanjutkan

Mulai dari fase pertama yang belum tercentang. Periksa git diff dan simpan perubahan lokal. Jalankan tes terarah setelah perbaikan dan catat hasil sebelum pindah fase. Log pengujian ada di releases/fidelity. Setelah perubahan runtime selalu bangun ulang dist sebelum menjalankan fidelity.test.mjs.

F1 · p12.log, 25 fixture lulus sepuluh siklus dan pemulihan JSON.

F2 · p12.log, 27/27 termasuk unit campuran dan isolasi edit.

F3 · p3files.log 14/14 dan p3-10.log 34/34. Warna DOCX hilang sebelum perubahan. Impor ulang kini mempertahankan properti sel. Potongan teks diuji dengan emoji, mark dan sel pendek. Cek DOM di F11.

F4 · p3-10.log lulus, attributes, extension dan opaque fallback.

F5 · p3-10.log lulus, Node kustom dan perintah eksternal.

F6 · p3-10.log lulus, marker tabel, kondisi bersarang, delimiter dan undo.

F7 · p7-10.log 6/6. Regresi pemindahan blok bersarang gagal sebelum perbaikan dan lulus setelah validasi jalur.

F8 · p7-10.log 6/6. Seleksi, undo, nilai terkontrol dan langganan lulus.

F9 · p7-10.log 6/6. File menu dinonaktifkan pada mode baca. Perintah ribbon kustom juga diuji kembali di browser pada F12.

F10 · p7-10.log 6/6. Snapshot, header, footer dan layout lulus.

F11 · 7 tes pagination lulus. Empat PDF, Chrome dan Edge masing-masing dengan dan tanpa DOCTYPE, 6 halaman, 900/900 penanda, tanpa overflow. Sebelum perbaikan CSS terdapat 672/900 penanda di PDF quirks.

F12 · p12-browser.log, tag bersilangan ditolak, Restore dan Cancel menjaga HTML asli, Apply dan perintah kustom lulus.

F13 · p12-14.log 4/4. Lokasi tag bersilangan 2:14, atribut kutip dan komentar diterima, strict tidak mengganti dokumen.

F14 · p12-14.log dan p14.log lulus untuk HTML, paste, JSON, dua editor dan origin terlarang. Batas kepercayaan ekstensi ada di security.md.

F15 · perf.log 4/4. React Profiler dalam Strict Mode mencatat 10 commit untuk lima karakter, 560,6 ms total, tanpa remount. current-benchmark.json mencatat 3.000 paragraf.

F16 · 117/117, 0 dilewati. 25 fixture dengan teks sumber dibandingkan langsung, 10 siklus dan JSON. Verifikasi PDF, screenshot dan posisi pada Chrome serta Edge lulus setelah build akhir.

F17 · npm test dan npm run build exit 0 tanpa error dan warning. TGZ React identik dengan TGZ Next.js, 30 berkas cocok. Standalone ZIP 4 berkas cocok. Contoh Strict Mode dan deklarasi TypeScript lulus.

## Penerimaan §23

Hasil berikut berlaku pada fixture yang didukung, jalur dan browser yang diuji. Cakupan visual terdiri atas contoh satu halaman dan tabel panjang. Baca batasan di [laporan](document-fidelity-results.md) sebelum memperluas jaminan ke dokumen lain.

- [x] Existing tests tetap lulus.
- [x] TypeScript typecheck lulus.
- [x] Production build berhasil.
- [x] Library build berhasil.
- [x] Standalone build berhasil.
- [x] Package consumer test berhasil.
- [x] Existing saved documents dapat dibuka.
- [x] Existing public API tetap dapat digunakan.
- [x] Tidak ada silent content loss untuk supported HTML.
- [x] Tidak ada silent placeholder loss.
- [x] Tidak ada silent custom node loss.
- [x] Supported percentage widths dipertahankan.
- [x] Supported absolute units dipertahankan.
- [x] Supported borders dipertahankan.
- [x] Cell padding dipertahankan.
- [x] Table structure dipertahankan.
- [x] Colspan dan rowspan dipertahankan.
- [x] Header/footer dapat disimpan dan dimuat kembali.
- [x] Layout dapat disimpan dan dimuat kembali.
- [x] Custom extensions dapat diregistrasikan.
- [x] External ref API dapat digunakan.
- [x] Ribbon dapat dikonfigurasi.
- [x] Protected content dapat dikonfigurasi.
- [x] Source mode berfungsi.
- [x] Compatibility report berfungsi.
- [x] Unsupported content menghasilkan warning atau rejection.
- [x] Tidak ada executable HTML dari input tidak dipercaya.
- [x] Tidak ada pagination infinite loop.
- [x] Tidak ada unexpected blank pages pada fixtures.
- [x] Tidak ada missing content pada PDF fixtures.
- [x] Minimal 25 representative fixtures tersedia.
- [x] Visual regression tests tersedia.
- [x] PDF regression tests tersedia.
- [x] Performance benchmark tersedia.
- [x] Documentation diperbarui.
- [x] Known limitations didokumentasikan.

Riwayat F16. Dua kasus agreement dan breaks pada breaks-before.log memperlihatkan label Page break ikut dalam teks. Serializer diperbaiki dan breaks-after.log lulus 26/26. Log dan checksum sudah diperiksa pada F17.

## Lanjutan F3, F11 dan F16

- [x] F3 · Tambahkan kasus daftar dan tabel bersarang, rowspan lintas halaman dan DOCX dengan caption serta lebar persentase. Tiga tes baru gagal pada kode awal. Tambahkan kasus grid absolut bersarang, sebelumnya 529/1586 twip dan sekarang 720/2160. Seluruh 18 tes berkas lulus.
- [x] F11 · Uji 84 baris gabungan dan 620 kata dengan daftar, gambar dan tabel bersarang. Chrome, Firefox dan WebKit mempertahankan urutan serta jumlah isi tanpa overflow.
- [x] F16 · Bandingkan teks PDF Chrome dan screenshot Firefox 153 serta WebKit 26.5. Verifikasi tambahan 900 kata dan 1, 10, 50, 100 halaman.
- [ ] Safari asli · Belum ada host Apple atau akses layanan Safari di lingkungan Windows. Uji offline cek-tabel.html lulus di WebKit Windows. Catat hasil Safari secara terpisah setelah tersedia.
- [x] Verifikasi akhir tabel kompleks · npm test 121/121, konsumen paket dan npm run build exit 0 tanpa error atau warning. Lihat complex-final-test.log dan complex-final-build.log.

## Gambar dan Picture Format

- [x] F8 dan F9 · Pilih gambar saat penyisipan, buka tab kontekstual, hubungkan tombol perataan Home dan pintasan. Pastikan kontrol edit tidak muncul di mode baca.
- [x] F11 · Uji delapan pegangan, perubahan ukuran proporsional, zoom 110%, posisi kanan pada lebar 6 cm di HTML cetak serta impor ulang DOCX untuk ukuran dan posisi.
- [x] F16 · Uji regresi gambar dengan Chrome, Firefox dan WebKit. npm test 123/123, pemeriksaan instalasi paket dan npm run build lulus. Log lokal pic-final-test.log dan pic-final-build.log di releases/fidelity.

## Sunting piksel gambar

- [x] Crop to Shape dan 3-D Rotation menggunakan satu gambar dasar. Uji delapan bentuk dan enam proyeksi, gabungkan efek, buka kembali HTML dan pulihkan sumber tanpa kehilangan kualitas.
- [x] Remove Background memproses gambar secara lokal. Uji toleransi, area tertutup, kuas Keep dan Remove, Undo brush, Cancel, Keep Changes dan Undo.
- [x] Chrome, Firefox dan WebKit lulus scripts/picture-browser.mjs. Hasil gambar ada di HTML cetak dan isi PNG di DOCX cocok byte demi byte. WebKit dijalankan di Windows.
- [x] npm test 125/125 dan npm run build lulus tanpa error atau warning. Log lokal effects-final-test.log dan effects-final-build.log di releases/fidelity.

## Gambar yang dapat disunting di Word

- [x] Deteksi beberapa warna tepi, penghalusan transisi, pemilihan warna transparan yang bisa dibatalkan, rotasi X/Y dan kedalaman kustom.
- [x] Ekspor bentuk, kamera, kedalaman, warna transparan dan bingkai sebagai DrawingML. Impor ulang DOCX dengan pratinjau baru. Pengujian sebelumnya yang membandingkan PNG akhir diganti dengan pemeriksaan gambar dasar dan properti Word.
- [x] Chrome, Firefox dan WebKit Windows lulus scripts/picture-browser.mjs. Word 16.0 membuka, mengubah dan menyimpan dokumen uji. AksaraDoc membaca kembali perubahan Word.
- [x] npm test 127/127 dan npm run build berhasil tanpa error atau warning. Log word-final-test.log dan word-final-build.log di releases/fidelity.

## Kuas yang bisa disunting ulang dan potongan sisi Word

- [x] Simpan sumber dan sapuan aktif beserta pengaturan penghapusan latar dalam HTML, JSON dan XML khusus DOCX. Validasi batas sebelum memutar ulang. Sediakan Undo brush, Redo brush dan opsi membuang riwayat.
- [x] Terapkan srcRect empat sisi sebelum bentuk dan efek, pertahankan nilai saat ekspor, uji ruang negatif dan pemulihan tanpa membuang sapuan.
- [x] Chrome, Firefox dan WebKit di Windows lulus scripts/picture-browser.mjs. Dokumen brush.docx melalui Word 16.0 kembali ke AksaraDoc dengan riwayat kuas dan empat sisi utuh.
- [x] npm test 129/129 dan npm run build lulus tanpa error atau warning. Log lokal brush-final-test.log dan brush-final-build.log di releases/fidelity.

## Remove Background bawaan Microsoft Word

- [x] Simpan gambar asli melalui relasi hdphoto dan a14:imgLayer. Terjemahkan jalur kuas menjadi tanda foregroundMark dan backgroundMark. Pertahankan PNG untuk pratinjau dan XML riwayat untuk AksaraDoc.
- [x] Uji langsung di Word 16 desktop pada Windows. Pilih Delete Mark untuk tanda lama, buat tanda Keep baru dan simpan dengan Keep Changes. Verifikasi perubahan tanda saat impor dan ekspor ulang. Uji Reset Picture dan penghapusan riwayat.
- [x] npm test 130/130 dan npm run build berhasil tanpa error atau warning. Log native-final-test.log dan native-final-build.log di releases/fidelity.

## Konsistensi tepi gambar saat Word menghitung ulang latar

- [x] Buat panduan dari transparansi gambar, batasi hingga 96 tanda, sediakan pilihan untuk menonaktifkan dan pisahkan panduan dari riwayat kuas.
- [x] Uji celah, orientasi, batas koordinat dan penghapusan panduan di Word. Uji interaksi Chrome, Firefox dan WebKit lulus.
- [x] Word 16.0 Windows mempertahankan alfa saat membuka dan menyimpan. Penghitungan ulang pada gambar uji mengurangi selisih alfa 61,7%. Impor ulang ke AksaraDoc mempertahankan dua sapuan manual dan 91 panduan secara terpisah.
- [x] npm test 131/131 dan npm run build berhasil tanpa error atau warning. Log edges-final-test.log dan edges-final-build.log di releases/fidelity.

## Tepi gambar dan kontrol penyuntingan

- [x] Bandingkan tiga resolusi kerja dan kontrol tanpa panduan. Simpan sumber AksaraDoc, batasi ukuran, periksa ukuran cetak. Hasil sembilan berkas di Word 16.0 tercatat di document-fidelity-results.md.
- [x] Spasi khusus, inden, kerangka dan pemisahan halaman tersimpan sebagai atribut paragraf. Uji DOCX memeriksa atribut setelah impor.
- [x] Galeri bullet, nomor dan daftar bertingkat. Uji ekspor dan impor simbol, huruf dan penomoran.
- [x] Tambahkan Crop dengan delapan pegangan, pengaturan ulang, penyimpanan potongan sisi DOCX dan pemulihan sumber.
- [x] Terapkan slider tipis dan tangani zoom pada area dokumen.

- [x] Chrome, Firefox dan WebKit lulus scripts/picture-browser.mjs, termasuk simulasi Ctrl+wheel, gesturechange, gulir biasa, dialog paragraf, galeri dan seret sisi gambar. Trackpad fisik dan Safari belum diuji langsung.
- [x] npm test 134/134 dan npm run build berhasil tanpa error atau warning. Lihat releases/fidelity/interaction-final-test.log dan interaction-final-build.log. Versi tetap 0.0.1.

## Crop langsung pada halaman

- [x] Ganti dialog Crop dengan delapan pegangan pada lapisan seleksi gambar, area redup dan perintah Apply, Reset crop, Cancel di ribbon.
- [x] Verifikasi pergeseran area, tombol panah, Enter, Escape, klik di luar, Undo, membuka kembali potongan, dan ekspor DOCX.
- [x] Jalankan scripts/picture-browser.mjs di Chrome, Firefox dan WebKit termasuk rotasi 90 derajat pada zoom 110%. Log ada di releases/fidelity/{chrome,firefox,webkit}-crop.log.
- [x] npm test 134/134 dan npm run build berhasil tanpa error atau warning. Log crop-final-test.log dan crop-final-build.log di releases/fidelity. Versi tetap 0.0.1.

## Aspect Ratio, Fill dan Fit

- [x] Sediakan 11 rasio, Freeform dan penguncian rasio selama sesi Crop. Pertahankan ukuran bingkai saat berpindah antara Fill dan Fit.
- [x] Verifikasi geometri, pergantian pilihan, Undo, dan keluaran DOCX di Chrome, Firefox serta WebKit. Periksa kedua dokumen di Word 16.0 Windows.
- [x] npm test 135/135 dan npm run build berhasil tanpa error atau warning. Log ratio-final-test.log dan ratio-final-build.log di releases/fidelity. Versi tetap 0.0.1.
