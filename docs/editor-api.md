# API editor

Kontrak TypeScript di [integration.d.ts](../types/integration.d.ts) dan [index.d.ts](../types/index.d.ts) digunakan bersama sumber. Gunakan ref React 19 atau hasil AksaraDoc.mount. Tunggu onReady dan periksa isReady. Setelah unmount, instance standalone melaporkan false dan panggilan lain melempar kesalahan. Pada React gunakan ref.current?. dan jangan simpan ref sesi lama setelah setDocument.

| Tujuan | Metode |
|---|---|
| Body | getHTML, getJSON, getText, setHTML, setJSON, insertHTML, insertText, insertContent, insertBlock, clearContent |
| Dokumen | getDocument, setDocument, exportJSON, exportHTML, exportDOCX, getPrintHTML, print |
| Seleksi | focus, blur, selectAll, getSelection, setSelection, getSelectedText, saveSelection, restoreSelection |
| Histori dan status | canUndo, canRedo, undo, redo, isDirty, markAsSaved, isEditable, setEditable, isFocused, getPageCount, getWordCount, getCharacterCount |
| Template dan validasi | insertPlaceholder, searchPlaceholders, analyzeHTML, validateDocument, getCompatibilityReport, getUnsupportedFeatures |
| Akses lanjutan | getEditor, executeCommand, subscribe, unsubscribe |

setHTML dan setJSON mengembalikan boolean. Opsi emitUpdate, preserveSelection, resetHistory, addToHistory, mode mengatur satu penggantian body. Gunakan resetHistory hanya saat perlu menghapus histori. Perubahan layout dan setDocument diproses melalui React, baca hasil setelah render. subscribe mengembalikan fungsi pelepas. onChange memuat body. onDocumentChange juga meliputi layout dan running parts. Handler onSave dapat memanggil markAsSaved setelah penyimpanan benar-benar berhasil.

getEditor memberikan akses Tiptap tepercaya. Jangan jalankan nama perintah atau argumen mentah dari dokumen pengguna. Lihat [contoh lengkap](../examples/integration/main.tsx).
