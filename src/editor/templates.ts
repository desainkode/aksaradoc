import type { JSONContent as Node } from "@tiptap/react";

type Options={landscape?:boolean;footer?:string;numbered?:boolean};
type Template={id:string;title:string;category:string;description:string;color:string;blocks:Node[];options?:Options};

const ink="#17385C",teal="#08675E",plum="#743451",gold="#955520",gray="#475569";
function line(text:string,size=11,color="#202D3D",bold=false,align="left",space=7):Node {
  const marks=[{type:"fontStyle",attrs:{"font-size":size+"pt",color}},...(bold?[{type:"bold"}]:[])];
  return {type:"paragraph",attrs:{"text-align":align,"margin-bottom":space+"pt","line-height":"1.35"},
    content:text?[{type:"text",text,marks}]:[]};
}
const label=(text:string,color=ink)=>line(text,10,color,true);
const title=(text:string,color=ink)=>line(text,24,color,true);
const heading=(text:string,level=1):Node=>({...line(text,level===1?18:14,ink,true),type:"heading",attrs:{level,"margin-bottom":"9pt"}});
const rule:Node={type:"horizontalRule"};
const page:Node={type:"pageBreak",attrs:{kind:"Page"}};
function table(...rows:string[][]):Node {
  return {type:"table",content:rows.map((row,i)=>({type:"tableRow",content:row.map(value=>({
    type:i?"tableCell":"tableHeader",attrs:{colspan:1,rowspan:1},content:[line(value,10,ink,!i)],
  }))}))};
}

