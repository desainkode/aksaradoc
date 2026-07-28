# Menjalankan verifikasi

- npm ci lalu npm test menjalankan typecheck, unit, tiga build, fase A–D, tes spesifikasi, fidelitas, standalone dan instalasi tarball di direktori sementara.
- npm run test:fidelity setelah build menjalankan fixture di scripts/fixtures/fidelity.mjs, 10 siklus HTML, JSON, isolasi perubahan, API dan keamanan.
- npm run benchmark menggunakan transaksi ProseMirror dan 3.000 paragraf sintetis. Jalankan dalam kondisi beban yang setara.
- Sediakan modul playwright melalui NODE_PATH atau instal secara lokal untuk pengujian, serta Google Chrome. Jalankan node scripts/browser-check.cjs untuk alur editor dan npm run test:visual untuk perbandingan fixture. BROWSER_CHANNEL memilih channel browser.
- Dengan pypdf, Pillow dan pdftoppm di PATH, jalankan python scripts/compare-fidelity.py. Skrip memeriksa teks hasil ekstraksi, marker, jumlah halaman dan raster.

Perbandingan original, round dan native memakai kertas dan CSS yang sama. Hanya konten kolom fixture satu halaman diganti pada original dan round. Geometri maksimal berbeda 1 CSS px. Batas piksel berbeda 0,1% dengan selisih kanal lebih dari 12. Tidak ada normalisasi ukuran gambar. Ukuran halaman dibandingkan pada raster 96 dpi. Tes browser lain mencakup pratinjau dan tabel yang melintasi tiga halaman. Ini tidak mencakup semua kombinasi format atau perangkat cetak.

Contoh React tersedia pada /examples/integration/ setelah npm run dev. Untuk Next.js, pasang TGZ dari dist/verification ke App Router React 19, gunakan komponen klien dan impor CSS di layout.

Uji tambahan dengan node scripts/fidelity-stress.mjs memakai dependensi browser yang sama. Skenario memakai dua editor termasuk satu read-only, HTML yang berisi tag aktif dan URL jauh, paste, 12 tabel, 12 gambar data dan 300 token. Hasil JSON ditulis ke releases/fidelity/stress.json. Pengukuran dua frame adalah indikasi waktu layout, bukan durasi internal pagination eksklusif. Heap browser merupakan perkiraan, bukan pengukuran kebocoran.

## Pemeriksaan tambahan

- Jalankan node scripts/profile-example.cjs dengan Playwright untuk memprofil contoh Strict Mode. Instrumentasi hanya dipasang oleh server tes.
- Jalankan node scripts/fidelity-browser.mjs lalu python scripts/compare-fidelity.py dengan BROWSER_CHANNEL masing-masing chrome dan msedge. Gunakan FIDELITY_DIR berbeda untuk memisahkan hasil.
- Jalankan node scripts/tall-row.mjs pada masing-masing channel dengan QUIRKS kosong dan QUIRKS=1. Kemudian jalankan python scripts/verify-row.py. Tes memeriksa overflow, posisi teks editor, urutan kata PDF dan pengulangan header. Bukti tersimpan di releases/fidelity/chrome dan releases/fidelity/msedge.

## Tabel kompleks dan mesin browser

Jalankan npm run build, lalu node scripts/complex-browser.mjs untuk BROWSER_CHANNEL bernilai chrome, firefox dan webkit. Siapkan ketiga browser Playwright beserta Chrome. Untuk Firefox dan WebKit gunakan juga node scripts/fidelity-browser.mjs dengan FIDELITY_DIR masing-masing releases/fidelity/firefox dan releases/fidelity/webkit, serta node scripts/tall-row.mjs. Jalankan python scripts/verify-complex.py setelah semua artefak tersedia. Perbandingan screenshot menggunakan ambang yang sama dengan compare-fidelity.py. Playwright menghasilkan PDF hanya pada jalur Chromium. Uji Firefox dan WebKit memeriksa DOM cetak dan posisi geometri.

Jalankan node scripts/offline-table-check.mjs setelah build untuk membuat releases/fidelity/cek-tabel.html. Halaman ini memuat bundel lokal dan dua fixture tanpa server. Buka di Safari pada macOS atau iOS untuk menjalankan pemeriksaan dasar pagination, isi, overflow, dan pembentukan arsip Word. Hasil WebKit Playwright pada Windows harus dilaporkan terpisah dari Safari.

## Gambar dan perataan

Pilih Insert → Pictures → This Device. Editor memilih gambar setelah penyisipan. Klik kembali gambar yang sudah ada untuk membuka Picture Format. Pilih Left, Center, Right atau gunakan tombol perataan di Home. Saat gambar dipilih dan fokus berada di editor, Ctrl+L, Ctrl+E, Ctrl+R menjalankan perataan. Perataan menonaktifkan float dan mereset pergeseran horizontal. Klik teks untuk kembali menyunting.

