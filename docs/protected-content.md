# Perlindungan konten

Atur protectedContent={[{id:"logo",copyable:false}]} dan cocokkan dengan data-block="logo", data-reference atau id. Berikan ID unik. Secara default isi tidak boleh diedit, dihapus, diganti atau dipindahkan. Seleksi dan penyalinan diizinkan. editable atau replaceable membuka perubahan isi dengan identitas tetap. removable mengizinkan penghapusan, movable mengizinkan perpindahan. selectable:false membatasi klik, copyable:false membatasi copy dan cut pada seleksi yang bersinggungan.

Plugin memeriksa dokumen sebelum dan sesudah transaksi termasuk undo, seleksi semua dan penerapan source. Penggantian sesi memeriksa body dan setiap varian kop dan footer terhadap aturan yang sama. Aturan untuk pemindahan dan penggantian bersifat konservatif, khususnya saat struktur bersarang berubah. Kebijakan harus diberikan ulang saat memasang editor. JSON menyimpan identitas, bukan otorisasi.

Ini kontrol antarmuka sisi klien. Penerima dokumen dan kode host dapat membaca JSON atau memodifikasi data. Terapkan hak akses dan validasi akhir pada sistem tepercaya.

Saat seluruh dokumen diganti, blok yang tidak boleh dipindahkan harus memiliki jalur indeks dan jenis induk yang sama. Edit lokal memakai pemetaan transaksi agar pengetikan di awal dokumen tidak dianggap pemindahan.
