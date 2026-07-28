import type { JSONContent } from "@tiptap/react";
import {readBrush,sides} from "./pictureEditsData";
import {policy,parseHTML,resource,safeCSS,allowed,styleKey} from "./fidelity";
import { type Node, type Schema } from "@tiptap/pm/model";
import { defaults, papers, validSize, type Settings } from "./workspace";
import type { useRunningParts } from "./runningParts";

export type SavedPart={independent:string[];documents:Record<string,JSONContent>};
export type OpenDocument={
  title:string;
  body:JSONContent;
  settings?:Partial<Settings>;
  header?:SavedPart;
  footer?:SavedPart;
};

export function blankDocument():OpenDocument {
  return {title:defaults.title,body:{type:"doc",content:[{type:"paragraph"}]}};
}

const layoutKeys=["paper","width","height","landscape","margins","columns","columnGap","columnStyle",
  "gutter","gutterSide","mirrored","vertical","hyphen","lines","section","source"] as const;
const bandKeys=["number","headerEdge","footerEdge","differentFirst","differentEven"] as const;
export function documentOptions(s:Settings) {
  const pick=<K extends keyof Settings>(keys:readonly K[])=>Object.fromEntries(keys.map(key=>[key,s[key]])) as Pick<Settings,K>;
  return {title:s.title.trim()||defaults.title,layout:pick(layoutKeys),runningParts:pick(bandKeys)};
}

export function snapshot(s:Settings,parts:ReturnType<typeof useRunningParts>) {
  const options=documentOptions(s);
  return {...parts.body!.getJSON(),...options,runningParts:{...options.runningParts,
    header:parts.header.exportPart(),footer:parts.footer.exportPart()}};
}

function check(value:unknown):asserts value {
  if(!value) throw new Error("Invalid document");
}
function record(value:unknown):Record<string,unknown> {
  check(value && typeof value==="object" && !Array.isArray(value));
  return value as Record<string,unknown>;
}

export function settings(layout:Record<string,unknown>,parts:Record<string,unknown>) {
  const s={...defaults,margins:{...defaults.margins}};
  for(const [source,keys] of [[layout,layoutKeys],[parts,bandKeys]] as const) {
    for(const key of keys) {
      const value=source[key];
      if(value===undefined || key==="margins") continue;
      check(typeof value===typeof defaults[key] && (typeof value!=="number" || Number.isFinite(value)));
      Object.assign(s,{[key]:value});
    }
  }
  if(layout.margins!==undefined) {
    const margins=record(layout.margins);
    for(const side of Object.keys(s.margins) as (keyof Settings["margins"])[]) {
      const value=margins[side];
      check(typeof value==="number" && Number.isFinite(value));
      s.margins[side]=value;
    }
  }
  check(validSize(s) && [...Object.keys(papers),"Custom"].includes(s.paper)
    && ["Top","Bottom","None"].includes(s.number) && ["Left","Top"].includes(s.gutterSide)
    && ["Top","Center","Justified","Bottom"].includes(s.vertical)
    && ["One","Two","Three","Left","Right","Custom"].includes(s.columnStyle));
  return s;
}

