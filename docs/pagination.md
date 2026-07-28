# Pagination

Ukuran kertas fisik menggunakan 96 CSS px per inci. PageSheet mengamati resize, pemuatan gambar, komposisi dan font. Untuk tabel, kolom, page-break CSS dan pengaturan widow/orphan, columnLayout menggunakan posisi hasil paginate di luar transform zoom. Perubahan posisi tidak ditulis ke dokumen.

Gunakan div data-break="Page" kind="Page" untuk pemisah eksplisit. break-before dan break-after menerima page atau always. break-inside:avoid meminta pindah ke ruang kosong lebih dulu. break-after:avoid mencoba menahan blok dengan awal blok teks berikut. Penanganan widows dan orphans bergantung pada kotak baris dari Range browser. Pemisahan teks mencoba batas kata. Paragraf, gambar atau sekumpulan baris yang melebihi tinggi halaman tidak selalu dapat dipotong secara utuh. Jangan abaikan peringatan preview.

Halaman awal dan akhir kosong karena pemisah eksplisit dapat disengaja. Hitungan halaman editor baru stabil setelah pengukuran selesai. Hitungan berbeda bila font dan rendering berbeda.

Baris berisi paragraf teks, hard break dan token inline yang lebih tinggi dari halaman dapat dipotong otomatis. break-inside:avoid pada tr mempertahankan baris utuh. Jika grup rowspan lebih tinggi dari halaman, potong rentang tampilan di antara baris dan sisakan sel lanjutan kosong pada posisi kolom yang sama. Objek bersarang dipindah utuh. Tinggi tetap berlebihan, satu objek terlalu tinggi atau satu baris yang juga memerlukan pemisahan di dalam grup rowspan masih dapat menyebabkan overflow. Cek peringatan overflow sebelum cetak. Kedua mode HTML menggunakan aturan pewarisan font dan white-space yang sama pada tabel.
