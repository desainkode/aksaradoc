# Kompatibilitas impor

analyzeHTML(html) tidak mengubah editor. getCompatibilityReport dan getUnsupportedFeatures mengakses laporan proses impor. validateDocument memeriksa snapshot dengan skema saat ini dan menganalisis HTML body. onImportWarning menerima daftar issues serta ringkasan. Laporan tidak menyertakan teks dokumen. onSourceFallback menerima input mentah secara terpisah, jangan mencatatnya ke log.

| mode | Kebijakan HTML |
|---|---|
| preserve (default) | Pertahankan struktur dan atribut yang didukung. Laporkan kehilangan yang terdeteksi dan sediakan sumber asli saat fallback |
| permissive | Normalisasi dan sanitasi dengan laporan. Tidak menyimpan salinan fallback pada impor HTML biasa |
| strict | Tolak input dengan temuan sebelum mengganti body |

resources berlaku di semua mode. compatibility.showWarnings membuka panel ringkasan. Kesalahan saat memasang dokumen awal dapat menghasilkan body kosong karena belum ada dokumen sebelumnya. Gunakan onError dan onImportWarning. Laporan mendeteksi subset markup dan properti. Normalisasi browser dan ekstensi kustom tidak selalu terdeteksi. Nilai supported berarti tidak ada masalah yang dideteksi oleh pemeriksa ini.
