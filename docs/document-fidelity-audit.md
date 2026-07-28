# Audit fidelitas dokumen sebelum perubahan

Basis pemeriksaan adalah commit 1e59ac8, AksaraDoc 0.0.1. Pemeriksaan mencakup kontrak README, PRD, DESIGN, AUDIT dan CHANGELOG, konfigurasi strict TypeScript dan tiga keluaran Vite, skema, editor, komponen, ekspor serta skrip uji.

## Arsitektur dan reproduksi

| Jalur | Kemampuan awal | Reproduksi dan penyebab |
|---|---|---|
| library.ts, AksaraDoc.tsx, browser.tsx, types/index.d.ts | value, defaultContent, initialContent, readOnly, perubahan body dan simpan snapshot. Mount mengembalikan unmount | Panggil getDocument dari luar. Ref dan instance API belum diekspos. value membuat dokumen via createDocument tanpa pemeriksaan File |
| documentNodes.ts, formatting.ts, tableFormat.ts | StarterKit, tabel PM, style font, skrip, gambar data, shape, catatan, TOC, pemisah, preferensi paste | Masukkan paragraf 11pt dengan data-section dan sel 4px. Daftar atribut paragraf terbatas, sel membaca data-padding. Serializer tabel selalu membuat tbody. colgroup, caption dan penanda bagian hilang |
| documentFile.ts, runningParts.ts, workspace.ts | JSON doc ditambah title, layout, runningParts. Dua editor terpisah menyimpan state tiap bagian dan varian. Validasi file dan reviewBase | Muat HTML lewat File lalu lewat value. Filter berbeda. Teks template di sela tr dipindah oleh parser HTML. Perubahan kop tidak memicu onChange body |
| tableCommands.ts, flow.ts, pagination.ts, columnLayout.ts, print.ts, PageSheet | Pengukuran DOM, batas rowspan, pengulangan th, dekorasi posisi dan pagination cetak. Preview menunggu font dan gambar | Coba lebar kolom 30/5/65 persen. Resize menyimpan piksel. Potongan tabel tidak memiliki skema kolom HTML. Baris atau gambar terlalu besar dapat melampaui halaman |
| word/, DocumentActions, scripts | DOCX terpisah dengan konversi dan peringatan, draft, cetak, pencarian, ejaan, review, merge, integrasi React dan IIFE | HTML tidak mewakili semua bagian snapshot. Plugin dan skema statis, kode Tiptap dibundel ulang. Tes DOM simulasi dan browser belum menguji siklus HTML sepuluh kali |

## Rancangan dan kompatibilitas

P0 mengukur fixture awal, memusatkan validasi sebelum DOM hidup dan mempertahankan style serta metadata pada skema lama. P1 menyatukan opsi skema, proteksi transaksi, ref dan penyimpanan varian. P2 menggunakan paginate untuk cetak eksternal, menambah source dan uji visual. P3 menghubungkan ribbon dan pengujian paket. Pertahankan tipe node lama, nama props, bentuk JSON dan unmount. Ekstensi dipercaya seperti kode aplikasi. Dokumen tanpa dukungan visual perlu laporan atau penolakan sebelum diganti.

Bandingkan ulang fixture via HTML, JSON, perintah, perubahan terisolasi, clipboard, DOM browser dan PDF. Periksa Strict Mode, multi-instance, konsumen npm, ukuran bundle, benchmark, serta seluruh tes lama. Tidak ada publikasi, push atau perubahan versi.