Delapan pegangan mengubah ukuran secara proporsional, termasuk ketika zoom aktif. Seret pegangan atas untuk memutar, tahan Shift untuk kelipatan 15 derajat. Escape membatalkan seretan. Lebar dan tinggi dalam sentimeter saling mengikuti. Ukuran disimpan sebagai persentase lebar area teks atau sel (1–100%). Lebar fisik dapat berubah bila margin atau ukuran halaman berubah. Reset Picture & Size mengembalikan lebar bawaan 55%.

Wrap Text menyediakan Top and Bottom, Float Left dan Float Right. Pilih satu preset efek pada satu waktu. HTML editor dan hasil cetak mempertahankan efek dan bingkai. DOCX menyimpan ukuran, perataan paragraf, bingkai solid, ganda atau putus-putus serta efek Brighten, Darken, High Contrast, Black and White, Soft dan Shadow. Sepia, Vivid dan Negative belum diekspor. Dokumen dengan gambar mengambang dapat berbeda saat dibuka di Word.

### Crop to Shape, Remove Background dan 3-D Rotation

Klik gambar lokal dan pilih Picture Format. Crop to Shape menyediakan Oval, Rounded, Diamond, Triangle, Hexagon, Octagon, Star dan Arrow. Gabungkan dengan empat tampilan perspektif atau dua tampilan isometrik. No Crop dan No 3-D menonaktifkan masing-masing efek. HTML, JSON dan DOCX menyimpan gambar dasar agar bentuk dan sudut dapat diganti tanpa penurunan kualitas berulang. Bagian yang terpotong tetap ada dalam data tersebut. Jangan gunakan pemotongan untuk menyamarkan informasi rahasia.

Remove Background mendeteksi hingga delapan kelompok warna dominan dari tepi gambar. Edge softness memperhalus transisi. Klik latar pada pratinjau untuk mengganti sampel, sesuaikan Tolerance dan gunakan Keep atau Remove untuk mengoreksi hasil. Secara bawaan hanya warna serupa yang terhubung ke tepi atau titik sampel yang dihapus. Centang Remove matching colors everywhere untuk mencakup area tertutup. Keep Changes menyimpan hasil. Buka kembali Remove Background untuk mengubah sapuan Keep dan Remove, Undo brush, Redo brush atau Restore background. Riwayat yang disimpan berisi sapuan aktif, ukuran kuas, sampel, toleransi dan pengaturan tepi. Reset Picture mengembalikan gambar asli bila riwayat tersedia.

Pemrosesan berlangsung lokal untuk PNG, JPEG, WebP dan GIF tertanam sampai 12 megapiksel dan 8192 piksel per sisi, mengikuti batas sumber daya dokumen. Pratinjau piksel bersifat statis. **Keep original and brush history in file for editing** aktif secara bawaan. HTML, JSON dan DOCX menyimpan gambar asli, termasuk latar yang disembunyikan. Untuk menyimpan hasil kuas saja, hapus centang, pilih Keep Changes dan simpan dokumen baru. Periksa salinan sebelumnya bila latar berisi informasi sensitif.

Untuk menyunting di Microsoft Word desktop, biarkan opsi penyimpanan riwayat aktif saat memilih Keep Changes di AksaraDoc. Ekspor DOCX, pilih gambar, lalu buka **Picture Format > Remove Background**. Uji **Delete Mark**, **Mark Areas to Keep**, **Mark Areas to Remove** dan **Keep Changes**. Simpan, buka kembali dan periksa letak tanda. Reset Picture di Word menghapus efek. Uji dengan brush.docx dari scripts/picture-browser.mjs.

DOCX memuat pratinjau PNG, gambar sumber dan efek [BackgroundRemoval Office](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.office2010.drawing.backgroundremoval?view=openxml-3.0.1). Titik dan lintasan menjadi tanda panduan Word. Word menghitung ulang batas objek saat penyuntingan sehingga tepi dapat berbeda, terutama untuk kuas lebar dan penghalusan. Lebar kuas, toleransi dan riwayat AksaraDoc disimpan dalam XML khusus. Menghapus XML khusus atau mengganti nama objek dapat memutus riwayat di AksaraDoc. DOCX lama dengan riwayat dapat dibuka dan diekspor ulang melalui AksaraDoc. Gambar lama yang diratakan tanpa sumber tidak dapat dipulihkan.

**Add edge guides for Word** menambahkan hingga 96 tanda pada DOCX yang menyimpan sumber asli. Tanda otomatis berasal dari kanal alfa sebelum potongan sisi, bentuk dan proyeksi. Saat impor, AksaraDoc memisahkannya dari sapuan manual. Menghapus satu tanda otomatis di Word lalu mengimpor dan mengekspor ulang tanpa menyunting kuas tidak mengembalikan tanda yang dihapus. Menyimpan ulang hasil kuas di AksaraDoc dapat membuat panduan baru.

