// Build a portable, entirely local smoke test for Safari and other browsers.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {cases,markers,words} from "./fixtures/complex.mjs";
const css=readFileSync("dist/browser/aksaradoc.css","utf8");
const bundle=readFileSync("dist/browser/aksaradoc.global.js","utf8");
const notices=readFileSync("dist/browser/THIRD_PARTY_NOTICES.md","utf8");
async function run(cases,markers,words){
  const report=document.getElementById("result");
  const log=text=>report.textContent+=text+"\n";
  const check=(condition,msg)=>{if(!condition)throw Error(msg)};
  log(navigator.userAgent);
  try {
    for(const [name,initialContent] of Object.entries(cases)){
      const api=AksaraDoc.mount(document.getElementById("host"),{initialContent});
      try {
        for(let i=0;!api.isReady()&&i<300;i++)await new Promise(r=>setTimeout(r,50));
        check(api.isReady(),"Editor tidak siap");
        const original=api.getHTML();
        const frame=document.getElementById("preview");
        const print=await api.getPrintHTML();
        await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc=print});
        const doc=frame.contentDocument;
        await doc.fonts.ready;
        const pages=[...doc.querySelectorAll(".print-page")];
        const text=pages.map(p=>p.textContent).join("");
        const expected=name==="spans"?markers:words;
        check(pages.length>1&&pages.every(p=>p.textContent.includes("Heading")),"Header hilang");
        check((text.match(/row\d{3}|word\d{3}/g)||[]).join()===expected.join(),"Urutan teks berubah");
        check(text.split("Region").length===2,"Duplikat atau kehilangan sel");
        check([...doc.querySelectorAll(".print-column")].every(c=>c.scrollHeight<=c.clientHeight+1&&c.scrollWidth<=c.clientWidth+1),"Konten melewati batas");
        check(api.getHTML()===original,"Isi editor berubah");
        const bytes=new Uint8Array((await api.exportDOCX()).data);
        check(bytes[0]===80&&bytes[1]===75,"Ekspor DOCX gagal");
        log(name+" — "+pages.length+" halaman, "+expected.length+" penanda, DOCX "+bytes.length+" byte");
      }finally{api.unmount()}
    }
    log("LULUS");
  }catch(e){log("GAGAL — "+e.message)}
}
const args=JSON.stringify([cases,markers,words]).replaceAll("<","\\u003c");
mkdirSync("releases/fidelity",{recursive:true});
writeFileSync("releases/fidelity/cek-tabel.html",`<!doctype html><html lang="id"><meta charset="utf-8">
<title>Uji tabel AksaraDoc</title><style>${css}</style>
<body style="font:16px system-ui;margin:20px"><h1>Uji tabel AksaraDoc</h1><pre style="white-space:pre-wrap" id="result"></pre>
<iframe id="preview" title="Pratinjau cetak" style="width:100%;height:68vh;border:0"></iframe>
<div id="host" style="position:absolute;left:-9000px;top:0;width:1280px;height:850px"></div>
<details><summary>Lisensi pihak ketiga</summary><pre>${notices.replaceAll("&","&amp;").replaceAll("<","&lt;")}</pre></details>
<script>${bundle.replace(/<\/script/gi,"<\\/script")}</script><script>(${run.toString()})(...${args})</script></body></html>`);
