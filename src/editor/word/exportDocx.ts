import type { JSONContent as Node } from "@tiptap/react";
import { stops } from "../tabStops";
import { normalize, shapeSVG } from "../shapes";
import { DOMSerializer } from "@tiptap/pm/model";
import {
  AlignmentType, Column, ColumnBreak, Document, ExternalHyperlink, Footer, Header, FootnoteReferenceRun, EndnoteReferenceRun,
  HeadingLevel, ImageRun, LevelFormat, Packer, PageBreak, PageNumber, PageOrientation, TableOfContents,
  Paragraph, SectionType, Table, TableCell, TableRow, TextRun, WidthType, Tab, TabStopType, HeightRule,
  type ISectionOptions, type ParagraphChild, type INumberingOptions,
} from "docx";
import type { SavedPart } from "../documentFile";
import { dimensions, type Settings } from "../workspace";

const twips=(cm:number)=>Math.round(cm*1440/2.54);
const headings=[HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,HeadingLevel.HEADING_5,HeadingLevel.HEADING_6];
const alignment={left:AlignmentType.LEFT,right:AlignmentType.RIGHT,center:AlignmentType.CENTER,justify:AlignmentType.JUSTIFIED};
const sectionTypes={"Next Page":SectionType.NEXT_PAGE,"Even Page":SectionType.EVEN_PAGE,
  "Odd Page":SectionType.ODD_PAGE,Continuous:SectionType.CONTINUOUS};