Setelah build, jalankan `node scripts/picture-browser.mjs` dan `node scripts/edge-fixtures.mjs` dengan Playwright dan Chrome. Di Windows dengan Microsoft Word desktop, PowerShell 7, Python, NumPy dan Pillow, jalankan `pwsh -NoProfile -File scripts/word-edge-check.ps1`. Skrip membuat direktori uji tersendiri di `releases/fidelity/chrome`, membuka tiga contoh untuk masing-masing dari tiga konfigurasi, menyimpan masing-masing sebelum dan sesudah menggeser batas kiri seleksi latar lalu mengembalikannya ke tempat awal. Pemeriksaan membaca kanal alfa PNG tampilan di DOCX. Jumlah selisih absolut alfa dibagi 255 menyatakan luas perubahan setara piksel buram penuh. Untuk salinan 3×, rata-ratakan tiap blok 3 × 3 di kanal alfa sebelum menghitung selisih. Nilai lebih kecil berarti hasil lebih dekat ke pratinjau editor. Soft IoU membagi jumlah minimum alfa tiap pasangan piksel dengan jumlah maksimumnya. Nilainya 100% jika kedua mask identik. Hasil bergantung pada gambar dan versi Word.

Saat membuka DOCX, AksaraDoc menerapkan potongan kiri, atas, kanan dan bawah sebelum bentuk dan proyeksi 3D. Nilai negatif menambah ruang transparan. Gunakan Picture Format > Crop to Shape > Reset side crop untuk memulihkan sisi dan mempertahankan bentuk. No Crop menghapus bentuk sekaligus potongan sisi. Untuk pemeriksaan lintas aplikasi, buka keluaran brush.docx dari skrip browser di Word, potong empat sisi, simpan ulang lalu buka di AksaraDoc. Periksa Undo brush dan ekspor ulang sebelum menghapus potongan.

Untuk logo dengan satu warna latar, centang **Editable transparent color (Word)**. Pilih warna lewat gambar atau pemilih warna. Mode ini menyembunyikan satu warna yang sama persis di seluruh gambar dan menyimpan sumber asli di dalam berkas. Restore background membatalkan transparansi. Mode ini menggantikan koreksi kuas dalam pratinjau.

Gunakan 3-D Rotation > Custom 3-D Rotation untuk mengatur X dan Y dari -80 sampai 80 derajat dan Depth dari 0 sampai 48 pt. Word menerima bentuk, kamera dan kedalaman sebagai properti DrawingML. Pencahayaan, posisi dan perspektif pratinjau bisa berbeda. Untuk uji dua arah, buka editable.docx dari hasil uji browser di Word, ubah sudut atau kedalaman, simpan dan buka kembali melalui File > Open di AksaraDoc.

Uji interaksi setelah build dengan node scripts/picture-browser.mjs dan BROWSER_CHANNEL chrome, firefox atau webkit. Skenario menyisipkan PNG melalui input file, mengubah ukuran, melakukan undo, memeriksa posisi dan pintasan, menguji zoom 110%, HTML cetak, data DOCX dan mode baca.

## Crop langsung pada halaman

Sesudah build, jalankan `node scripts/picture-browser.mjs` dengan `BROWSER_CHANNEL` bernilai `chrome`, `firefox` atau `webkit`. Skrip memeriksa delapan pegangan di atas gambar dan memastikan dialog Crop tidak muncul. Potong sisi kanan 25%, tekan Enter dan periksa atribut r pada a:srcRect dalam DOCX. Buka lagi, geser area pilihan, lalu tekan Escape. Pastikan potongan pertama tetap ada. Uji Reset crop, Apply, Cancel, klik di luar, Undo, seret setelah rotasi 90 derajat pada zoom 110% dan pengaturan sudut dengan tombol panah. Tangkapan layar tersimpan di `releases/fidelity/<browser>/free-crop.png`.

## Aspect Ratio, Fill dan Fit

Jalankan `npm run test:files` untuk memeriksa rasio, batas, pergeseran, dan ukuran bingkai pada tiga orientasi gambar. Uji browser di atas juga membuat `crop-fit.docx` dan `crop-fill.docx`. Dengan sumber 480 × 240, pilih 1:1 lalu Fit. Periksa ruang transparan di atas dan bawah dan nilai t/b sebesar -50000 pada a:srcRect. Pada Fill, periksa l/r sebesar 25000 dan lebar bingkai yang tidak berubah. Di Word, lebar gambar sumber pada Fit harus sama dengan lebar bingkai, sedangkan pada Fill tinggi sumber harus sama dengan tinggi bingkai. Coba 9:16 lalu 16:9, geser pegangan, batalkan, lalu pastikan Undo mengembalikan gambar semula.
