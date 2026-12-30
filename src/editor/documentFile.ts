import type { JSONContent } from "@tiptap/react";
import { DOMParser, type Node, type Schema } from "@tiptap/pm/model";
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
  const pick=(keys:readonly (keyof Settings)[])=>Object.fromEntries(keys.map(key=>[key,s[key]]));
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

function settings(layout:Record<string,unknown>,parts:Record<string,unknown>) {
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
function checked(doc:Node,allowReview=true):JSONContent {
  check(doc.type===doc.type.schema.topNodeType);
  doc.check();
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
    for(const item of [node,...node.marks]) {
      for(const [name,value] of Object.entries(item.attrs)) {
        if(name==="colwidth" && value!=null && ["tableCell","tableHeader"].includes(item.type.name)) {
          check(Array.isArray(value) && value.length===attrs.colspan && value.every(w=>Number.isFinite(w) && w>=0));
          continue;
        }
        check(value==null || typeof value==="string" || typeof value==="boolean" || Number.isFinite(value));
        if(name.includes("-") || name==="color" || name==="border") {
          check(value==null || (typeof value==="string" && !/[;{}\\]|url\s*\(|image-set\s*\(/i.test(value)));
        }
      }
      if(item.type.name==="link") check(link.test(item.attrs.href));
    }
    if(node.type.name==="picture") check(/^data:image\/(png|jpeg|webp|gif);base64,/i.test(attrs.src));
    if(node.type.name==="attachment") check(/^data:[^,]*;base64,/i.test(attrs.data));
    if(node.type.name==="video") check(/^https?:\/\//i.test(attrs.src));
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

function part(value:unknown,schema:Schema):SavedPart|undefined {
  if(value===undefined) return;
  const {independent,documents}=record(value);
  const validKey=(key:unknown)=>typeof key==="string" && /^\d+\/(first|even|default)$/.test(key);
  check(Array.isArray(independent) && independent.every(validKey));
  const result:SavedPart={independent,documents:{}};
  for(const [key,json] of Object.entries(record(documents))) {
    check(validKey(key));
    result.documents[key]=checked(schema.nodeFromJSON(json));
  }
  return result;
}

export function readDocument(name:string,text:string,body:Schema,band:Schema):OpenDocument {
  const title=name.replace(/\.[^.]+$/,"").trim().slice(0,120)||defaults.title;
  if(/\.html?$/i.test(name)) {
    const template=document.createElement("template");
    template.innerHTML=text;
    const heading=template.content.querySelector("title")?.textContent?.trim().slice(0,120);
    template.content.querySelectorAll("script,style,title,iframe,object,embed,svg,form,template,noscript").forEach(el=>el.remove());
    template.content.querySelectorAll("a[href]").forEach(a=>{
      if(!link.test(a.getAttribute("href")!)) a.removeAttribute("href");
    });
    return {title:heading||title,body:checked(DOMParser.fromSchema(body).parse(template.content))};
  }
  check(/\.json$/i.test(name));
  const json=record(JSON.parse(text.replace(/^\uFEFF/,"")));
  const parts=json.runningParts===undefined?{}:record(json.runningParts);
  return {
    title:typeof json.title==="string" && json.title.trim()?json.title.trim().slice(0,120):title,
    body:checked(body.nodeFromJSON(json)),
    settings:settings(json.layout===undefined?{}:record(json.layout),parts),
    header:part(parts.header,band),footer:part(parts.footer,band),
  };
}
