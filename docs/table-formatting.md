# Tabel

Skema table → tableRow → tableCell/tableHeader mempertahankan aturan plugin ProseMirror. Atribut columns menyimpan deklarasi CSS kolom dalam urutan asli. Kolom span diekspansi. Caption teks dan colgroup diletakkan sebelum tbody pada DOM editor. Section pada baris memulihkan thead dan tfoot saat ekspor. Beberapa kelompok sejenis dapat bergabung.

Untuk tabel fixed, browser mengutamakan colgroup, lalu style sel dan atribut width yang dinormalisasi bila style kosong. data-colwidth memuat ukuran piksel dari editor. Saat pengguna mengubah ukuran, ukuran eksplisit editor menggantikan model kolom lama. Insert/delete pada ribbon menyisipkan entri kosong atau menghapus entri kolom terkait. Lebar sisa pada tabel auto mengikuti browser. Pemisahan sel yang menambah kolom fisik dan tabel dengan beberapa grup kompleks perlu diperiksa kembali.

Baris yang terhubung rowspan tetap bersama selama grup muat di satu halaman. Header berulang berasal dari thead atau deretan awal th, dapat diatur lewat repeatRows. Baris yang muat di satu halaman tetap utuh. Kurangi tinggi baris bila preview melaporkan kelebihan ukuran.

Untuk baris teks yang tidak muat pada kolom kosong, mesin cetak mencoba memisah paragraf dan teks sambil mempertahankan mark dan batas karakter UTF-16. Pakai break-inside:avoid pada tr untuk mencegah pemisahan. Daftar, gambar dan tabel bersarang bisa berpindah sebagai satu blok. Objek yang lebih tinggi dari satu halaman dan tinggi eksplisit yang berlebihan tetap memakai jalur peringatan overflow. Potongan tidak mengubah JSON.

DOCX mendukung warna isi heksadesimal, perataan vertikal, padding absolut dan garis per sisi pada sel. Ukuran dibulatkan ke twip dan garis ke seperdelapan pt. Gunakan JSON untuk unit asli dan tema kompleks.

## Konversi tabel Word

Ekspor menulis caption teks menjadi paragraf Caption tepat sebelum tabel. Impor mengenali paragraf Caption sederhana pada posisi itu atau w:tblCaption. Gunakan repeatRows untuk menentukan baris header berulang. Perataan tabel mendukung kiri, tengah dan kanan. Kolom persentase lengkap dipetakan ke tblGrid tetap relatif terhadap ruang cetak atau sel induk. Impor mengembalikan proporsi sampai sepersepuluh persen. Grid absolut dan campuran memakai twip, kemudian dikonversi ke colwidth dalam piksel saat dibuka. Nilai em, rem atau grid tidak lengkap memerlukan penyederhanaan dan peringatan. Simpan JSON untuk mempertahankan satuan dan tema asli.
