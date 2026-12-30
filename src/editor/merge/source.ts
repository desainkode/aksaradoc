import Papa from "papaparse";
import { unzipSync, strFromU8 } from "fflate";
import SSF from "ssf";

export type Recipients={headers:string[];rows:string[][]};
export type Source={sheets:string[];read:(index:number)=>Recipients};
const mb=1024*1024;

function table(values:string[][]):Recipients {
  const [first,...rows]=values.filter(row=>row.some(cell=>cell?.trim()));
  if(!first || !rows.length) throw Error("Diperlukan baris judul dan minimal satu penerima.");
  const headers=Array.from(first,v=>v?.trim()??"");
  if(headers.some(h=>!h || /[{}\r\n]/.test(h)) || new Set(headers).size!==headers.length)
    throw Error("Nama kolom harus unik, terisi, dan tanpa kurung kurawal atau baris baru.");
  if(rows.some(r=>r.length>headers.length)) throw Error("Ada data di luar kolom berjudul.");
  if(headers.length>256 || rows.length>10000) throw Error("Batas data 256 kolom dan 10.000 penerima.");
  return {headers,rows};
}

const all=(el:Element|undefined,tag:string)=>Array.from(el?.getElementsByTagNameNS("*",tag)??[]);
const attr=(el:Element,name:string)=>Array.from(el.attributes).find(a=>a.localName===name)?.value??"";
const rich=(el:Element)=>all(el,"t").map(n=>n.textContent).join("");

export type Spreadsheet={sheets:string[];read:(index:number)=>string[][]};
export function readSpreadsheet(bytes:Uint8Array):Spreadsheet {
  if(bytes.length>10*mb) throw Error("Pilih berkas maksimal 10 MB.");
  let total=0;
  const files=unzipSync(bytes,{filter:f=>{
    if(!/^xl\/(workbook|_rels\/workbook\.xml\.rels|styles|sharedStrings|worksheets\/sheet\d+)(?:\.xml)?$/.test(f.name)) return false;
    total+=f.originalSize;
    if(total>32*mb || f.originalSize>16*mb) throw Error("Lembar Excel terlalu besar.");
    return true;
  }});
  function xml(path:string) {
    if(!files[path]) return;
    const text=strFromU8(files[path]);
    if(/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("XML tidak didukung.");
    const root=new DOMParser().parseFromString(text,"application/xml").documentElement;
    if(!root || root.localName==="parsererror" || all(root,"parsererror").length) throw Error("XML Excel rusak.");
    return root;
  }
  const book=xml("xl/workbook.xml");
  const rels=new Map(all(xml("xl/_rels/workbook.xml.rels"),"Relationship")
    .filter(el=>attr(el,"TargetMode")!=="External")
    .map(el=>[attr(el,"Id"),"xl/"+attr(el,"Target").replace(/^(\/xl\/|\.\/)/,"")]));
  const sheets=all(book,"sheet").map(el=>({name:attr(el,"name"),path:rels.get(attr(el,"id"))}))
    .filter(s=>s.path && /^xl\/worksheets\/sheet\d+\.xml$/.test(s.path) && files[s.path]);
  if(!sheets.length) throw Error("Tidak ada lembar Excel yang dapat dibaca.");
  const strings=all(xml("xl/sharedStrings.xml"),"si").map(rich);
  const styles=xml("xl/styles.xml");
  const formats=new Map(all(styles,"numFmt").map(el=>[attr(el,"numFmtId"),attr(el,"formatCode")]));
  const cells=all(all(styles,"cellXfs")[0],"xf").map(el=>attr(el,"numFmtId"));
  const props=all(book,"workbookPr")[0];
  const date1904=!!props && ["1","true"].includes(attr(props,"date1904"));
  function value(cell:Element) {
    const type=attr(cell,"t");
    if(type==="inlineStr") return rich(cell);
    const v=all(cell,"v")[0]?.textContent??"";
    if(type==="e" || (!v && all(cell,"f").length)) throw Error("Periksa rumus sel "+attr(cell,"r")+" dan simpan ulang hasilnya di Excel.");
    if(!v) return "";
    if(type==="s") {
      const text=strings[Number(v)];
      if(text===undefined) throw Error("Teks sel Excel tidak ditemukan.");
      return text;
    }
    if(type==="b") return v==="1"?"TRUE":"FALSE";
    if(type && type!=="n") return v;
    const id=cells[Number(attr(cell,"s"))]??"0";
    if(id==="0" || !Number.isFinite(Number(v))) return v;
    return SSF.format(formats.get(id)??Number(id),Number(v),{date1904});
  }
  return {sheets:sheets.map(s=>s.name),read(index){
    const rows:string[][]=[];
    for(const row of all(xml(sheets[index].path!),"row")) {
      const data:string[]=[];
      let next=0;
      for(const cell of all(row,"c")) {
        const code=/^[A-Z]+/.exec(attr(cell,"r"))?.[0];
        const col=code ? Array.from(code).reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1 : next;
        next=col+1;
        const text=value(cell);
        if(!text) continue;
        if(col>=256) throw Error("Maksimal 256 kolom.");
        data[col]=text;
      }
      if(data.length) rows.push(data);
    }
    return rows;
  }};
}

export function readSource(name:string,bytes:Uint8Array):Source {
  if(bytes.length>10*mb) throw Error("Pilih berkas maksimal 10 MB.");
  if(/\.xlsx$/i.test(name)) {
    const book=readSpreadsheet(bytes);
    return {sheets:book.sheets,read:index=>table(book.read(index))};
  }
  if(!/\.csv$/i.test(name)) throw Error("Gunakan Excel (.xlsx) atau CSV UTF-8.");
  const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  const parsed=Papa.parse<string[]>(text,{skipEmptyLines:"greedy",delimitersToGuess:[",",";","\t"]});
  if(parsed.errors.some(e=>e.code!=="UndetectableDelimiter")) throw Error("Format CSV rusak. Periksa tanda kutip dan pemisah.");
  const data=table(parsed.data);
  return {sheets:["CSV"],read:()=>data};
}
