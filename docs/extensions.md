# Ekstensi Tiptap

Gunakan Tiptap 3 yang kompatibel dengan versi paket dan satu pohon dependensi. Verifikasi dengan npm ls @tiptap/core prosemirror-state prosemirror-model. ESM dan CommonJS memakai dependensi Tiptap eksternal. Standalone membawa salinan sendiri sehingga plugin PM terpisah lebih aman disusun melalui build React bersama.

extensions menerima node, mark dan ekstensi Tiptap tepercaya. Urutan awal adalah StarterKit, node dan plugin bawaan, lapisan fidelitas lalu tambahan dari host. Prioritas internal Tiptap tetap berlaku. Nama duplikat tingkat atas diabaikan dengan laporan. overrideExtensions mengizinkan penggantian eksplisit pada entri langsung selain penjaga fidelitas dan tabel. Jangan benturkan plugin bersarang StarterKit. extensionOptions menerapkan configure berdasarkan nama entri langsung.

Tentukan konfigurasi skema sebelum mount. Untuk perubahan skema, simpan dokumen, migrasikan node dan remount dengan key baru. Tidak ada migrasi otomatis untuk node yang dihapus. Contoh dateShortcut dan stamp ada di [contoh integrasi](../examples/integration/main.tsx).
