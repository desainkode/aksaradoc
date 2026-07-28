# Arsitektur

React 19 memasang satu DocumentSession untuk setiap dokumen. Body, header dan footer memakai tiga instance Tiptap dengan schema terkait. useRunningParts menyimpan EditorState per bagian dan varian. New, Open dan setDocument mengganti sesi sehingga histori tidak menyeberang dokumen.

- fidelity.ts membangun fragmen inert, menentukan kebijakan atribut dan CSS, serta mengembalikan laporan. DOMParser ProseMirror membaca hasilnya. DOMSerializer dan serialize memulihkan elemen bagian tabel dan token.
- extensions.ts menambah atribut global, blok semantik, slot, placeholder serta filter transaksi. documentFile.ts memeriksa snapshot dan dokumen JSON.
- control.tsx menghubungkan ref, event, ribbon, source dan cetak. browser.tsx meneruskan panggilan ke ref aktif.
- flow.ts memilih batas potong. print.ts mengukur dokumen. columnLayout.ts menempatkan dekorasi editor untuk tata letak kompleks.
- library.ts mengekspor komponen dan tipe. Paket React mengimpor Tiptap dari dependensi. Build IIFE menyertakan dependensi browser.

Baca [hasil verifikasi](document-fidelity-results.md), [cara menguji](testing.md) dan [matriks](supported-html.md).
