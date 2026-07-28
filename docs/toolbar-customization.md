# Ribbon dan integrasi

Gunakan features untuk menyembunyikan kontrol bernama, ribbon.hiddenTabs, hiddenGroups dan hiddenCommands untuk label antarmuka, serta disabledCommands untuk tombol yang tetap terlihat. Pencocokan label bersifat eksak dan bergantung pada bahasa. sourceCode dan panel placeholders merupakan tambahan opsional. Fitur lama tetap tersedia secara default.

customTabs berisi id, label dan groups. Setiap grup memiliki commands dengan id, label, icon React opsional, items untuk pilihan, shortcut seperti Mod-Shift-k dan onClick({editor}). contextMenu menampilkan daftar aksi saat klik kanan. Gunakan saveSelection dan restoreSelection bila sidebar memindahkan fokus. Lihat [contoh](../examples/integration/main.tsx).

Penyembunyian UI tidak menghapus konten atau mengubah schema. Tombol yang dinonaktifkan tidak melarang plugin lain menjalankan perintah terkait. Pintasan File untuk save, print dan open mengikuti flag fitur. importDocx memblokir pilihan file Word. readOnly dan protectedContent mengatur mutasi. Jangan memakai fitur tersembunyi sebagai pemeriksaan izin.
