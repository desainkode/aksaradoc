# Migrasi dari 0.0.1 yang dipublikasikan

Perubahan ini lokal. Nomor versi belum dinaikkan. Instal tarball baru hasil verifikasi untuk menguji fitur. Memasang ulang tag demo dari registry tetap mengambil rilis lama.

1. Simpan JSON asli sebagai cadangan. Body, title, runningParts dan layout tetap dibaca. Dokumen dengan node baru memerlukan versi editor serta ekstensi yang sesuai.
2. Gunakan React 19 dan satu set Tiptap 3 kompatibel. Pastikan aplikasi tidak memaksa beberapa versi prosemirror-model atau prosemirror-state.
3. Biarkan defaultContent atau initialContent untuk inisialisasi. Dalam mode terkontrol, kembalikan html atau json hasil onChange. Untuk keseluruhan dokumen gunakan onDocumentChange.
4. Tinjau laporan sebelum migrasi massal. Sanitasi input kini lebih ketat. Atribut kustom perlu didaftarkan. Paragraf kosong akhir yang dulu otomatis ditambahkan StarterKit setelah beberapa blok tidak lagi disisipkan. Gunakan paragraf eksplisit bila diperlukan.
5. Perlakukan sumber asli, renderer ekstensi dan sumber daya jarak jauh secara terpisah. Jangan menyimpan HTML body sebagai pengganti snapshot bila menggunakan header/footer.
