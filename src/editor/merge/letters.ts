import type { JSONContent as Node } from "@tiptap/react";
import type { SavedPart } from "../documentFile";
import type { Settings } from "../workspace";
import type { Recipients } from "./source";

export type Template={body:Node;header:SavedPart;footer:SavedPart};

export function mergeLetter(template:Template,data:Recipients,index:number) {
  const row=data.rows[index];
  if(!row) throw Error("Nomor penerima di luar jangkauan.");
  const fields=new Map(data.headers.map((h,i)=>[h,row[i]??""]));
  const empty=new Set<string>(),missing=new Set<string>();
  let count=0;
  function lookup(name:string) {
    const key=name.trim();
    count++;
    if(!fields.has(key)) missing.add(key);
    const value=fields.get(key)??"";
    if(!value.trim()) empty.add(key);
    return value;
  }
  // Join adjacent text spans for matching only. Keep the original formatting
  // outside a field, and take the first character's marks for its replacement.
  function expand(run:Node[],out:Node[],code:boolean) {
    const text=run.map(n=>n.text).join("");
    let cursor=0,offset=0,i=0;
    function copy(end:number,emit:boolean) {
      while(cursor<end) {
        const n=run[i];
        const stop=offset+n.text!.length;
        const next=Math.min(stop,end);
        if(emit && next>cursor) out.push({...n,text:text.slice(cursor,next)});
        cursor=next;
        if(cursor===stop) {offset=stop;i++;}
      }
    }
    for(const match of text.matchAll(/\{\{([^{}\r\n]+)\}\}/g)) {
      copy(match.index,true);
      const first=run[i];
      const value=lookup(match[1]);
      const lines=code ? [value] : value.split(/\r\n?|\n/);
      lines.forEach((line,k)=>{
        if(k) out.push({type:"hardBreak"});
        if(line) out.push({...first,text:line});
      });
      copy(match.index+match[0].length,false);
    }
    copy(text.length,true);
  }
  function fill(node:Node):Node {
    if(node.type==="noteReference") return {...node,attrs:{...node.attrs,
      text:node.attrs!.text.replace(/\{\{([^{}\r\n]+)\}\}/g,(_:string,key:string)=>lookup(key))}};
    if(!node.content) return node;
    const content:Node[]=[];
    let run:Node[]=[];
    for(const child of node.content) {
      if(child.type==="text") {run.push(child);continue;}
      if(run.length) {expand(run,content,node.type==="codeBlock");run=[];}
      content.push(fill(child));
    }
    if(run.length) expand(run,content,node.type==="codeBlock");
    return {...node,content};
  }
  function band(part:SavedPart):SavedPart {
    return {...part,documents:Object.fromEntries(Object.entries(part.documents).map(([key,n])=>[key,fill(n)]))};
  }
  const body=fill(template.body);
  const header=band(template.header),footer=band(template.footer);
  if(missing.size) throw Error("Kolom tidak ditemukan: "+[...missing].join(", "));
  if(!count) throw Error("Sisipkan kolom melalui Insert Merge Field atau ketik {{NamaKolom}}.");
  return {body,header,footer,empty:[...empty]};
}

export async function generateLetters(template:Template,data:Recipients,settings:Settings,start:number,end:number,
  progress:(done:number)=>void,signal:AbortSignal) {
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>=data.rows.length)
    throw Error("Periksa rentang penerima.");
  const {exportDocx}=await import("../word/exportDocx");
  const files:Record<string,Uint8Array>={};
  const warnings=new Set<string>();
  let size=0,blanks=0;
  for(let i=start;i<=end;i++) {
    signal.throwIfAborted();
    const letter=mergeLetter(template,data,i);
    if(letter.empty.length) blanks++;
    const result=await exportDocx(letter.body,settings,letter.header,letter.footer);
    signal.throwIfAborted();
    result.warnings.forEach(w=>warnings.add(w));
    const name="Surat-"+String(i+1).padStart(4,"0")+".docx";
    size+=result.data.byteLength;
    if(size>128*1024*1024) throw Error("Hasil melebihi 128 MB. Pilih rentang yang lebih kecil.");
    files[name]=new Uint8Array(result.data);
    progress(i-start+1);
    if(i<end) await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(blanks) warnings.add(blanks+" surat memiliki kolom kosong.");
  if(start===end) return {name:Object.keys(files)[0],bytes:Object.values(files)[0],warnings:[...warnings]};
  const {zipSync}=await import("fflate");
  signal.throwIfAborted();
  return {name:"Surat-"+(start+1)+"-"+(end+1)+".zip",bytes:zipSync(files,{level:0}),warnings:[...warnings]};
}
