# Cetak

Gunakan await ref.current.getPrintHTML() untuk dokumen HTML lengkap yang telah dipaginasi. API memasang halaman pengukuran sementara, menunggu font dan decode gambar, mengukur ulang, lalu membersihkan DOM sementara. API menolak bila terjadi overflow yang terdeteksi. Gunakan CSS AksaraDoc yang dapat dibaca melalui CSSOM. Sheet lintas origin yang tidak dapat dibaca tidak disertakan. Gunakan gambar data PNG/JPEG untuk dokumen mandiri. URL jauh yang diizinkan dan font host tidak otomatis dibundel.

Contoh Playwright dengan nilai html dari API

```js
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: "output.pdf", preferCSSPageSize: true, printBackground: true });
```

Gunakan print() atau Ctrl+P untuk mencetak melalui browser. Untuk keluaran konsisten, samakan font, browser, skala, aturan margin dan ketersediaan gambar. Tinjau halaman dengan konten yang melebihi batas. Jangan mengirim data sensitif ke renderer eksternal tanpa izin.
