import { Extension } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import type { Node } from "@tiptap/pm/model";

type Range={from:number;to:number};
type Options={query:string;matchCase:boolean;whole:boolean;scope:Range|null};
type Results=Options & {hits:Range[];index:number;highlights:DecorationSet};
export const searchKey=new PluginKey<Results>("aksaraSearch");
const initial:Options={query:"",matchCase:false,whole:false,scope:null};

// Entries use offsets within an immutable block. Selection edges are scanned
// separately because a match before the selection may overlap its first hit.
type CachedMatches={key:string;ranges:Range[]};
const matches=new WeakMap<Node,CachedMatches>();
function findText(doc:Node,{query,matchCase,whole,scope}:Options) {
  const hits:Range[]=[];
  if(!query || query.includes("\ufffc")) return hits;
  const literal=query.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");
  const word="[\\p{L}\\p{M}\\p{N}_]";
  const pattern=new RegExp(whole ? "(?<!"+word+")"+literal+"(?!"+word+")" : literal,matchCase?"gu":"giu");
  const key=pattern.source+pattern.flags;
  doc.descendants((node,pos)=>{
    if(scope && (pos+node.nodeSize<=scope.from || pos>=scope.to)) return false;
    if(!node.isTextblock) return;
    const start=pos+1;
    const from=scope ? Math.max(0,scope.from-start) : 0;
    const end=scope ? Math.min(node.content.size,scope.to-start) : node.content.size;
    if(from>=end) return false;
    const full=!from && end===node.content.size;
    let cached=full ? matches.get(node) : undefined;
    if(cached?.key!==key) {
      const text=node.textBetween(0,node.content.size,"","\ufffc");
      const ranges:Range[]=[];
      pattern.lastIndex=from;
      let match;
      while((match=pattern.exec(text)) && pattern.lastIndex<=end)
        ranges.push({from:match.index,to:pattern.lastIndex});
      cached={key,ranges};
      if(full) matches.set(node,cached);
    }
    for(const range of cached.ranges) hits.push({from:start+range.from,to:start+range.to});
    return false;
  });
  return hits;
}

function highlight({from,to}:Range,active:boolean) {
  return Decoration.inline(from,to,{class:active?"search-current":"search-hit"});
}
function results(doc:Node,options:Options,anchor:number):Results {
  const hits=findText(doc,options);
  const next=hits.findIndex(hit=>hit.from>=anchor);
  const index=next<0 && hits.length ? 0 : next;
  const highlights=DecorationSet.create(doc,hits.map((hit,i)=>highlight(hit,i===index)));
  return {...options,hits,index,highlights};
}

export function searchPlugin() {
  return new Plugin<Results>({
    key:searchKey,
    state:{
      init:(_,state)=>results(state.doc,initial,0),
      apply(tr,old) {
        const action=tr.getMeta(searchKey);
        if(action?.clear) return results(tr.doc,initial,0);
        if(action?.navigate) {
          const index=old.hits.findIndex(hit=>hit.from===tr.selection.from);
          if(index===old.index || index<0) return old;
          const a=old.hits[old.index],b=old.hits[index];
          const highlights=old.highlights.remove([highlight(a,true),highlight(b,false)])
            .add(tr.doc,[highlight(a,false),highlight(b,true)]);
          return {...old,index,highlights};
        }
        if(!action && (!tr.docChanged || (!old.query && !old.scope))) return old;
        const {query,matchCase,whole,scope}=old;
        const mapped=scope && {from:tr.mapping.map(scope.from,-1),to:tr.mapping.map(scope.to,1)};
        return results(tr.doc,{query,matchCase,whole,scope:mapped,...action?.options},
          action?.anchor ?? (action?.options ? tr.selection.from : tr.mapping.map(old.hits[old.index]?.from ?? 0)));
      },
    },
    props:{decorations:state=>searchKey.getState(state)?.highlights},
  });
}

export function configureSearch(state:EditorState,options:Partial<Options>) {
  return state.tr.setMeta(searchKey,{options}).setMeta("addToHistory",false);
}

export function navigate(state:EditorState,delta:number) {
  const {hits,index}=searchKey.getState(state)!;
  if(!hits.length) return null;
  const hit=hits[(index+delta+hits.length)%hits.length];
  return state.tr.setSelection(TextSelection.create(state.doc,hit.from,hit.to))
    .setMeta(searchKey,{navigate:true}).setMeta("addToHistory",false).scrollIntoView();
}

export function replaceText(state:EditorState,value:string,all:boolean) {
  const {hits,index}=searchKey.getState(state)!;
  if(!hits.length) return null;
  const tr=closeHistory(state.tr);
  const targets=all ? hits : [hits[index]];
  for(let i=targets.length-1;i>=0;i--) {
    const {from,to}=targets[i];
    if(value) tr.replaceWith(from,to,state.schema.text(value,state.doc.nodeAt(from)!.marks));
    else tr.delete(from,to);
  }
  const anchor=targets[0].from+value.length;
  return tr.setSelection(TextSelection.create(tr.doc,anchor)).setMeta(searchKey,{anchor}).scrollIntoView();
}

export const SearchExtension=Extension.create({
  name:"aksaraSearch",
  addProseMirrorPlugins:()=>[searchPlugin()],
});
