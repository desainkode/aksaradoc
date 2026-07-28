# Matriks kompatibilitas

Status berlaku pada cakupan yang disebutkan dan diuji. Periksa dokumen nyata dengan font produksi.

| Tingkat | Cakupan |
|---|---|
| Penuh pada fixture | p dengan format contoh, br, nbsp, paragraf kosong, judul, hr, ol bertingkat dengan start, sel dengan rowspan dan colspan, lebar 30/5/65, marker teks dan atribut deklaratif yang diuji |
| Sebagian | div, span, tautan, gambar blok, daftar kompleks, caption berupa teks, satu colgroup, baris teks melebihi halaman, thead dan tfoot, section seputar baris atau li, CSS inline, DOCX |
| Dipertahankan saja | Atribut data pilihan, aria dan penanda template di antara baris. Tidak ada eksekusi logika template |
| Tidak didukung | CSS eksternal, evaluasi ekspresi, pemulihan markup byte per byte, tinggi tetap melampaui halaman atau baris kompleks terlalu besar, konversi setiap ekstensi ke Word |
| Ditolak demi keamanan | script, iframe, objek aktif, SVG mentah, atribut event, URL gambar tanpa izin, nilai CSS yang memuat resource |

Elemen tidak dikenal dapat berubah menjadi isi teks dan anak yang aman. Mode preserve menampilkan label pasif untuk elemen asing kosong, dengan tag asal pada data-ad-opaque. Atribut asli tidak dipulihkan otomatis. Gunakan strict jika perubahan tersebut tidak dapat diterima. Untuk elemen domain, pasang [node tepercaya](custom-nodes.md).
