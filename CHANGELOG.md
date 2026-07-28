# Perubahan lokal yang belum diterbitkan

- Jalur validasi HTML dan JSON bersama, pelestarian CSS, kolom tabel, atribut serta token template.
- Ref React dan instance standalone, ekstensi Tiptap, proteksi transaksi, konfigurasi ribbon dan mode sumber.
- Ekspor HTML cetak, perbandingan PDF, contoh React dan fixture regresi.
- Tinjau docs/migration-guide.md sebelum memperbarui integrasi. Versi registry tetap sama.

# AksaraDoc 0.0.1

Rilis demo lokal untuk React 19 dan HTML mandiri.

## Pembaruan build lokal

Pemisahan React dan mesin editor menjadi berkas terpisah hanya berlaku untuk demo. Paket React tetap menyediakan ESM dan CommonJS. Versi mandiri tetap menggunakan satu skrip global dan satu berkas CSS.

## Memulai

Ekstrak ZIP lengkap dan buka `standalone.html` bersama folder `browser`. Untuk aplikasi React, pasang `desainkode-aksaradoc-0.0.1.tgz` dan ikuti README. Berkas `examples/penerima.xlsx` berisi data contoh untuk templat Undangan Mail Merge.

## Fitur

- Penyuntingan dokumen, pembagian halaman otomatis, kolom, tabel, kop, kaki halaman, serta pratinjau cetak.
- Simpan dan buka JSON, pemulihan draf lokal, impor dan ekspor DOCX.
- Ejaan bahasa Indonesia, AutoCorrect, Find & Replace, pelacakan revisi dan komentar.
- Daftar isi dinamis, navigasi judul, catatan kaki dan catatan akhir.
- Mail Merge Excel dan CSV, ekspor surat per penerima, serta sembilan templat bawaan.

## Dokumen panjang

Penghitung kata memakai kembali hasil paragraf yang tidak berubah. Pencarian menyimpan posisi relatif dalam blok dan saat berpindah hasil hanya memperbarui dua sorotan. Tabel panjang diukur bertahap agar setiap halaman tidak harus merender sebagian besar baris yang tersisa. Tampilan pratinjau kedua menggabungkan pembaruan hingga 160 ms pada dokumen besar.

`benchmark.json` mencatat waktu dalam milidetik untuk dokumen sintetis 3.000 paragraf. Setiap angka adalah median tujuh putaran setelah pemanasan, masing-masing 20 operasi di Node.js. Pengukuran mencakup transaksi editor dan penghitung kata. Pengukuran tidak mencakup gambar, tata letak browser, atau waktu cetak.

## Batasan

Gunakan JSON untuk mempertahankan revisi. JSON selama pelacakan aktif memuat teks yang dihapus. DOCX dapat menyederhanakan pemformatan dan hanya memuat versi terbaru. Pemeriksa lokal memakai daftar kata terbatas. Catatan yang lebih panjang dari satu halaman tidak dipecah. Invoice diisi manual.

Pengujian otomatis mencakup DOM simulasi, pembuatan dokumen, instalasi paket lokal dan build aplikasi konsumen. Pemeriksaan Chrome mencakup tampilan editor dan cetak ke PDF. Printer fisik dan Microsoft Word desktop belum diuji.

