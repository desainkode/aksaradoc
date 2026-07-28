<p align="center">
  <img src="https://raw.githubusercontent.com/desainkode/aksaradoc/main/docs/aksaradoc-logo.png" width="240" alt="AksaraDoc — Document Processor">
</p>

# AksaraDoc

[![Versi demo di npm](https://img.shields.io/npm/v/@desainkode/aksaradoc/demo.svg)](https://www.npmjs.com/package/@desainkode/aksaradoc)

Editor dokumen berbasis React 19 dan TipTap dengan ribbon, pengaturan kertas, kop surat, kaki halaman, dan pratinjau cetak.

## Integrasi dan fidelitas dokumen di sumber lokal

Perubahan ini belum diterbitkan ke registry. Jalankan `npm ci`, lalu `npm run dev` dan buka `/examples/integration/` untuk mencoba ref React, token, blok terlindungi, ribbon tambahan, HTML source, kop dan footer, serta ekspor HTML cetak. Untuk menguji dari proyek lain, jalankan `npm test` dan pasang TGZ dari `dist/verification/`.

```tsx
"use client";
import { useRef } from "react";
import { AksaraDoc, type AksaraDocRef } from "@desainkode/aksaradoc";
import "@desainkode/aksaradoc/style.css";

export function TemplateEditor() {
  const ref = useRef<AksaraDocRef>(null);
  return <>
    <button onClick={() => ref.current?.insertPlaceholder("name")}>Nama</button>
    <AksaraDoc ref={ref} initialContent="<p>Halo {{name}}</p>"
      template={{enabled:true, variables:[{name:"name", label:"Nama"}]}}
      features={{sourceCode:true}} compatibility={{mode:"preserve", showWarnings:true}}
      onSave={({json}) => localStorage.setItem("doc",JSON.stringify(json))} />
  </>;
}
```

[API](docs/editor-api.md) · [Matriks HTML](docs/supported-html.md) · [CSS](docs/supported-css.md) · [Tabel](docs/table-formatting.md) · [Ekstensi](docs/extensions.md) · [Template](docs/placeholders.md) · [Keamanan](docs/security.md) · [Migrasi](docs/migration-guide.md) · [Pengujian](docs/testing.md) · [Hasil](docs/document-fidelity-results.md)

## Instalasi dari npm

Paket [`@desainkode/aksaradoc`](https://www.npmjs.com/package/@desainkode/aksaradoc) tersedia di npm. Untuk memasang versi demo di proyek React 19 atau Next.js dengan React 19, jalankan perintah berikut.

```sh
npm install @desainkode/aksaradoc@demo lucide-react@^1.96.0
```

Lanjutkan ke [contoh penggunaan React dan Next.js](#react-dan-nextjs).

## Menggunakan paket lokal

Untuk paket demo lengkap 0.0.1, ekstrak ZIP lalu buka `standalone.html` tanpa memindahkan folder `browser`. Gunakan `examples/penerima.xlsx` dengan templat Undangan Mail Merge. Versi React tersedia dalam berkas TGZ di folder yang sama.

Salin arsip ke folder aplikasi yang memakai React dan React DOM versi 19, lalu jalankan perintah berikut.

```sh
npm install ./desainkode-aksaradoc-0.0.1.tgz lucide-react@^1.96.0
```

## React dan Next.js

Paket menyediakan ESM, CommonJS, dan deklarasi TypeScript. Untuk Next.js gunakan komponen klien. Impor CSS sekali di aplikasi.

```jsx
"use client";
import { AksaraDoc } from "@desainkode/aksaradoc";
import "@desainkode/aksaradoc/style.css";

export default function Editor() {
  return (
    <AksaraDoc
      documentTitle="Catatan rapat"
      defaultContent="<h1>Agenda</h1><p></p>"
      autoSaveKey="rapat"
      style={{ height: "80dvh" }}
      onSave={({ json }) => localStorage.setItem("catatan", JSON.stringify(json))}
    />
  );
}
```

Contoh menyimpan satu dokumen di browser saat tombol Save ditekan. Hapus properti `onSave` untuk mengunduh JSON.

| Properti opsional | Fungsi |
| --- | --- |
| `value` | Isi utama berupa HTML tepercaya atau JSON TipTap. Perubahan dari aplikasi diterapkan tanpa memicu ulang `onChange`. |
| `defaultContent` | Isi awal bila `value` tidak diberikan. Bersihkan HTML dari sumber luar sebelum digunakan. |
| `documentTitle`, `onTitleChange(title)` | Menetapkan judul dan menerima perubahan judul. Judul awal bawaan adalah Document1. |
| `readOnly` | Mengunci penyuntingan isi, judul, header dan footer. Tampilan, simpan, dan cetak tetap tersedia. |
| `className`, `style` | Kelas tambahan dan gaya pada elemen `.aksaradoc-root`. Ukuran mengikuti wadah induk dengan tinggi minimum 600 px. |
| `autoSaveKey` | Mengaktifkan draf lokal dan menu pemulihan. Gunakan nilai unik dan stabil per pengguna dan ruang kerja. |
| `onChange({ html, json })` | Menerima kedua format saat pengguna mengubah isi utama. |
| `onSave({ html, json })` | Menggantikan unduhan. HTML berisi isi utama. JSON menyertakan `title`, `layout`, dan `runningParts`. |

**Migrasi Fase A.** Callback yang sebelumnya menerima dokumen langsung kini menerima objek `{ html, json }`. Gunakan `payload.json` untuk mengakses dokumen. Properti lama `initialTitle`, `initialContent`, dan `height` masih didukung. Gunakan `key` React yang berbeda saat berganti dokumen. Gunakan **File → Open** atau **File → Recover** untuk memulihkan dokumen lengkap.

**Ribbon.** Tekan **Ctrl+F1** atau tombol panah di kanan bawah untuk melipat ribbon. Klik tab untuk memunculkan panel di atas kertas. Tekan **Escape** atau klik di luar panel untuk menutupnya. Ikon pin atau **Ctrl+F1** menyematkannya kembali.

## HTML mandiri

Salin folder `dist/browser` ke sebelah halaman HTML. Bundle ini sudah menyertakan React.

```html
<link rel="stylesheet" href="./browser/aksaradoc.css">
<div id="editor"></div>
<script src="./browser/aksaradoc.global.js"></script>
<script>
  const editor = AksaraDoc.mount(document.getElementById("editor"), {
    autoSaveKey: "laporan",
    documentTitle: "Laporan",
    defaultContent: "<p>Ringkasan</p>"
  });
  // Panggil editor.unmount() sebelum menghapus wadah.
</script>
```

## Ribbon dan berbagi

Lima tab utama adalah **File**, **Home**, **Insert**, **Layout**, dan **View**. Buka **More** untuk Review dan Mailings. Anda juga bisa mengetik nama tab di kotak pencarian. Tekan Ctrl+F1 untuk melipat atau menyematkan ribbon.

**Share** membuka pemilih berbagi perangkat untuk salinan JSON dokumen. Jika browser tidak mendukung berbagi berkas, pilih **Download JSON** lalu bagikan berkas itu sendiri. Berkas memuat isi, tata letak, header, footer, dan riwayat revisi yang masih tersimpan dalam dokumen. Periksa isinya sebelum berbagi.

Pilih **Home → Title** untuk memberi gaya judul tanpa memasukkan paragraf ke daftar isi. Pilih **Layout → Page Setup → Layout** untuk mengatur jumlah kolom dan jaraknya. **Layout → Selection Pane** menampilkan gambar dan bentuk SVG pada bagian dokumen yang sedang disunting.

## Menu File dan pemulihan

- **New Document** membuka lembar kosong dengan riwayat Undo baru. Klik **Cancel** untuk mempertahankan dokumen aktif.
- **Open** atau Ctrl+O membaca file lokal `.docx`, `.html`, `.htm` atau `.json`. HTML diimpor sesuai format yang didukung editor. Skrip dan gambar eksternal diabaikan. JSON TipTap biasa memuat isi utama. JSON AksaraDoc memulihkan judul, tata letak, kolom, kop, kaki halaman, dan nomor halaman. File diperiksa sebelum dokumen diganti.
- **Save JSON** atau Ctrl+S mengunduh salinan lengkap, kecuali bila aplikasi menyediakan `onSave`. Dokumen sumber tetap utuh.
- **AutoSave** aktif di demo dan contoh HTML. Pada komponen React atau pemanggilan `mount`, gunakan `autoSaveKey` untuk mengaktifkannya. Sakelar di menu File berlaku untuk ruang kerja tersebut. AutoSave menyimpan perubahan setelah jeda 650 ms atau setiap 5 detik saat terus mengetik. Status **Saved locally** menandakan draf berhasil ditulis.
- **Recover** menampilkan draf sesi sebelumnya beserta judul dan waktu simpan. Pilih draf dan konfirmasi pemulihan. Setiap sesi yang diedit memiliki draf sendiri. Hapus draf lama lewat **Delete** setelah menyimpan salinan yang diperlukan.

Draf memakai `localStorage` pada profil browser dan alamat situs yang sama. Draf tidak tersinkron ke perangkat lain. Mematikan AutoSave mempertahankan draf yang sudah ada. Menghapus data situs juga menghapus draf. Jika penyimpanan diblokir atau penuh, gunakan **Save JSON**. Hindari menyimpan dokumen sensitif pada profil browser bersama.

## Galeri templat

Buka **File → Templates**. Cari nama templat atau pilih kategori. Galeri menyediakan surat resmi, undangan Mail Merge, CV profesional, surat lamaran kerja, notulen rapat, invoice jasa, proposal kegiatan, laporan kegiatan, dan sertifikat penghargaan. **New Document** tetap membuka alur dokumen kosong.

Isi bagian yang diperlukan di samping pratinjau. Isian yang sama diperbarui di seluruh templat. Bagian kosong tetap bertanda kurung siku, misalnya `[Nama instansi]`, agar bisa dilengkapi di editor. Nilai invoice diisi manual. Pada undangan, biarkan `{{Nama}}`, `{{Kode}}`, `{{Kota}}` dan `{{Tanggal}}` untuk Mail Merge.

Simpan dahulu pekerjaan yang ingin dipertahankan. Pilih **Gunakan templat** kemudian **Create** untuk mengganti dokumen aktif dengan salinan baru. **Cancel** membatalkan penggantian. Isian galeri tidak disimpan setelah galeri ditutup. Simpan hasil lewat **Save JSON** atau **Export DOCX**.

## Mail Merge dari Excel dan CSV

1. Buka templat surat. Pilih **More → Mailings → Select Recipients**, lalu buka Excel `.xlsx` atau CSV UTF-8. Untuk Excel, pilih lembar yang diperlukan. Baris pertama yang berisi data harus berupa nama kolom unik, misalnya **Nama**, **Kota** dan **Kode**.
2. Tempatkan kursor lalu pilih **Insert Merge Field**. Anda juga dapat mengetik `{{Nama}}` secara langsung di isi, tabel, kop, kaki surat atau catatan. Huruf besar dan kecil pada nama kolom harus sesuai.
3. Buka **Preview Results**. Gunakan panah atau daftar penerima untuk memeriksa hasil. Kolom yang tidak ditemukan menghentikan proses. Sel kosong menghasilkan teks kosong dan peringatan.
4. Pilih **Unduh DOCX ini** untuk satu penerima, atau tentukan nomor awal dan akhir untuk mengunduh beberapa surat dalam ZIP. Nomor dimulai dari 1 untuk penerima pertama, tanpa menghitung judul dan baris kosong. Nama berkas mengikuti nomor tersebut.

Data diproses di perangkat dan tidak disimpan di templat atau draf. Tombol × di samping nama lembar melepas daftar penerima. Setelah membuka kembali templat, pilih ulang berkas data. Tidak ada email yang dikirim.

CSV mendukung koma, titik koma dan tab. Untuk Excel, gunakan nilai hasil rumus yang sudah tersimpan. Aplikasi tidak menghitung ulang rumus. Simpan nomor telepon dan kode sebagai teks agar nol awal tetap ada. Batas impor 10 MB, 10.000 penerima dan 256 kolom. Untuk kumpulan DOCX melebihi 128 MB, pilih rentang lebih kecil.

## Catatan kaki dan catatan akhir

Gunakan **More → Review → Footnote** atau **More → Review → Endnote** di paragraf isi utama. Jika ada teks terpilih, penanda disisipkan setelahnya. Penomoran mengikuti urutan rujukan. Catatan kaki menggunakan 1, 2, 3 dan catatan akhir menggunakan E1, E2, E3.

Klik penanda atau buka **More → Review → Notes** untuk melihat catatan, menuju rujukan, mengedit teks, mengubah jenis, atau menghapus catatan. Undo dan Redo juga berlaku untuk perubahan ini.

Pada **Print Layout** vertikal dan saat mencetak, catatan kaki berada di bawah isi halaman rujukannya, di atas footer. Catatan akhir muncul setelah isi utama. Untuk tampilan tanpa halaman dan **Side to Side**, baca teks catatan di panel Notes. Satu catatan tidak dipecah lintas halaman. Periksa peringatan ukuran pada pratinjau cetak jika catatan sangat panjang.

JSON menyimpan catatan bersama rujukannya. DOCX memakai catatan Word asli dengan teks biasa. Word dapat menerapkan format nomor sendiri. Gambar dan gaya khusus dalam catatan Word tidak dipertahankan.

## Daftar isi otomatis dan navigasi

1. Gunakan **Home → Styles → More Styles** untuk menerapkan Heading 1 sampai Heading 6. Judul kosong dilewati.
2. Tempatkan kursor di blok yang akan didahului daftar isi. Pilih **More → Review → Table of Contents** lalu pilih batas tingkat judul, misalnya **Heading 1–3**.
3. Klik entri untuk menuju judul. Nama, urutan, dan nomor halaman mengikuti perubahan dokumen. Di tampilan tanpa halaman, daftar isi ditampilkan tanpa nomor.

Pilih tingkat lain di menu yang sama untuk memperbarui daftar isi pertama. **Hapus daftar isi** menghapusnya tanpa mengubah judul asli. Kedua operasi mendukung Undo. JSON menyimpan penanda dan batas tingkat judul, sehingga daftar isi dibentuk ulang ketika dibuka.

**View → Navigation Pane** menampilkan hierarki judul dan menandai bagian aktif. Pilih batas tingkat atau cari judul. Hapus centang **Cari hanya judul** untuk mencari teks lain.

Ekspor DOCX membuat bidang TOC Word dengan judul yang tersimpan. Jika nomor halaman belum tampil di Word, pilih daftar isi lalu gunakan **Update Field** agar Word menghitung nomor sesuai tata letaknya.

## Review dan Track Changes

Di **More → Review → Track Changes**, mulai sesi pelacakan isi utama dokumen. Bilah status menampilkan **Track On** dan jumlah revisi. Buka **Review Pane** untuk melihat teks lama dan baru atau memilih komentar dari **Insert → Comment**. Klik judul revisi untuk menuju lokasinya. Teks tambahan ditandai hijau, posisi penghapusan ditandai merah.

- **Accept** menerima satu revisi dan **Reject** memulihkan versi sebelumnya. Setelah semua revisi diselesaikan, klik **Track Changes** untuk berhenti.
- **Accept All** dan **Reject All** menyelesaikan semua revisi sekaligus dan menghentikan pelacakan. Keputusan bisa dibatalkan dengan Undo.
- Revisi menunjukkan selisih terhadap versi awal sesi. Perubahan yang berdekatan dapat digabung. Tabel ditinjau sebagai satu blok. Perubahan struktur dapat menyatukan beberapa paragraf dalam satu keputusan.
- Pelacakan meliputi teks, format, komentar dan blok isi utama. Pengaturan halaman, header, footer, nama penulis dan waktu revisi tidak dilacak.

**Privasi dokumen.** Selama pelacakan aktif, JSON dan draf lokal memuat salinan isi awal, termasuk teks yang sudah dihapus. Selesaikan sesi dan simpan kembali untuk membagikan JSON tanpa versi awal. Ekspor DOCX dan cetak hanya memuat versi terbaru. Riwayat revisi Word tidak diimpor atau diekspor.

## Find & Replace

Buka **Home → Editing → Find** (Ctrl+F) atau **Replace** (Ctrl+H). Hasil aktif berwarna jingga dan hasil lain berwarna kuning. Gunakan Enter atau Shift+Enter di kolom pencarian untuk maju atau mundur, lalu Esc untuk menutup panel.

- **Match case** membedakan huruf besar dan kecil. **Whole words only** mencocokkan kata utuh.
- Untuk membatasi pencarian, pilih teks lalu centang **In selection** sebelum berpindah hasil.
- **Replace** mengganti hasil aktif. **Replace All** mengganti seluruh hasil dalam cakupan aktif. Kolom pengganti kosong menghapus teks yang cocok. Setelah kembali ke editor, gunakan Ctrl+Z untuk membatalkan satu operasi.
- Pencarian mencocokkan teks literal di bagian aktif (isi, header, atau footer) dan tidak melintasi batas paragraf, pemisah baris, atau gambar. Jika hasil mencakup beberapa format, teks baru mengikuti format karakter pertama.

## Ejaan bahasa Indonesia

Buka **Home → Ejaan** atau klik **Ejaan** di bilah status. Garis merah bergelombang menunjukkan kata yang cocok dengan daftar lokal kesalahan umum. Klik pasangan kata di panel untuk melihat posisinya, lalu pilih **Ganti** atau **Abaikan semua**. Panel menampilkan 50 saran pertama. Tautan, kode, dan kata dengan beberapa format berbeda dilewati.

**AutoCorrect** awalnya nonaktif. Aktifkan untuk mengubah misalnya `Resiko` menjadi `Risiko` ketika mengetik spasi, titik, koma, titik koma, tanda seru, tanda tanya, atau kurung tutup. **Ctrl+Z** membatalkan koreksi. Membuka dokumen dan menempelkan teks tidak langsung mengganti kata.

Pemeriksaan berlaku pada isi utama dokumen. Pengaturan dan kata yang diabaikan berlaku selama sesi dokumen, tanpa disimpan ke berkas. Daftar lokal bukan kamus lengkap. Editor juga meminta pemeriksaan bahasa Indonesia dari browser, yang bergantung pada kamus dan pengaturan browser. Saran bawaan browser terpisah dari hitungan panel.

## Mengatur paragraf, daftar dan zoom

- Pilih teks, lalu buka **Home → Line & Paragraph Spacing → Line Spacing Options...**. Atur **Before** dan **After** dalam poin. Pilih **Exactly** untuk tinggi tetap, **At least** untuk tinggi minimum, atau **Multiple** untuk kelipatan bebas. Periksa pratinjau dan pilih **OK**.
- Atur inden baris pertama atau gantung melalui **Special**. Tab **Line and Page Breaks** mengatur pemisahan paragraf dan halaman. Tinggi minimum di peramban menggunakan perkiraan tinggi baris berdasarkan ukuran huruf.
- Panah di samping **Bullets** dan **Numbering** membuka galeri simbol dan format angka. Pilih **Multilevel List** untuk daftar bertingkat. Gunakan **Increase Level** dan **Decrease Level** untuk mengubah tingkat.
- Cubit trackpad di atas area dokumen atau gunakan Ctrl + roda mouse untuk mengatur zoom 50–150%. Klik persentase pada bilah status untuk kembali ke 100%.

## Memotong gambar

Pilih gambar lalu klik **Picture Format → Crop**. Delapan pegangan hitam muncul langsung pada gambar di halaman. Seret sisi atau sudut untuk mengatur batas. Bagian gelap akan dipotong. Seret bagian terang untuk memindahkan area pilihan tanpa mengubah ukurannya. Saat pegangan mendapat fokus, gunakan tombol panah untuk menggesernya sebesar 1% dari ukuran gambar sumber.

Tekan **Enter**, klik **Apply**, atau klik di luar gambar untuk menerapkan potongan. Tekan **Escape** atau pilih **Cancel** untuk membatalkan. Buka **Crop** lagi untuk menyesuaikan batas atau pilih **Reset crop → Apply** untuk mengembalikan seluruh gambar. Menu **Shape** tetap menyediakan potongan berbentuk oval, bintang dan bentuk lainnya.

Klik panah di samping **Crop** atau gunakan opsi berikut selama menyunting gambar di halaman.

- **Aspect Ratio** menyediakan 11 rasio persegi, potret dan lanskap, termasuk 1:1, 4:3, 16:9 dan 9:16. Pegangan mempertahankan rasio selama sesi ini. Pilih **Freeform** untuk mengubah setiap sisi secara bebas.
- **Fill** memperbesar atau memperkecil gambar secara proporsional hingga memenuhi bingkai. Seret area terang untuk memilih bagian gambar yang terlihat.
- **Fit** menampilkan seluruh gambar tanpa mengubah ukuran bingkai. Pola kotak-kotak menandai ruang transparan. Tombol Fit nonaktif saat rasio bingkai berbeda lebih dari 21 kali dari rasio sumber karena batas potongan DOCX yang didukung editor.

Jika gambar dan bingkai sudah berproporsi sama, Fill dan Fit dapat terlihat identik. Coba rasio lain lalu pilih **Apply**. DOCX menyimpan gambar sumber dan potongan yang bisa diedit lagi di Word.

## Menyunting ulang latar gambar di Word

1. Di AksaraDoc pilih gambar, lalu **Picture Format → Remove Background**. Koreksi gambar dengan **Keep** dan **Remove**.
2. Biarkan **Keep original and brush history in file for editing** aktif, pilih **Keep Changes**, lalu ekspor DOCX.
3. Di Word desktop pilih gambar dan buka **Picture Format → Remove Background**. Gunakan **Delete Mark** untuk menghapus tanda lama atau **Mark Areas to Keep** dan **Mark Areas to Remove** untuk menambah tanda. Pilih **Keep Changes** lalu simpan.

Opsi **Add edge guides for Word** aktif secara bawaan. AksaraDoc menambahkan tanda Keep dan Remove di sekitar tepi dan celah gambar untuk membantu Word saat menghitung ulang latar. Untuk gambar kecil, Word mendapat salinan kerja hingga 3× agar tepi lebih stabil saat dihitung ulang. Ukuran cetak tetap sama, tetapi ukuran DOCX bisa bertambah. Nonaktifkan opsi ini sebelum **Keep Changes** untuk menggunakan resolusi asli dan tanda manual saja. Tepi lembut dan bagian rambut masih dapat berubah saat Word menghitung ulang. Berkas yang dapat disunting menyertakan gambar asli, termasuk latar tersembunyi. Untuk membagikan hasil kuas tanpa gambar asli, nonaktifkan penyimpanan riwayat sebelum memilih **Keep Changes** dan ekspor berkas baru.

## Bertukar dokumen Microsoft Word

Pilih **File → Open** dan pilih file Word `.docx`. Periksa nama serta peringatan konversi sebelum mengonfirmasi. **Cancel** mempertahankan dokumen aktif. Untuk mengunduh dokumen Word yang bisa diedit, pilih **File → Export DOCX**. Nama unduhan mengikuti judul dokumen. Ekspor Word terpisah dari tombol Save dan callback `onSave`.

Konversi dilakukan di browser. Aplikasi tidak mengunggah dokumen atau mengambil gambar dari tautan luar. Versi React memuat modul konversi saat diperlukan. Sertakan seluruh folder hasil build saat mendistribusikan aplikasi.

- Fitur yang didukung mencakup judul, paragraf, pemformatan teks dasar, tautan web, daftar, tabel dengan sel gabungan, gambar tertanam, pemisah halaman dan kolom, ukuran kertas, margin, kop, kaki halaman, dan bidang nomor halaman.
- Impor menerima file `.docx` tanpa enkripsi hingga 32 MiB. Batas komponen yang dibaca setelah ekstraksi adalah 64 MiB, dengan maksimal 12 MiB per berkas XML dan 32 MiB total gambar yang digunakan. Untuk format lama `.doc`, simpan dahulu sebagai `.docx` di Word.
- Tampilan dapat berubah karena font, gaya turunan, atau perhitungan halaman Word. Editor menerapkan tata letak bagian terakhir ke seluruh dokumen. Komentar, catatan kaki, pelacakan perubahan, persamaan, grafik, objek mengambang, dan lampiran tidak dipertahankan sepenuhnya. Gunakan **Save JSON** untuk menyimpan salinan asli AksaraDoc sebelum bertukar file.

Contoh impor ada di `scripts/fixtures/word-report.docx`. Pengujian `npm run test:files` memeriksa hasil impor, struktur ekspor, pembacaan ulang DOCX, dan penolakan arsip rusak.

## Drawing Tools

Pilih **Insert → Shapes**, lalu pilih bentuk SVG. Saat bentuk dipilih, tab **Shape Format** menampilkan kontrol untuk mengubah bentuk, teks, tata letak, serta ukuran.

- Seret bentuk untuk memindahkannya. Saat fokus ada di editor, tombol panah menggeser 0,1 cm dan Shift + panah menggeser 1 cm.
- Seret salah satu dari delapan titik untuk mengubah ukuran atau masukkan **Height** dan **Width** dalam sentimeter lalu tekan Enter. Pegangan di atas bentuk memutar objek. Tahan Shift untuk memutar dalam kelipatan 15°.
- **Shape Fill** menerima warna, gradien, tekstur, serta gambar PNG, JPEG, WebP, atau GIF lokal. **Shape Outline** mengatur warna, ketebalan, serta pola garis. **Shape Effects** mengatur efek tampilan.
- Gunakan **Edit Text** untuk menulis di dalam bentuk dan **WordArt Styles** untuk mengatur gaya teks. **Create Link** menerima URL HTTP atau HTTPS. Ctrl + klik atau Cmd + klik membuka tautan.
- Gunakan **Layout Options** untuk mengatur aliran teks dan **Selection Pane** untuk memilih bentuk lain dari daftar. Pengaturan lapisan berguna ketika bentuk bertumpuk.
- Simpan JSON untuk mengedit kembali semua atribut. Ekspor DOCX menyertakan gambar SVG sejajar teks beserta PNG cadangan. Posisi bebas, tautan, dan efek tampilan CSS dapat berubah saat dikonversi. Jika DOCX dibuka kembali, bentuk menjadi gambar.

## Table Tools

**Insert → Table → Excel Spreadsheet** membuat kisi kosong atau mengimpor nilai dari lembar berkas `.xlsx` lokal ke tabel yang dapat diedit. Pilih lembar sebelum menekan Insert. Batas berkas 10 MB, dengan maksimal 100 baris berisi data dan 30 kolom. Rumus menggunakan hasil terakhir yang tersimpan di berkas. Tabel tidak terhubung ke sumber setelah impor.

Klik sel tabel di badan dokumen untuk menampilkan **Table Design** dan **Table Layout**. Seret batas kolom atau baris untuk mengubah ukuran. Klik ikon panah empat arah untuk memilih tabel atau seret ikon ke paragraf tujuan. Kotak kanan bawah mengubah ukuran seluruh tabel.

- **Table Design** menyediakan galeri gaya, opsi baris dan kolom, warna latar sel, serta pengaturan garis. Pilih pola, ketebalan, dan warna sebelum memakai **Borders** atau **Border Painter**. Gaya kustom tersedia selama sesi editor. Simpan dokumen dalam JSON untuk mempertahankan format lengkap.
- **Table Layout** menyediakan seleksi, tambah dan hapus baris atau kolom, gabung dan pisah sel, ukuran, AutoFit, perataan, arah teks dan margin. Untuk memisahkan tabel, pilih baris pertama tabel kedua. Pemisahan dinonaktifkan jika ada sel gabungan yang melintasi batas itu.
- **Draw Table** membagi sel saat digores secara vertikal atau horizontal. **Eraser** menyatukan sel yang sisinya berimpit atau menghapus garis tepi. **Border Painter** menerapkan pena ke sisi terdekat. Tekan `Escape` untuk keluar.
- **Sort** mengurutkan tabel tanpa sel gabungan. **Repeat Header Rows** mengulang baris dari awal tabel hingga akhir seleksi saat berganti halaman. **Convert to Text** menyediakan pemisah tab, koma, atau paragraf.
- **Formula** menghitung SUM, AVERAGE, COUNT, MIN, atau MAX dari angka di atas, bawah, kiri, atau kanan sel aktif. Hasil menggantikan isi sel sebagai angka tetap. Jalankan kembali setelah data berubah.

## Penggaris interaktif

Aktifkan **View → Ruler** dalam **Print Layout**. Skala sentimeter mengikuti zoom dan ukuran kertas. Klik dua kali area kosong atau margin abu-abu pada salah satu penggaris untuk membuka **Page Setup**.

- Seret segitiga atas untuk menggeser baris pertama. Segitiga bawah kiri menggeser baris berikutnya dan kotak di bawahnya menggeser seluruh paragraf. Segitiga kanan mengatur batas kanan.
- Klik tombol sudut kiri atas untuk memilih tab kiri, tengah, atau kanan. Klik area putih penggaris horizontal untuk memasang posisi tab, lalu tekan `Tab` di paragraf. Seret penanda untuk memindahkannya atau tarik keluar penggaris untuk menghapusnya.
- Letakkan kursor di sel tabel untuk melihat batas kolom dan baris. Seret kotak bertitik pada penggaris atas untuk mengubah lebar kolom atau pada penggaris kiri untuk mengubah tinggi baris. Di dalam tabel, `Tab` tetap berpindah sel.
- Saat penanda mendapat fokus, gunakan tombol panah sesuai sumbunya untuk menggeser posisi. Tekan `Delete` untuk menghapus penanda tab yang dipilih.

## Tata letak dan pencetakan

- Pada **Print Layout** dan **Read Mode** vertikal, teks mengalir ke kolom berikutnya lalu ke halaman berikutnya. Halaman kosong akibat penghapusan teks akan hilang otomatis.
- Pilih **Layout → Columns** untuk memilih satu, dua, tiga, atau dua kolom dengan lebar berbeda (**Left** dan **Right**). Gunakan **More Columns…** untuk mengatur hingga enam kolom dan jarak antarkolom. **Layout → Breaks → Column** memulai kolom baru.
- Pemisah otomatis hanya mengatur tampilan. JSON dan riwayat Undo tetap mengikuti isi yang diedit. Untuk memulai halaman tertentu secara permanen, gunakan Ctrl+Enter.
- Untuk tabel panjang, pilih **Insert → Table → Insert Table…** lalu centang **Repeat first row as header across columns and pages**. Pada tabel yang sudah ada, klik sel lalu pilih **Insert → Table → Toggle header row**. Edit judul di baris pertama. Salinan di kolom berikutnya diperbarui otomatis tanpa menambah baris ke JSON.
- Editor vertikal dan pratinjau cetak memakai pengukuran yang sama untuk dokumen multikolom dan tabel tingkat atas. Baris yang terhubung oleh sel gabungan dipertahankan bersama. Jika kepala tabel dan baris lanjutan tidak muat bersama, salinan kepala tabel dilewati. Mode **Side to Side** memakai aliran horizontal tersendiri.
- Klik judul untuk mengganti nama. Gunakan Ctrl+S untuk menyimpan saat editor aktif.
- Tekan Ctrl+Enter untuk memulai halaman baru. Klik dua kali area atas atau bawah kertas untuk mengedit kop atau kaki halaman.
- Tekan Ctrl+P di editor untuk memeriksa pembagian halaman otomatis. Tekan Esc untuk kembali.
- Pilih **File → Export PDF**, lalu **Print / Save as PDF** dan pilih **Save as PDF** di dialog browser. Sesuaikan ukuran kertas dengan pratinjau dan nonaktifkan kop serta kaki halaman bawaan browser.
- Periksa peringatan di pratinjau. Objek yang lebih besar dari area cetak, seperti satu baris tabel yang sangat tinggi, bisa terpotong. Kecilkan objek atau sesuaikan margin sebelum mencetak.

## Pengembangan dari kode sumber

Gunakan Node.js yang kompatibel dengan Vite 8 dan npm.

```sh
npm ci
npm run dev
```

Jalankan `npm run build` lalu `npm run preview` untuk membuka demo produksi di `/` dan contoh mandiri di `/standalone.html`. Build demo membersihkan folder `dist`, lalu build pustaka mengisi `dist/lib` dan `dist/browser`.

Untuk memeriksa tampilan dan cetak setelah build, jalankan `node scripts/browser-check.cjs` dari direktori proyek. Pemeriksaan opsional ini memerlukan Google Chrome dan modul Node.js `playwright`. Tangkapan layar dan PDF disimpan di `releases/browser-check/`.

## Pemeriksaan dan rilis lokal

Gunakan Node.js 24 dan jalankan `npm ci` sebelum menguji. Contoh berkas tersedia di `scripts/fixtures`.

- `npm run typecheck` menjalankan pemeriksaan TypeScript ketat.
- `npm run test:unit` menguji fitur editor, pengolahan berkas, DOM simulasi dan regresi dokumen panjang.
- Setelah build, `npm run test:phase-b` menguji penggaris, indentasi, tab, Page Setup, mode baca-saja dan perubahan ukuran tabel di DOM simulasi.
- `npm run test:phase-c` menguji tab kontekstual, gaya, operasi sel, rumus dan kontrol tabel pada hasil build.
- `npm run test:spec` memeriksa susunan tab, Share, gaya Title, ukuran UI, dialog Page Setup, header dan footer, serta pengaturan bentuk.
- `npm run test:phase-d` menguji urutan Insert, Drawing Tools, manipulasi SVG pada beberapa tingkat zoom, dan pemulihan bentuk dari HTML.
- `npm run benchmark` mengukur operasi mesin editor pada 3.000 paragraf dan 87.300 kata. Bandingkan hasil pada perangkat yang sama dengan beban kerja sebanding.
- `npm test` mencakup pemeriksaan tipe, seluruh uji fitur, build demo dan pustaka, uji HTML mandiri, serta instalasi TGZ ke aplikasi React sementara. Pengujian ini memerlukan akses ke dependensi npm.
- `npm run release:local` menjalankan rangkaian tersebut, mengukur performa, lalu menulis arsip, dokumentasi, dan SHA-256 di `releases/<versi>`. Menjalankannya lagi memperbarui berkas untuk versi yang sama. Perintah ini tidak mempublikasikan paket.
