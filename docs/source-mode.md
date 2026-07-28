# Mode sumber

Aktifkan features={{sourceCode:true}}. Tombol HTML source membuka textarea untuk body. Validate menampilkan temuan. Restore mengembalikan HTML model saat ini, Cancel menutup tanpa menerapkan dan Apply mengganti body melalui setHTML. Pada readOnly textarea hanya untuk melihat. Header dan footer memiliki API tersendiri.

Original source tersedia jika sumber terakhir disimpan oleh jalur fallback. Perlakukan teks tersebut sebagai data tidak tepercaya. Sintaks diperiksa sebagian untuk pasangan tag, marker dan validasi model. HTML yang dapat dipulihkan oleh browser masih dapat dinormalisasi. Untuk input kritis gunakan strict dan simpan salinan asli secara terpisah. Penggantian yang melanggar proteksi konten ditolak.

Validasi pasangan tag wajib memeriksa urutan penutup, melewati komentar dan nilai atribut yang dikutip. Kesalahan pertama dilaporkan dengan baris dan kolom mulai dari satu. Tag penutup opsional masih mengikuti parser browser. Restore mengembalikan HTML editor dan menghapus pesan kesalahan.
