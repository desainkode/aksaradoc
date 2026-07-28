# Keamanan integrasi

HTML dibaca dalam template inert, elemen aktif dibuang dan atribut diperiksa sebelum parsing ProseMirror. Style diproses melalui CSSOM dan daftar properti. Jangan menggunakan source asli sebagai innerHTML. Jangan menerima ekstensi, label React, nama perintah atau kode template dari sumber yang tidak dipercaya. Extension dan getEditor adalah batas kepercayaan host.

resources menerima remoteImages (default false), embeddedImages, allowedOrigins, allowedProtocols (termasuk titik dua), maxResourceSize, maxDocumentSize, maxDepth, maxRows dan maxColumns. Default sumber 16 Mi karakter dan input 32 Mi karakter, kedalaman 96, 10.000 baris dan 256 kolom. File dan DOCX memiliki batas tambahan. Video HTTP(S) mengikuti kebijakan origin dan protokol. Gambar inline menerima data base64 PNG, JPEG, GIF dan WebP. Pemeriksaan format ini tidak memverifikasi seluruh byte berkas.

JSON diproses melalui skema dan checked, termasuk salinan review dan varian header/footer. Batas input bukan kuota total memori. Terapkan CSP, batas server dan validasi dokumen di aplikasi. Proteksi transaksi dan penyembunyian kontrol tidak menyediakan otorisasi. Kebijakan impor tidak menjamin sanitasi keluaran renderer pihak ketiga. Gunakan template pasif tanpa evaluasi JavaScript.
