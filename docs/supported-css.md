# CSS inline

Parser menggunakan CSSStyleDeclaration browser. Properti individual diproses melalui styleKey dan css di src/editor/fidelity.ts. Browser mengurai shorthand, mengubah warna dan membuang nilai tidak valid. Atribut perintah yang sudah tersedia seperti text-align dan margin-bottom tetap terpisah agar perubahan alignment tidak menghapus ukuran font.

Kelompok yang diizinkan mencakup tipografi, warna, jarak huruf dan kata, line-height, direction, white-space, pemenggalan kata, margin, padding, ukuran min/max, box-sizing, border per sisi, layout dan spacing tabel, daftar, break, orphans dan widows. Nilai px, pt, cm, mm, in, em, rem, persen dan bilangan tanpa unit dipertahankan sesuai properti dan CSSOM. Ukuran relatif bergantung pada elemen induk dan font.

Prioritas !important dihilangkan. CSS dengan pemanggilan url, image-set, var, expression, escape dan sintaks aktif ditolak. Elemen internal seperti shape memiliki renderer tersendiri. CSS yang hanya disimpan belum tentu memiliki efek pada semua node atau ekspor DOCX.
