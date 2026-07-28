# Header, footer dan snapshot

getHeader() dan getFooter() mengembalikan HTML varian halaman aktif. Gunakan setHeader dan setFooter dengan string HTML atau JSON body. getRunningParts() memuat documents dan independent untuk setiap bagian. Kunci 0/default, 0/first dan 0/even memisahkan varian. Gunakan setRunningParts untuk memulihkan kumpulan varian beserta number, differentFirst, differentEven, headerEdge dan footerEdge. Operasi ini memuat ulang sesi.

getDocument() mempertahankan format lama dengan type doc, content, attrs bila diperlukan, title, layout dan runningParts. Simpan objek tersebut lengkap. Gunakan setDocument() setelah onReady untuk memuat snapshot. Dokumen JSON lama tanpa opsi layout menggunakan nilai bawaan. Header dan footer memakai skema serupa body tanpa pemisah halaman, TOC dan catatan. span field="page" dan span field="pages" adalah field dinamis. Tinggi ditentukan oleh konten.

Layout diukur dalam cm. Gunakan setPageSize("A4") atau setPageSize({width:18,height:24}), setOrientation("landscape") dan setMargins({left:3}). Pilihan kertas juga mencakup A3, A5, B5, Letter dan Legal. Baca nilai baru setelah render melalui onLayoutChange. Perubahan teks kop dan kaki memicu onHeaderChange dan onFooterChange.