export const templates:Template[]=[
  {id:"surat-resmi",title:"Surat resmi",category:"Surat",color:ink,description:"Kop instansi, nomor surat, perihal, dan tanda tangan.",blocks:[
    line("[Nama instansi]",20,ink,true,"center",2),
    line("[Alamat instansi]   ·   [Kontak instansi]",10,gray,false,"center"),rule,
    line("[Kota], [Tanggal surat]",11,gray,false,"right"),
    line("Nomor     [Nomor surat]"),line("Perihal     [Perihal]",11,ink,true),
    line("Yth. [Nama penerima]"),line("[Alamat penerima]"),line("Dengan hormat,"),
    line("Sehubungan dengan [latar belakang], kami bermaksud menyampaikan [tujuan surat]."),
    line("Kami mengharapkan [tindak lanjut] paling lambat [batas waktu]. Untuk informasi lebih lanjut, silakan menghubungi [narahubung]."),
    line("Atas perhatian dan kerja sama Anda, kami mengucapkan terima kasih.",11,gray,false,"left",18),
    line("Hormat kami,"),line("[Jabatan]",11,gray,false,"left",38),label("[Nama penanda tangan]"),
  ]},
  {id:"undangan",title:"Undangan Mail Merge",category:"Surat",color:teal,description:"Sesuai dengan kolom Nama, Kode, Kota, dan Tanggal pada contoh Mail Merge.",blocks:[
    label("[Nama penyelenggara]",teal),title("Undangan [Nama acara]",teal),rule,
    line("Kode peserta    {{Kode}}",11,teal,true,"right"),line("Yth. {{Nama}}",12,ink,true),line("di {{Kota}}"),
    line("Dengan hormat,"),line("Kami mengundang Anda untuk menghadiri [Nama acara] yang akan diselenggarakan pada"),
    label("Tanggal     {{Tanggal}}",teal),line("Waktu        [Jam acara]"),line("Tempat      [Lokasi acara]"),
    line("Mohon tunjukkan kode peserta saat registrasi. Silakan mengonfirmasi kehadiran melalui [Kontak panitia]."),
    line("Kami menantikan kehadiran Anda."),line("Salam hangat,",11,gray,false,"left",32),label("[Nama penyelenggara]",teal),
  ]},
  {id:"cv",title:"CV profesional",category:"Karier",color:teal,description:"Profil satu halaman dengan pengalaman, pendidikan, dan keahlian.",blocks:[
    title("[Nama lengkap]",teal),line("[Bidang keahlian]",14,ink,true),
    line("[Kota]   ·   [Email]   ·   [Telepon]   ·   [Portofolio]",10,gray),rule,
    label("PROFIL",teal),line("[Ringkasan pengalaman dan keahlian utama]"),
    label("PENGALAMAN KERJA",teal),line("[Jabatan]  /  [Perusahaan]",13,ink,true),
    line("[Periode kerja]",10,gray),line("•  [Tanggung jawab utama]"),line("•  [Pencapaian terukur]"),
    label("PROYEK PILIHAN",teal),line("[Nama proyek]",12,ink,true),line("[Kontribusi dan hasil proyek]"),
    label("PENDIDIKAN",teal),line("[Program studi]  /  [Institusi]  /  [Tahun lulus]"),
    label("KEAHLIAN",teal),line("[Keahlian teknis dan bahasa]"),
  ]},
  {id:"lamaran",title:"Surat lamaran kerja",category:"Karier",color:plum,description:"Surat pengantar untuk mendampingi CV dan portofolio.",blocks:[
    title("[Nama lengkap]",plum),line("[Email]   ·   [Telepon]",10,gray),rule,
    line("[Kota], [Tanggal surat]",11,gray,false,"right"),
    line("Yth. Tim Rekrutmen"),label("[Nama perusahaan]",plum),
    line("Lamaran untuk posisi [Posisi]",14,plum,true),line("Dengan hormat,"),
    line("Saya mengajukan lamaran untuk posisi [Posisi] di [Nama perusahaan]. Saya tertarik pada kesempatan ini karena [alasan melamar]."),
    line("Dalam pekerjaan saya sebagai [jabatan sebelumnya], saya [contoh pencapaian]. Pengalaman tersebut membekali saya dengan [keterampilan yang relevan]."),
    line("Saya melampirkan CV untuk bahan pertimbangan. Saya siap membahas bagaimana pengalaman saya dapat mendukung [kebutuhan tim]."),
    line("Terima kasih atas waktu dan perhatian Anda."),line("Hormat saya,",11,gray,false,"left",35),label("[Nama lengkap]",plum),
  ]},
  {id:"notulen",title:"Notulen rapat",category:"Kerja",color:ink,description:"Agenda, keputusan, penanggung jawab, dan tenggat tindak lanjut.",blocks:[
    label("[Nama tim]"),title("Notulen rapat"),line("[Topik rapat]",14,ink,true),
    line("[Tanggal]   ·   [Jam]   ·   [Lokasi atau tautan]"),rule,
    line("Pemimpin rapat     [Pemimpin]"),line("Notulis                    [Notulis]"),line("Peserta                   [Peserta]"),
    heading("Pokok pembahasan",2),line("[Ringkasan pembahasan]"),
    heading("Keputusan",2),line("[Keputusan bersama]"),
    heading("Tindak lanjut",2),table(["Tugas","Penanggung jawab","Tenggat"],["[Tugas pertama]","[Pelaksana]","[Tenggat]"],["","",""]),
    line("Rapat berikutnya     [Jadwal berikutnya]",10,gray),
  ]},
  {id:"invoice",title:"Invoice jasa",category:"Kerja",color:gold,description:"Tagihan dengan rincian layanan, total, dan tujuan pembayaran. Nominal diisi manual.",blocks:[
    label("[Nama usaha]",gold),title("INVOICE",gold),line("[Nomor invoice]",12,ink,true),
    line("Tanggal terbit    [Tanggal terbit]           Jatuh tempo    [Jatuh tempo]"),rule,
    label("DITAGIHKAN KEPADA",gold),line("[Nama klien]",13,ink,true),line("[Alamat klien]"),
    table(["Layanan","Kuantitas","Tarif (Rp)","Jumlah (Rp)"],["[Layanan]","[Kuantitas]","[Tarif]","[Jumlah]"],["","","",""]),
    line("Total pembayaran    Rp[Total tagihan]",14,gold,true,"right",20),
    label("PEMBAYARAN",gold),line("[Nama bank]   /   [Nomor rekening]   /   [Pemilik rekening]"),
    line("Cantumkan [Nomor invoice] pada keterangan transfer. Kirim bukti pembayaran ke [Kontak penagihan]."),
  ]},
  {id:"proposal",title:"Proposal kegiatan",category:"Kerja",color:plum,description:"Rencana kegiatan, jadwal, anggaran, dan persetujuan.",blocks:[
    label("PROPOSAL KEGIATAN",plum),title("[Nama kegiatan]",plum),line("[Penyelenggara]   ·   [Periode]"),rule,
    heading("Latar belakang",2),line("[Masalah atau kebutuhan yang ingin dijawab]"),
    heading("Tujuan dan sasaran",2),line("[Tujuan kegiatan]"),line("Peserta    [Kelompok sasaran]"),
    heading("Pelaksanaan",2),line("[Tanggal]   ·   [Lokasi]"),line("[Susunan kegiatan]"),
    heading("Rencana anggaran",2),table(["Komponen","Keterangan","Biaya (Rp)"],["[Komponen]","[Rincian]","[Biaya]"],["Total","","[Total anggaran]"]),
    line("Disusun oleh [Ketua panitia]"),line("Disetujui oleh [Penanggung jawab]"),
  ]},
  {id:"laporan",title:"Laporan kegiatan",category:"Kerja",color:ink,description:"Sampul, daftar isi dinamis, bab, dan nomor halaman.",options:{numbered:true,footer:"[Nama organisasi]"},blocks:[
    line("LAPORAN KEGIATAN",12,teal,true,"left",75),line("[Nama kegiatan]",30,ink,true),
    line("[Periode laporan]",16,teal),rule,line("[Nama organisasi]",12,ink,true),line("Disusun oleh [Penyusun]"),
    page,{type:"tableOfContents",attrs:{depth:2}},page,
    heading("1. Pendahuluan"),heading("1.1 Tujuan",2),line("[Tujuan utama kegiatan]"),
    heading("1.2 Pelaksanaan",2),line("[Waktu dan lokasi kegiatan]"),line("[Uraian pelaksanaan]"),
    heading("2. Hasil dan evaluasi"),table(["Indikator","Target","Realisasi"],["[Indikator]","[Target]","[Realisasi]"]),
    line("[Evaluasi hasil]"),heading("3. Rekomendasi"),line("[Rekomendasi dan langkah berikutnya]"),
  ]},
  {id:"sertifikat",title:"Sertifikat penghargaan",category:"Acara",color:gold,description:"Sertifikat A4 mendatar dengan nama penerima dan ruang tanda tangan.",options:{landscape:true},blocks:[
    line("[Nama penyelenggara]",13,ink,true,"center",18),rule,
    line("SERTIFIKAT PENGHARGAAN",25,gold,true,"center",6),
    line("Nomor   [Nomor sertifikat]",10,gray,false,"center",18),
    line("Diberikan kepada",12,gray,false,"center"),
    line("[Nama penerima]",28,ink,true,"center",14),
    line("atas kontribusinya sebagai [Peran] dalam kegiatan",12,gray,false,"center"),
    line("[Nama kegiatan]",17,teal,true,"center",16),
    line("[Kota], [Tanggal]",11,gray,false,"center",36),
    line("[Nama penanda tangan]",12,ink,true,"center",2),line("[Jabatan]",10,gray,false,"center"),rule,
  ]},
];

export function buildTemplate(template:Template,values:Record<string,string>={}) {
  const fields=new Set<string>();
  const substitute=(value:string)=>value.replace(/\[([^\]]+)\]/g,(original,key:string)=>{
    fields.add(key);
    return Object.hasOwn(values,key) && values[key].trim() ? values[key].trim() : original;
  });
  function fill(n:Node):Node {
    if(n.text) return {...n,text:substitute(n.text)};
    return n.content ? {...n,content:n.content.map(fill)} : {...n};
  }
  const content=template.blocks.map(fill);
  const {footer,landscape=false,numbered=false}=template.options??{};
  const file={type:"doc",title:template.title,content,layout:{landscape},
    runningParts:{number:numbered?"Bottom":"None",differentFirst:numbered,
      footer:footer?{independent:[],documents:{"0/default":{type:"doc",content:[fill(line(footer,9,gray))]}}}:undefined}};
  return {file,fields:[...fields]};
}