function color(value?:string) {
  const hex=value?.match(/^#([0-9a-f]{6})$/i);
  if(hex) return hex[1];
  const rgb=value?.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  return rgb?.slice(1).map(n=>Number(n).toString(16).padStart(2,"0")).join("");
}
function length(value?:string) {
  if(!value) return undefined;
  const n=parseFloat(value);
  return Number.isFinite(n)?Math.round(value.endsWith("cm")?twips(n):n*(value.endsWith("pt")?20:15)):undefined;
}

export async function exportDocx(body:Node,s:Settings,header:SavedPart,footer:SavedPart) {
  const warnings=new Set<string>();
  if(body.attrs?.reviewBase) warnings.add("Only the latest content was exported. Save JSON to keep revisions.");
  const {width,margins}=dimensions(s);
  const usable=width-margins.left-margins.right-(s.columns-1)*s.columnGap;
  const lists:INumberingOptions["config"][number][]=[];
  const images=new Map<Node,ImageRun>();
  async function prepareShape(node:Node){
    const a=normalize(node.attrs??{});
    const alt=a.text||a.kind;
    try {
      const svg=DOMSerializer.renderSpec(document,shapeSVG(a)).dom;
      const xml=svg.outerHTML;
      const image=new Image();
      image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(xml);
      await image.decode();
      const canvas=document.createElement("canvas");
      const scale=Math.min(2,2048/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
      const width=Math.round(Math.min(usable/s.columns,a.w)*96/2.54);
      images.set(node,new ImageRun({type:"svg",data:new TextEncoder().encode(xml),
        fallback:{type:"png",data:canvas.toDataURL("image/png")},
        transformation:{width,height:Math.round(width*a.h/a.w),rotation:a.angle},
        altText:{name:a.kind,title:alt,description:alt}}));
      warnings.add("Shapes exported as inline SVG pictures. Save JSON for editable shapes.");
    }catch{
      warnings.add("Some shapes could not be rendered and were replaced by labels.");
    }
  }
  async function prepareImage(node:Node) {
    const src=String(node.attrs?.src);
    try {
      if(!/^data:image\/(png|jpeg|gif|webp);base64,/i.test(src)) throw new Error();
      let data=src;
      let ratio:number;
      if(src.startsWith("data:image/png;base64,")) {
        // Read the PNG dimensions without allocating a full canvas.
        const bytes=Uint8Array.from(atob(src.slice(22,54)),c=>c.charCodeAt(0));
        const view=new DataView(bytes.buffer);
        if(view.getUint32(0)!==0x89504e47 || view.getUint32(12)!==0x49484452) throw new Error();
        ratio=view.getUint32(20)/view.getUint32(16);
      } else {
        const img=new Image();
        img.src=src;
        await img.decode();
        ratio=img.naturalHeight/img.naturalWidth;
        if(src.startsWith("data:image/webp")) {
          const canvas=document.createElement("canvas");
          canvas.width=img.naturalWidth;
          canvas.height=img.naturalHeight;
          canvas.getContext("2d")!.drawImage(img,0,0);
          data=canvas.toDataURL("image/png");
        }
      }
      if(!Number.isFinite(ratio) || ratio<=0) throw new Error();
      const w=Math.max(1,Math.round(usable/s.columns*96/2.54*(Number(node.attrs?.width)||55)/100));
      const alt=String(node.attrs?.alt||"Picture");
      images.set(node,new ImageRun({data,type:data.startsWith("data:image/jpeg")?"jpg":data.startsWith("data:image/gif")?"gif":"png",
        transformation:{width:w,height:Math.max(1,Math.round(w*ratio)),rotation:Number(node.attrs?.angle)||0},
        altText:{name:alt,title:alt,description:alt}}));
    } catch {warnings.add("Some pictures could not be converted.");}
  }
  async function prepare(node:Node) {
    if(node.type==="shape") await prepareShape(node);
    if(node.type==="picture") await prepareImage(node);
    for(const child of node.content??[]) await prepare(child);
  }
  for(const doc of [body,...Object.values(header.documents),...Object.values(footer.documents)]) await prepare(doc);

  function inline(n:Node):ParagraphChild {
    if(n.type==="noteReference") {
      const content={children:String(n.attrs?.text??"").split(/\r?\n/).map(line=>new Paragraph(line))};
      return n.attrs?.kind==="endnote" ? new EndnoteReferenceRun(content) : new FootnoteReferenceRun(content);
    }
    if(n.type==="hardBreak") return new TextRun({break:1});
    if(n.type==="pageField") return new TextRun({children:[n.attrs?.field==="pages"?PageNumber.TOTAL_PAGES:PageNumber.CURRENT]});
    if(n.type==="alignmentTab") return new TextRun("\t");
    if(n.type==="tabSpace") return new TextRun({children:[new Tab()]});
    const mark=(type:string)=>n.marks?.find(m=>m.type===type);
    const style=mark("fontStyle")?.attrs??{};
    const size=length(style["font-size"]);
    const fill=color(style["background-color"]);
    const href=mark("link")?.attrs?.href;
    if(mark("comment") || n.type==="bookmark") warnings.add("Comments and bookmarks were omitted.");
    const run=new TextRun({text:n.text??"",bold:mark("bold")?true:undefined,italics:mark("italic")?true:undefined,
      strike:mark("strike")?true:undefined,underline:mark("underline")||href?{}:undefined,
      superScript:mark("sup")?true:undefined,subScript:mark("sub")?true:undefined,color:color(style.color)??(href?"185ABD":undefined),
      font:mark("code")?"Consolas":style["font-family"]?.split(",")[0].replace(/['"]/g,""),
      size:size?Math.round(size/10):undefined,shading:fill?{fill}:undefined});
    return href && /^(https?:\/\/|mailto:|tel:)/i.test(href)?new ExternalHyperlink({link:href,children:[run]}):run;
  }
  type Block=Paragraph|Table;
  function blocks(nodes:Node[]=[],depth=0,reference?:string):Block[] {
    return nodes.flatMap((n,index):Block[]=>{
      const a=n.attrs??{},children=n.content??[];
      switch(n.type) {
        case "paragraph":case "heading":case "codeBlock": {
          const line=parseFloat(a["line-height"]);
          const first=length(a["text-indent"])??0;
          const tabs=stops(a.tabStops);
          return [new Paragraph({
            heading:a.titleStyle?HeadingLevel.TITLE:n.type==="heading"?headings[a.level-1]:undefined,
            alignment:alignment[a["text-align"] as keyof typeof alignment],
            spacing:{before:length(a["margin-top"]),after:length(a["margin-bottom"]),line:line>0&&line<10?Math.round(line*240):undefined},
            indent:{left:length(a["margin-left"]),right:length(a["margin-right"]),
              firstLine:first>0?first:undefined,hanging:first<0?-first:undefined},
            tabStops:tabs.length?tabs.map(t=>({position:twips(t.at),type:t.kind==="Right"?TabStopType.RIGHT:
              t.kind==="Center"?TabStopType.CENTER:TabStopType.LEFT})):undefined,
            numbering:reference && !index?{reference,level:Math.min(8,depth-1)}:undefined,
            children:children.map(inline),
          })];
        }
        case "bulletList":case "orderedList": {
          const ref="list"+lists.length;
          const bullet=n.type==="bulletList";
          lists.push({reference:ref,levels:Array.from({length:9},(_,level)=>({
            level,format:bullet?LevelFormat.BULLET:LevelFormat.DECIMAL,text:bullet?"•":"%"+(level+1)+".",
            start:a.start||1,alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:720*(level+1),hanging:360}}},
          }))});
          return children.flatMap(item=>blocks(item.content,depth+1,ref));
        }
        case "table":{
          const widths=children[0]?.content?.flatMap(c=>c.attrs?.colwidth??[]);
          const sized=widths?.length && children[0]?.content?.every(c=>c.attrs?.colwidth);
          return [new Table({width:sized?{size:widths.reduce((n,w)=>n+w*15,0),type:WidthType.DXA}:{size:100,type:WidthType.PERCENTAGE},
          columnWidths:sized?widths.map(w=>Math.round(w*15)):undefined,
          rows:children.map(row=>new TableRow({tableHeader:row.content?.every(cell=>cell.type==="tableHeader"),cantSplit:true,
            height:row.attrs?.rowHeight?{value:row.attrs.rowHeight*15,rule:HeightRule.ATLEAST}:undefined,
            children:(row.content??[]).map(cell=>new TableCell({
              columnSpan:cell.attrs?.colspan,rowSpan:cell.attrs?.rowspan,
              shading:cell.type==="tableHeader"?{fill:"E1ECFA"}:undefined,children:blocks(cell.content),
            }))}))})];
        }
        case "pageBreak":return [new Paragraph({children:[["Column","New column"].includes(a.kind)?new ColumnBreak():new PageBreak()]})];
        case "shape":return [new Paragraph({alignment:alignment[String(a.position).toLowerCase() as keyof typeof alignment],
          children:[images.get(n)??new TextRun(String(a.text||a.kind||"[Shape]"))]})];
        case "picture":return [new Paragraph({alignment:alignment[a.align as keyof typeof alignment],
          children:[images.get(n)??new TextRun(String(a.alt||"[Picture]"))]})];
        case "horizontalRule":return [new Paragraph({thematicBreak:true})];
        case "video":case "attachment":
          warnings.add("Videos and attachments were replaced by labels.");
          return [new Paragraph(String(a.filename||a.src||n.type))];
        default:
          warnings.add("Some block styles were simplified.");
          return blocks(children);
      }
    });
  }
  const sections:ISectionOptions[]=[];
  function sectionBlocks(nodes:Node[]) {
    const result:(Block|TableOfContents)[]=[];
    for(const node of nodes) {
      if(node.type!=="tableOfContents") {
        result.push(...blocks([node]));
        continue;
      }
      const depth=node.attrs?.depth??3;
      const cachedEntries:{title:string;level:number}[]=[];
      function collect(item:Node) {
        if(item.type==="heading" && item.attrs && item.attrs.level<=depth) {
          const title=item.content?.map(n=>n.text??"").join("").trim();
          if(title) cachedEntries.push({title,level:item.attrs.level});
        } else item.content?.forEach(collect);
      }
      collect(body);
      result.push(new TableOfContents("Daftar Isi",{
        headingStyleRange:"1-"+depth,hyperlink:true,beginDirty:true,cachedEntries,
      }));
    }
    return result;
  }
  let group:Node[]=[];
  let section=0;
  let type:NonNullable<ISectionOptions["properties"]>["type"];
  function finish() {
    function band(part:SavedPart,variant:string,number:boolean) {
      let i=section;
      while(i && !part.independent.includes(i+"/"+variant)) i--;
      const doc=part.documents[i+"/"+variant];
      const items=blocks(doc?.content);
      if(number && variant!=="first") {
        if(!doc?.content?.[0]?.content?.length && items.length===1) items.pop();
        items.push(new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({children:[PageNumber.CURRENT]})]}));
      }
      return items.length?items:[new Paragraph("")];
    }
    const head=(v:string)=>new Header({children:band(header,v,s.number==="Top")});
    const foot=(v:string)=>new Footer({children:band(footer,v,s.number==="Bottom")});
    const ratio=s.columnStyle==="Left"?1/3:s.columnStyle==="Right"?2/3:0;
    const m=s.margins;
    sections.push({
      headers:{default:head("default"),first:s.differentFirst?head("first"):undefined,even:s.differentEven?head("even"):undefined},
      footers:{default:foot("default"),first:s.differentFirst?foot("first"):undefined,even:s.differentEven?foot("even"):undefined},
      properties:{type,titlePage:s.differentFirst,page:{
        size:{width:twips(s.width),height:twips(s.height),orientation:s.landscape?PageOrientation.LANDSCAPE:PageOrientation.PORTRAIT},
        margin:{top:twips(m.top),bottom:twips(m.bottom),left:twips(m.left),right:twips(m.right),
          header:twips(s.headerEdge),footer:twips(s.footerEdge),gutter:twips(s.gutter)}},
        column:{count:s.columns,space:twips(s.columnGap),equalWidth:!ratio,
          children:ratio?[new Column({width:twips(usable*ratio),space:twips(s.columnGap)}),new Column({width:twips(usable*(1-ratio))})]:undefined}},
      children:group.length?sectionBlocks(group):[new Paragraph("")],
    });
    group=[];
  }
  for(const n of body.content??[]) {
    const kind=n.attrs?.kind as keyof typeof sectionTypes;
    if(n.type==="pageBreak" && Object.hasOwn(sectionTypes,kind)) {
      finish();
      type=sectionTypes[kind];
      if(kind!=="Continuous") section++;
    } else group.push(n);
  }
  finish();
  const doc=new Document({title:s.title.trim()||"Document1",creator:"AksaraDoc",sections,
    numbering:{config:lists},evenAndOddHeaderAndFooters:s.differentEven,features:{updateFields:true}});
  return {data:await Packer.toArrayBuffer(doc),warnings:[...warnings]};
}
