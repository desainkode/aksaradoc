# Node khusus

Untuk penanda sederhana gunakan div data-block, div data-reference atau span data-variable kosong. Tambahkan data lain melalui allowedAttributes per nama elemen. Class juga memerlukan allowedClasses. Nama aman seperti title, lang, dir dan beberapa aria diterima. ID dibatasi. Jangan mengandalkan ID unik di antara editor berbeda.

Untuk perilaku khusus gunakan Node.create dari @tiptap/core. Contoh stamp di [main.tsx](../examples/integration/main.tsx) menyertakan parseHTML prioritas tinggi, renderHTML dan addNodeView. Daftarkan tag tambahan melalui allowedAttributes, misalnya {"my-slot":["data-key"]}, dan berikan ekstensi yang mengenalinya. Gunakan tipe atom untuk elemen tanpa konten, content untuk isi yang dapat diedit, dan opsi selectable serta draggable milik Tiptap. Validasi setiap atribut dalam renderer termasuk saat input JSON. NodeView hanya menentukan tampilan editor. Ekspor dan cetak memerlukan renderHTML.
