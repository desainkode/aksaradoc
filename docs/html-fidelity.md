# Siklus HTML

Gunakan initialContent untuk inisialisasi, value untuk input terkontrol dan ref.getHTML() untuk fragmen body. Gunakan getDocument() bila judul, layout, kop dan footer perlu dipulihkan. HTML penuh dibaca sebagai konten body. File HTML juga menggunakan title bila tersedia. CSS dalam style sheet eksternal atau tag style tidak diimpor.

Perbedaan serialisasi yang diharapkan mencakup urutan atribut, penulisan warna, normalisasi spasi HTML, pembungkus paragraf dalam sel dan li, serta tag semantik yang ekuivalen. Spasi nonbreaking, br dan paragraf kosong diuji terpisah dari spasi biasa. Gunakan pre untuk spasi signifikan. HTML tidak menjamin posisi whitespace pada semua blok white-space.

Periksa onImportWarning untuk konten yang berubah. Simpan naskah asli di host sebelum impor jika perlu pembandingan. Lihat [kebijakan impor](compatibility-report.md).

Pemisah eksplisit diekspor sebagai div kosong dengan data-break dan kind. Label seperti Page break hanya ditampilkan di editor. Ini menjaga teks hasil ekspor tetap sama dengan teks sumber saat berkas dibaca oleh aplikasi lain.
