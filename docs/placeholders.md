# Template

Aktifkan template={{enabled:true, variables:[{name:"name",label:"Name"}]}}. Pasangan default adalah {{ dan }}. Pilih delimiters:["[[","]]"] atau ["${","}"] untuk sintaks lain. Satu pasangan aktif per editor. Sintaks lain tetap menjadi teks. Nama mendukung huruf ASCII, digit, titik, garis bawah, titik dua dan tanda hubung.

insertPlaceholder("name") menyisipkan token atom pada seleksi aktif. Argumen kedua true menyisipkan blok. searchPlaceholders mencari katalog nama, label, deskripsi dan kategori. Token inline dikembalikan sebagai teks saat ekspor. Blok memakai div data-ad-block-token. protectVariables:false mempertahankan input sebagai teks bebas. Token lengkap di akhir ruas teks sebelum kursor juga dikonversi setelah transaksi. Token yang terpisah lintas mark perlu diperiksa.

Marker #, ^ dan / diverifikasi dengan stack. Marker yang berdiri sendiri sebelum tr/li dan setelah tr/li ditangkap sebelum parser HTML memindahkan teks. Jangan membagi satu marker menjadi beberapa mark. Gunakan source dan simpan sumber asli untuk konstruksi kompleks. Host dapat memproses exportHTML dengan renderer tepercaya miliknya lalu mengimpor hasil melalui setHTML. Editor tidak mengevaluasi ekspresi.