const link=/^(https?:\/\/|mailto:|tel:|#)/i;
export function checked(doc:Node,allowReview=true):JSONContent {
  check(doc.type===doc.type.schema.topNodeType);
  doc.check();
  const p=policy(doc.type.schema);
  const limits=p.resources;
  const result=doc.toJSON();
  if(doc.attrs.reviewBase!=null) {
    check(allowReview);
    const raw=record(doc.attrs.reviewBase);
    check(raw.type==="doc" && !raw.attrs && Array.isArray(raw.content));
    const base=checked(doc.type.schema.nodeFromJSON(raw),false);
    result.attrs={...result.attrs,reviewBase:{type:"doc",content:base.content}};
  }
  doc.descendants((node,_,parent)=>{
    const attrs=node.attrs;
    if(["placeholder","placeholderBlock"].includes(node.type.name))check(typeof attrs.token==="string"&&attrs.token.length>0&&attrs.token.length<4096);
    if(node.type.name==="table") check(node.childCount<=(limits?.maxRows??10000));
    if(node.type.name==="tableRow")check(node.content.content.reduce((n,c)=>n+c.attrs.colspan,0)<=(limits?.maxColumns??256));
    if(node.type.name==="table"&&attrs.columns!=null){
      const cols=JSON.parse(attrs.columns);
      check(Array.isArray(cols)&&cols.length<=(limits?.maxColumns??256)&&cols.every(c=>typeof c==="string"&&safeCSS(c)));
    }
    for(const item of [node,...node.marks]) {
      for(const [name,value] of Object.entries(item.attrs)) {
        if(name==="colwidth" && value!=null && ["tableCell","tableHeader"].includes(item.type.name)) {
          check(Array.isArray(value) && value.length===attrs.colspan && value.every(w=>Number.isFinite(w) && w>=0));
          continue;
        }
        check(value==null || typeof value==="string" || typeof value==="boolean" || Number.isFinite(value));
        if(name==="extraStyle"&&value)check(typeof value==="string"&&safeCSS(value));
        if(name==="extraAttrs"&&value) {
          const pairs=JSON.parse(String(value));
          check(Array.isArray(pairs)&&pairs.every(pair=>Array.isArray(pair)&&typeof pair[0]==="string"&&allowed(pair[2],pair[0],pair[1],p)));
        }
        if(/^on/i.test(name)&&value)check(false);
        if((styleKey(name)&&!["width","height","direction","padding"].includes(name))||["background-image","-webkit-box-reflect"].includes(name)) {
          check(value==null || (typeof value==="string" && !value.includes(";") && safeCSS(value)));
        }
      }
      if(item.type.name==="link") check(link.test(item.attrs.href));
    }
    if(node.type.name==="picture") check((attrs.sideCrop==null||sides(attrs.sideCrop)) &&
      ((attrs.brushState==null&&attrs.brushSource==null)||(readBrush(attrs.brushState)&&
        typeof attrs.brushSource==="string"&&attrs.brushSource.startsWith("data:")&&resource(attrs.brushSource,p))) &&
      resource(attrs.src,p) && (attrs.pictureBase==null ||
      (typeof attrs.pictureBase==="string" && attrs.pictureBase.startsWith("data:") && resource(attrs.pictureBase,p))));
    if(node.type.name==="attachment") check(resource(attrs.data,p,"attachment")&&typeof attrs.filename==="string"&&!/[\\/\x00-\x1f]/.test(attrs.filename));
    if(node.type.name==="video") check(resource(attrs.src,p,"video"));
    if(node.type.name==="heading") check(Number.isInteger(attrs.level) && attrs.level>=1 && attrs.level<=6);
    if(node.type.name==="noteReference") check(["footnote","endnote"].includes(attrs.kind) &&
      typeof attrs.text==="string" && !!attrs.text.trim());
    if(node.type.name==="tableOfContents") check(parent===doc && Number.isInteger(attrs.depth) && attrs.depth>=1 && attrs.depth<=6);
    if(node.type.name==="tableCell" || node.type.name==="tableHeader") {
      for(const span of [attrs.colspan,attrs.rowspan]) check(Number.isInteger(span) && span>=1 && span<=1000);
    }
  });
  return result;
}

export function fromJSON(json:unknown,schema:Schema){
 const limits=policy(schema).resources;
 const visit=(obj:unknown,depth:number)=>{
   check(depth<=(limits?.maxDepth??96));
   if(obj&&typeof obj==="object")for(const [key,value] of Object.entries(obj)){
     check(!["__proto__","prototype","constructor"].includes(key));
     if(typeof value==="object"&&value)visit(value,depth+1);
   }
 };
 visit(json,0);
 check(JSON.stringify(json).length<=(limits?.maxDocumentSize??32*1024*1024));
 return checked(schema.nodeFromJSON(json));
}
function part(value:unknown,schema:Schema):SavedPart|undefined {
  if(value===undefined) return;
  const {independent,documents}=record(value);
  const validKey=(key:unknown)=>typeof key==="string" && /^\d+\/(first|even|default)$/.test(key);
  check(Array.isArray(independent) && independent.every(validKey));
  const result:SavedPart={independent,documents:{}};
  for(const [key,json] of Object.entries(record(documents))) {
    check(validKey(key));
    result.documents[key]=fromJSON(json,schema);
  }
  return result;
}

export function readDocument(name:string,text:string,body:Schema,band:Schema):OpenDocument {
  check(text.length<=(policy(body).resources?.maxDocumentSize??32*1024*1024));
  const title=name.replace(/\.[^.]+$/,"").trim().slice(0,120)||defaults.title;
  if(/\.html?$/i.test(name)) {
    const parsed=parseHTML(text,body);
    return {title:parsed.title||title,body:checked(parsed.doc)};
  }
  check(/\.json$/i.test(name));
  const json=record(JSON.parse(text.replace(/^\uFEFF/,"")));
  const parts=json.runningParts===undefined?{}:record(json.runningParts);
  return {
    title:typeof json.title==="string" && json.title.trim()?json.title.trim().slice(0,120):title,
    body:fromJSON(json,body),
    settings:settings(json.layout===undefined?{}:record(json.layout),parts),
    header:part(parts.header,band),footer:part(parts.footer,band),
  };
}
