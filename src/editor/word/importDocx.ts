import { strFromU8, unzipSync } from "fflate";
import type { JSONContent as Node } from "@tiptap/react";
import type { Schema } from "@tiptap/pm/model";
import { readDocument, type SavedPart } from "../documentFile";
import { defaults, papers, validSize } from "../workspace";

import {updatedBrush} from "./background";
import {readBrush,sides} from "../pictureEditsData";
import {geometry,readView} from "./pictureXml";
import {decodePicture,renderPicture,validKey} from "../pictureEffects";
import {policy,resource} from "../fidelity";

const children=(el?:Element|null,name?:string)=>Array.from(el?.childNodes??[])
  .filter((n):n is Element=>n.nodeType===1 && (!name || (n as Element).localName===name));
const child=(el:Element|null|undefined,name:string)=>children(el,name)[0];
const attr=(el?:Element|null,key="val")=>Array.from(el?.attributes??[]).find(a=>a.localName===key)?.value??"";
const val=(el:Element|undefined,name:string)=>attr(child(el,name));
const on=(el?:Element)=>!!el && !["false","0","off"].includes(attr(el));
const descendants=(el:Element|undefined,name:string)=>Array.from(el?.getElementsByTagNameNS("*",name)??[]);
const cm=(n:string,fallback:number)=>n!=="" && Number.isFinite(Number(n))?Math.round(Number(n)*254/1440)/100:fallback;
const para=():Node=>({type:"paragraph"});
const safeLink=/^(https?:\/\/|mailto:|tel:|#)/i;
const hex=/^[0-9a-f]{6}$/i;
function cellStyles(props?:Element) {
  const out:Record<string,string>={};
  const fill=attr(child(props,"shd"),"fill");
  if(hex.test(fill)) out.fill="#"+fill.toLowerCase();
  const align=val(props,"vAlign");
  if(["top","center","bottom"].includes(align)) out.vertical=align==="center"?"middle":align;
  const sides=["top","right","bottom","left"];
  const margins=child(props,"tcMar");
  const getSide=(parent:Element,side:string)=>child(parent,side)??child(parent,side==="left"?"start":side==="right"?"end":side);
  if(margins) out.padding=sides.map(side=>{
    const n=Number(attr(getSide(margins,side),"w"));
    return (Number.isFinite(n)&&n>0?Math.round(Math.min(n,31680)*2540/1440)/1000:0)+"cm";
  }).join(" ");
  const borders=child(props,"tcBorders");
  const kinds:Record<string,string>={single:"solid",dashed:"dashed",dotted:"dotted",double:"double",
    triple:"triple",dotDash:"dashdot",dotDotDash:"dashdotdot"};
  if(borders) for(const side of sides) {
    const edge=getSide(borders,side);
    const kind=attr(edge),ink=attr(edge,"color"),size=Number(attr(edge,"sz"));
    if(kind==="nil"||kind==="none") out["edge"+side]="none";
    else if(Object.hasOwn(kinds,kind)&&size>0&&size<=96&&hex.test(ink))
      out["edge"+side]=size/8+"pt "+kinds[kind]+" #"+ink.toLowerCase();
  }
  return out;
}
const limit=32*1024*1024;

export function importDocx(name:string,buffer:ArrayBuffer,bodySchema:Schema,bandSchema:Schema) {
  if(buffer.byteLength>limit) throw new Error("Word file too large");
  let total=0;
  const files=unzipSync(new Uint8Array(buffer),{filter:f=>{
    if(!/^(customXml\/item\d+\.xml|docProps\/core\.xml|word\/(document|numbering|styles|settings|footnotes|endnotes|header\d*|footer\d*)\.xml|word\/_rels\/[^/]+\.rels|word\/media\/[^/]+\.(png|jpe?g|gif|webp))$/i.test(f.name)) return false;
    total+=f.originalSize;
    if(total>64*1024*1024 || (f.name.endsWith(".xml") && !f.name.startsWith("customXml/") && f.originalSize>12*1024*1024)) throw new Error("Word content too large");
    return true;
  }});
  const warnings=new Set<string>();
  function xml(path:string) {
    if(!files[path]) return undefined;
    const text=strFromU8(files[path]);
    if(/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("Unsupported XML");
    const document=new DOMParser().parseFromString(text,"application/xml");
    if(!document.documentElement || document.getElementsByTagName("parsererror").length) throw new Error("Invalid XML");
    return document.documentElement;
  }
  const nativeMasks=new Set<string>();
  const masks=new Map<string,{brushSource:string;brushState:string}>();
  for(const path of Object.keys(files).filter(k=>k.startsWith("customXml/"))){
    try{
      if(!strFromU8(files[path].subarray(0,1024)).includes("urn:aksaradoc:brush:v1"))continue;
      const store=xml(path);
      if(store?.namespaceURI!=="urn:aksaradoc:brush:v1")continue;
      for(const mask of children(store,"mask")){
        const brushSource=child(mask,"source")?.textContent??"";
        const brushState=decodeURIComponent(child(mask,"state")?.textContent??"");
        const name=attr(mask,"name");
        if(attr(mask,"native")==="1")nativeMasks.add(name);
        if(/^AksaraDoc Brush \d+$/.test(name)&&brushSource.startsWith("data:")&&resource(brushSource,policy(bodySchema))&&readBrush(brushState))
          masks.set(name,{brushSource,brushState});
      }
    }catch{warnings.add("Some brush history could not be opened.");}
  }
  const root=xml("word/document.xml");
  const body=child(root,"body");
  if(root?.localName!=="document" || !body) throw new Error("Invalid DOCX");
  function relationships(path:string) {
    const map=new Map<string,string>();
    for(const rel of children(xml("word/_rels/"+path+".rels"),"Relationship")) {
      const target=attr(rel,"Target");
      if(attr(rel,"TargetMode")==="External") {
        if(attr(rel,"Type").endsWith("/hyperlink") && safeLink.test(target)) map.set(attr(rel,"Id"),target);
      } else map.set(attr(rel,"Id"),target.replace(/^\/word\//,"").replace(/^\.\//,""));
    }
    return map;
  }
  const mainRels=relationships("document.xml");
  const notes=new Map<string,string>();
  for(const kind of ["footnote","endnote"]) {
    for(const entry of children(xml("word/"+kind+"s.xml"),kind)) {
      if(attr(entry,"type") && attr(entry,"type")!=="normal") continue;
      const text=descendants(entry,"p").map(p=>descendants(p,"r").map(run=>
        children(run).map(item=>item.localName==="t"?item.textContent:item.localName==="tab"?"\t":
          item.localName==="br"?"\n":"").join("")).join("")).join("\n").trim();
      if(text) notes.set(kind+":"+attr(entry,"id"),text);
    }
  }
  const styles=new Map(children(xml("word/styles.xml"),"style").map(el=>[attr(el,"styleId"),el]));
  const numbering=xml("word/numbering.xml");
  const numbers=new Map(children(numbering,"num").map(n=>[attr(n,"numId"),val(n,"abstractNumId")]));
  const abstracts=new Map(children(numbering,"abstractNum").map(n=>[attr(n,"abstractNumId"),n]));
  const sections=descendants(body,"sectPr");
  const last=sections.at(-1);
  const size=child(last,"pgSz"),margin=child(last,"pgMar"),cols=child(last,"cols");
  const landscape=attr(size,"orient")==="landscape";
  const w=cm(attr(size,"w"),landscape?29.7:21),h=cm(attr(size,"h"),landscape?21:29.7);
  const width=landscape?h:w,height=landscape?w:h;
  const paper=Object.keys(papers).find(key=>Math.abs(papers[key][0]-width)<0.05 && Math.abs(papers[key][1]-height)<0.05)??"Custom";
  const widths=children(cols,"col");
  const columns=Number(attr(cols,"num"))||widths.length||1;
  const unequal=columns===2 && widths.length===2 && attr(widths[0],"w")!==attr(widths[1],"w");
  const columnStyle=unequal?(Number(attr(widths[0],"w"))<Number(attr(widths[1],"w"))?"Left":"Right"):
    ["","One","Two","Three"][columns]||"Custom";
  const margins={...defaults.margins};
  for(const side of Object.keys(margins) as (keyof typeof margins)[]) margins[side]=cm(attr(margin,side),margins[side]);
  let layout={...defaults,width,height,paper,landscape,margins,columns,columnStyle,
    columnGap:cm(attr(widths[0],"space")||attr(cols,"space"),1),gutter:cm(attr(margin,"gutter"),0),
    headerEdge:cm(attr(margin,"header"),1.25),footerEdge:cm(attr(margin,"footer"),1.25)};
  if(!validSize(layout)) {
    warnings.add("Unsupported paper dimensions or margins were reset to A4.");
    layout={...defaults};
  }
  const available=(layout.landscape?layout.height:layout.width)-layout.margins.left-layout.margins.right;
  const colWidth=(available-(layout.columns-1)*layout.columnGap)/layout.columns;
  let imageBytes=0;
  function image(el:Element,rels:Map<string,string>):Node|undefined {
    const target=rels.get(attr(descendants(el,"blip")[0],"embed"))??"";
    const bytes=files["word/"+target];
    const format=target.split(".").pop()?.toLowerCase().replace(/^jpg$/,"jpeg");
    if(!bytes || !target.startsWith("media/") || !format) {
      warnings.add("Unsupported or linked graphics were omitted.");
      return;
    }
    imageBytes+=bytes.length;
    if(imageBytes>limit) throw new Error("Too many images");
    let data="";
    for(let i=0;i<bytes.length;i+=8192) data+=String.fromCharCode(...bytes.subarray(i,i+8192));
    const extent=Number(attr(descendants(el,"extent")[0],"cx"));
    const src="data:image/"+format+";base64,"+btoa(data);
    const name=attr(descendants(el,"docPr")[0],"name");
    const effect=descendants(el,"backgroundRemoval")[0];
    let history=masks.get(name);
    if(history&&nativeMasks.has(name)){
      // Reset Picture in Word removes the effect, even if custom XML survives.
      history=effect?{...history,brushState:updatedBrush(history.brushState,effect)}:undefined;
    }
    if(history){
      imageBytes+=history.brushSource.length+history.brushState.length;
      if(imageBytes>limit)throw Error("Too many images");
    }
    const rect=child(descendants(el,"blipFill")[0],"srcRect");
    const offsets=["l","t","r","b"].map(k=>{
      const v=attr(rect,k);
      return v.endsWith("%")?Math.round(parseFloat(v)*1000):Number(v);
    }).join(",");
    const sideCrop=sides(offsets)?offsets:null;
    const props=descendants(el,"spPr")[0],cam=descendants(props,"camera")[0],rotation=child(cam,"rot");
    const projection=readView(attr(cam,"prst"),attr(rotation,"lat"),attr(rotation,"lon"),attr(child(props,"sp3d"),"extrusionH"));
    const shape=attr(child(props,"prstGeom"),"prst");
    const cropShape=Object.entries(geometry).find(([,v])=>v===shape)?.[0]??null;
    const change=descendants(el,"clrChange")[0];
    const key=attr(child(child(change,"clrFrom"),"srgbClr"));
    const transparentColor=validKey(key)&&attr(descendants(child(change,"clrTo"),"alpha")[0])==="0"?key:null;
    const angle=Number(attr(child(props,"xfrm"),"rot"))/60000||0;
    const line=child(props,"ln"),ink=attr(child(child(line,"solidFill"),"srgbClr"));
    const pixels=Number(attr(line,"w"))/9525;
    const kind=attr(line,"cmpd")==="dbl"?"double":attr(child(line,"prstDash"))==="dash"?"dashed":"solid";
    const extraStyle=validKey(ink)&&pixels>0&&pixels<=2112?"border: "+pixels+"px "+kind+" #"+ink+";":null;
    const blip=descendants(el,"blip")[0],lum=child(blip,"lum");
    const photoEffect=child(blip,"grayscl")?"Black and White":child(blip,"blur")?"Soft":
      child(child(props,"effectLst"),"outerShdw")?"Shadow":attr(lum,"bright")==="20000"?"Brighten":
      attr(lum,"bright")==="-20000"?"Darken":attr(lum,"contrast")==="40000"?"High Contrast":null;
    return {type:"picture",attrs:{src,...history,sideCrop,angle,extraStyle,photoEffect,cropShape,projection,transparentColor,
      pictureBase:sideCrop||cropShape||projection||transparentColor?src:null,
      width:Math.max(1,Math.min(100,Math.round(extent/36/colWidth)/100||55)),alt:attr(descendants(el,"docPr")[0],"descr")}};
  }

  function blocks(parent:Element,rels:Map<string,string>,band=false,insideTable=false):Node[] {
    const result:Node[]=[];
    const stack:{id:string;list:Node}[]=[];
    const elements=children(parent);
    let caption:string|undefined;
    for(const [index,el] of elements.entries()) {
      if(el.localName==="p" && elements[index+1]?.localName==="tbl" &&
        val(child(el,"pPr"),"pStyle")==="Caption" &&
        children(el).every(c=>c.localName==="pPr" || (c.localName==="r" &&
          children(c).every(r=>["rPr","t"].includes(r.localName))))) {
        caption=descendants(el,"t").map(t=>t.textContent).join("");
        continue;
      }
      if(el.localName==="tbl") {
        stack.length=0;
        const merged=new Map<number,Node>();
        const rows:Node[]=[];
        const properties=child(el,"tblPr"),kind=attr(child(properties,"tblW"),"type");
        const raw=children(child(el,"tblGrid"),"gridCol").map(c=>Number(attr(c,"w")));
        const grid=raw.map(w=>Math.round(w/15));
        const valid=grid.length>0 && grid.length<=256 && grid.every(w=>w>0&&Number.isFinite(w));
        const sized=kind==="dxa" && valid;
        const total=raw.reduce((a,b)=>a+b,0);
        const pct=kind==="pct" && valid && attr(child(properties,"tblLayout"),"type")==="fixed";
        const align=val(properties,"jc");
        for(const tr of children(el,"tr")) {
          const heading=on(child(child(tr,"trPr"),"tblHeader"));
          const cells:Node[]=[];
          let column=0;
          for(const tc of children(tr,"tc")) {
            const props=child(tc,"tcPr");
            const span=Number(val(props,"gridSpan"))||1;
            const vertical=child(props,"vMerge");
            const prev=merged.get(column);
            if(vertical && attr(vertical)!=="restart" && prev) prev.attrs!.rowspan++;
            else {
              const cell={type:heading?"tableHeader":"tableCell",attrs:{...cellStyles(props),colspan:span,rowspan:1,
                colwidth:sized && column+span<=grid.length?grid.slice(column,column+span):null},content:blocks(tc,rels,band,true)};
              cells.push(cell);
              if(vertical) merged.set(column,cell); else merged.delete(column);
            }
            column+=span;
          }
          const rowHeight=Math.round(Number(val(child(tr,"trPr"),"trHeight"))/15)||null;
          if(cells.length) rows.push({type:"tableRow",attrs:{rowHeight},content:cells});
          else for(const cell of merged.values()) cell.attrs!.rowspan=Math.max(1,cell.attrs!.rowspan-1);
        }
        if(rows.length) result.push({type:"table",content:rows,attrs:{
          ...(sized?{fit:"fixed",width:grid.reduce((n,w)=>n+w,0)*2.54/96/rows[0].content!.length}:{}),
          ...(pct?{columns:JSON.stringify(raw.map(w=>"width:"+Math.round(1000*w/total)/10+"%"))}:{}),
          caption:caption??(val(properties,"tblCaption")||null),
          tableAlign:["left","center","right"].includes(align)?align:null,
        }});
        else if(caption) result.push({type:"paragraph",content:[{type:"text",text:caption}]});
        caption=undefined;
        continue;
      }
      if(el.localName==="sdt") {
        const content=child(el,"sdtContent");
        const field=descendants(content,"instrText").map(n=>n.textContent).join("");
        if(!band && !insideTable && /^\s*TOC\b/i.test(field)) {
          const depth=Number(/\\o\s+"?1-([1-6])/.exec(field)?.[1]??3);
          result.push({type:"tableOfContents",attrs:{depth}});
          stack.length=0;
          continue;
        }
        if(content) result.push(...blocks(content,rels,band,insideTable));
        continue;
      }
      if(el.localName!=="p") continue;
      const pp=child(el,"pPr");
      const styleId=val(pp,"pStyle"),style=styles.get(styleId);
      const sp=child(style,"pPr");
      const heading=(styleId+" "+val(style,"name")).match(/heading\s*([1-6])/i);
      const level=heading?Number(heading[1]):0;
      const attrs:Record<string,unknown>=level?{level}:styleId==="Title"?{titleStyle:true}:{};
      const align=val(pp,"jc")||val(sp,"jc");
      if(align) attrs["text-align"]=align==="both"?"justify":align;
      const spacing=child(pp,"spacing"),indent=child(pp,"ind");
      const first=Number(attr(indent,"firstLine"))-Number(attr(indent,"hanging"));
      if(first) attrs["text-indent"]=first/20+"pt";
      const tabs=children(child(pp,"tabs"),"tab").filter(t=>["left","center","right"].includes(attr(t)))
        .map(t=>({at:cm(attr(t,"pos"),0),kind:attr(t)[0].toUpperCase()+attr(t).slice(1)}));
      if(tabs.length) attrs.tabStops=JSON.stringify(tabs);
      for(const [element,key,property] of [[spacing,"before","margin-top"],[spacing,"after","margin-bottom"],
        [indent,"left","margin-left"],[indent,"right","margin-right"]] as const) {
        if(attr(element,key)) attrs[property]=Number(attr(element,key))/20+"pt";
      }
      if(attr(spacing,"line") && (!attr(spacing,"lineRule")||attr(spacing,"lineRule")==="auto"))
        attrs["line-height"]=String(Number(attr(spacing,"line"))/240);
      else if(attr(spacing,"line")&&["atLeast","exact"].includes(attr(spacing,"lineRule"))){
        attrs["line-height"]=Number(attr(spacing,"line"))/20+"pt";
        if(attr(spacing,"lineRule")==="atLeast")attrs.lineRule="atLeast";
      }
      const outline=val(pp,"outlineLvl");
      if(outline&&Number(outline)<9)attrs.outline=String(Number(outline)+1);
      for(const [tag,key] of Object.entries({contextualSpacing:"contextual",keepNext:"keepNext",keepLines:"keepLines",pageBreakBefore:"pageBefore",widowControl:"widows"})){
        if(child(pp,tag))attrs[key]=["0","false","off"].includes(val(pp,tag))?"0":"1";
      }
      const parts:Node[]=[];
      let inline:Node[]=[];
      function flush() {
        if(inline.length) parts.push({type:level?"heading":"paragraph",attrs,content:inline});
        inline=[];
      }
      function split(kind:string) {
        if(band || insideTable) {inline.push({type:"hardBreak"});return;}
        flush();
        parts.push({type:"pageBreak",attrs:{kind}});
      }

      let inField=false;
      function field(instruction:string) {
        const code=instruction.trim().split(/\s/)[0].toUpperCase();
        if(band && (code==="PAGE"||code==="NUMPAGES")) {
          inline.push({type:"pageField",attrs:{field:code==="PAGE"?"page":"pages"}});
          return true;
        }
        return false;
      }
      function runs(container:Element,href?:string) {
        for(const run of children(container)) {
          if(run.localName==="hyperlink") {runs(run,rels.get(attr(run,"id")));continue;}
          if(run.localName==="fldSimple" && !field(attr(run,"instr"))) {runs(run,href);continue;}
          if(["ins","sdt","sdtContent","smartTag"].includes(run.localName)) {runs(run,href);continue;}
          if(run.localName!=="r") continue;
          const props=child(run,"rPr"),base=child(styles.get(val(props,"rStyle")),"rPr");
          const prop=(key:string)=>child(props,key)??child(base,key);
          const marks:NonNullable<Node["marks"]>=[];
          for(const [key,type] of [["b","bold"],["i","italic"],["u","underline"],["strike","strike"]]) {
            if(on(prop(key)) && attr(prop(key))!=="none") marks.push({type});
          }
          const script=attr(prop("vertAlign"));
          if(script==="superscript"||script==="subscript") marks.push({type:script.slice(0,3)});
          const font:Record<string,string>={};
          const family=attr(prop("rFonts"),"ascii"),size=Number(attr(prop("sz")));
          if(family && !/[;{}\\]/.test(family)) font["font-family"]=family;
          if(size>0 && size<=1000) font["font-size"]=size/2+"pt";
          if(hex.test(attr(prop("color")))) font.color="#"+attr(prop("color"));
          if(hex.test(attr(prop("shd"),"fill"))) font["background-color"]="#"+attr(prop("shd"),"fill");
          if(Object.keys(font).length) marks.push({type:"fontStyle",attrs:font});
          if(href && safeLink.test(href)) marks.push({type:"link",attrs:{href}});
          for(const item of children(run)) {
            const tag=item.localName;
            if(tag==="fldChar" && attr(item,"fldCharType")==="end") inField=false;
            if(tag==="instrText") inField=field(item.textContent??"");
            if(inField) continue;
            if(!band && (tag==="footnoteReference" || tag==="endnoteReference")) {
              const kind=tag==="footnoteReference"?"footnote":"endnote";
              const text=notes.get(kind+":"+attr(item,"id"));
              if(text) inline.push({type:"noteReference",attrs:{kind,text}});
              else warnings.add("A note with missing or empty text was omitted.");
            }
            if(tag==="t" && item.textContent) inline.push({type:"text",text:item.textContent,marks});
            if(tag==="tab") inline.push(tabs.length && !band?{type:"tabSpace"}:{type:"text",text:"\t"});
            if(tag==="br" || tag==="cr") {
              const kind=attr(item,"type");
              if(kind==="page"||kind==="column") split(kind==="page"?"Page":"Column");
              else inline.push({type:"hardBreak"});
            }
            if(tag==="drawing"||tag==="pict") {
              const picture=image(item,rels);
              if(picture){
                if(align && ["left","center","right"].includes(align))picture.attrs!.align=align;
                flush();parts.push(picture);
              }
            }
          }
        }
      }
      runs(el);
      flush();
      if(!parts.length && !child(pp,"sectPr")) parts.push({type:level?"heading":"paragraph",attrs});
      const num=child(pp,"numPr")??child(sp,"numPr");
      const id=val(num,"numId");
      const depth=Math.min(8,Math.max(0,Number(val(num,"ilvl"))||0));
      if(id && id!=="0" && parts.length===1 && parts[0].type==="paragraph") {
        const def=abstracts.get(numbers.get(id)??"");
        const lvl=children(def,"lvl").find(l=>Number(attr(l,"ilvl"))===depth);
        const type=val(lvl,"numFmt")==="bullet"?"bulletList":"orderedList";
        const at=Math.min(depth,stack.length);
        stack.length=Math.min(stack.length,at+1);
        if(stack[at]?.id!==id || stack[at].list.type!==type) {
          const list:Node={type,content:[],attrs:type==="orderedList"?{start:Number(val(lvl,"start"))||1}:undefined};
          const fmt=val(lvl,"numFmt"),marker=val(lvl,"lvlText");
          const style:Record<string,string>={upperLetter:"upper-alpha",lowerLetter:"lower-alpha",upperRoman:"upper-roman",lowerRoman:"lower-roman"};
          const symbols:Record<string,string>={"❖":"diamond","✓":"check","➢":"arrow"};
          if(type==="bulletList"){
            if(symbols[marker])list.attrs={listPattern:symbols[marker]};
            if(marker==="○"||marker==="■")list.attrs={"list-style-type":marker==="○"?"circle":"square"};
          }else if(marker.endsWith(")")&&["decimal","lowerLetter"].includes(fmt)){
            list.attrs!.listPattern=fmt==="decimal"?"paren":"alpha-paren";
          }else if(style[fmt])list.attrs!["list-style-type"]=style[fmt];
          else if(at===0&&children(def,"lvl").some(l=>val(l,"lvlText").startsWith("%1.%2")))list.attrs!.listPattern="outline";
          if(at) stack[at-1].list.content!.at(-1)!.content!.push(list); else result.push(list);
          stack[at]={id,list};
        }
        stack[at].list.content!.push({type:"listItem",content:parts});
      } else {stack.length=0;result.push(...parts);}
      const section=child(pp,"sectPr");
      if(section && !band && !insideTable) {
        const next=sections[sections.indexOf(section)+1];
        const kind=({evenPage:"Even Page",oddPage:"Odd Page",continuous:"Continuous",nextColumn:"New column"} as Record<string,string>)[val(next,"type")]??"Next Page";
        result.push({type:"pageBreak",attrs:{kind}});
      }
    }
    return result.length?result:[para()];
  }
  function readBand(which:"header"|"footer") {
    const part:SavedPart={documents:{},independent:[]};
    let section=0;
    sections.forEach((sect,i)=>{
      if(i && !["continuous","nextColumn"].includes(val(sect,"type"))) section++;
      for(const ref of children(sect,which+"Reference")) {
        const target=mainRels.get(attr(ref,"id"));
        if(!target || !/^(header|footer)\d*\.xml$/.test(target)) continue;
        const doc=xml("word/"+target);
        if(!doc) continue;
        const key=section+"/"+(attr(ref,"type")||"default");
        if(section) part.independent.push(key);
        part.documents[key]={type:"doc",content:blocks(doc,relationships(target),true)};
      }
    });
    return part;
  }
  if(sections.length>1) warnings.add("The last section’s paper settings apply to the whole document.");
  if(descendants(body,"commentRangeStart").length) warnings.add("Comments were omitted.");
  const json={type:"doc",title:descendants(xml("docProps/core.xml"),"title")[0]?.textContent||name.replace(/\.docx$/i,""),
    content:blocks(body,mainRels),layout,runningParts:{header:readBand("header"),footer:readBand("footer"),
      headerEdge:layout.headerEdge,footerEdge:layout.footerEdge,differentFirst:sections.some(s=>on(child(s,"titlePg"))),
      differentEven:on(child(xml("word/settings.xml"),"evenAndOddHeaders"))}};
  const file=readDocument("document.json",JSON.stringify(json),bodySchema,bandSchema);
  return {file,warnings:[...warnings]};
}

// Keep parsing synchronous for non-browser consumers. Decode only validated
// embedded pictures, one at a time, before replacing the visible document.
export async function openWord(...args:Parameters<typeof importDocx>){
  const result=importDocx(...args);
  const {file,warnings}=result;
  let remaining=32*1024*1024;
  async function preview(node:Node){
    const a=node.attrs;
    if(node.type==="picture"&&a?.pictureBase){
      try{
        const input=await decodePicture(a.pictureBase);
        const png=renderPicture(input,a.cropShape,a.projection,a.transparentColor,a.sideCrop).toDataURL();
        if(png.length>remaining||!resource(png,policy(args[2])))throw Error();
        remaining-=png.length;
        a.src=png;
      }catch{
        if(!warnings.includes("Some image previews show the original picture."))warnings.push("Some image previews show the original picture.");
      }
    }
    for(const child of node.content??[])await preview(child);
  }
  for(const doc of [file.body,...Object.values(file.header?.documents??{}),...Object.values(file.footer?.documents??{})])await preview(doc);
  return result;
}
