import { Extension } from "@tiptap/react";
import { ChangeSet, type TokenEncoder } from "@tiptap/pm/changeset";
import { StepMap } from "@tiptap/pm/transform";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Mark, type Node } from "@tiptap/pm/model";

type Revision={fromA:number;toA:number;fromB:number;toB:number;block:boolean};
type Review={base:Node|null;changes:Revision[];decorations:DecorationSet};
export const reviewKey=new PluginKey<Review>("aksaraReview");

// Marks and inline objects matter even when the displayed text is unchanged.
type Token={char:number;marks:readonly Mark[]}|Node;
const encoder:TokenEncoder<Token>={
  encodeCharacter:(char,marks)=>({char,marks}),
  encodeNodeStart:node=>node,
  encodeNodeEnd:node=>node,
  compareTokens:(a,b)=>"char" in a ? "char" in b && a.char===b.char && Mark.sameSet(a.marks,b.marks)
    : !("char" in b) && a.sameMarkup(b),
};

function compare(a:Node,b:Node,pa:number,pb:number,out:Revision[]) {
  if(a.content.eq(b.content)) return;
  if(a.isTextblock) {
    const map=new StepMap([0,a.content.size,b.content.size]);
    const diff=ChangeSet.create(a,undefined,encoder).addSteps(b,[map],true);
    const split=(node:Node,pos:number)=>pos>0 && pos<node.content.size &&
      /[\uD800-\uDBFF]/.test(node.textBetween(pos-1,pos));
    // The diff operates on UTF-16 units. Never offer half of a surrogate pair.
    if(diff.changes.some(c=>split(a,c.fromA)||split(a,c.toA)||split(b,c.fromB)||split(b,c.toB))) {
      out.push({fromA:pa,toA:pa+a.content.size,fromB:pb,toB:pb+b.content.size,block:false});
    } else for(const c of diff.changes) out.push({fromA:pa+c.fromA,toA:pa+c.toA,
      fromB:pb+c.fromB,toB:pb+c.toB,block:false});
    return;
  }
  // Keep structural changes together so each decision preserves the parent schema.
  if(a.childCount!==b.childCount) {
    let left=0,right=0;
    const limit=Math.min(a.childCount,b.childCount);
    while(left<limit && a.child(left).eq(b.child(left))) {
      const size=a.child(left++).nodeSize;
      pa+=size; pb+=size;
    }
    let endA=pa,endB=pb;
    while(left+right<limit && a.child(a.childCount-1-right).eq(b.child(b.childCount-1-right))) right++;
    for(let i=left;i<a.childCount-right;i++) endA+=a.child(i).nodeSize;
    for(let i=left;i<b.childCount-right;i++) endB+=b.child(i).nodeSize;
    out.push({fromA:pa,toA:endA,fromB:pb,toB:endB,block:true});
    return;
  }
  for(let i=0;i<a.childCount;i++) {
    const x=a.child(i),y=b.child(i);
    if(!x.sameMarkup(y) || (x.type.name==="table" && !x.eq(y)))
      out.push({fromA:pa,toA:pa+x.nodeSize,fromB:pb,toB:pb+y.nodeSize,block:true});
    else if(!x.isLeaf) compare(x,y,pa+1,pb+1,out);
    pa+=x.nodeSize; pb+=y.nodeSize;
  }
}

function inspect(doc:Node,previous?:Review):Review {
  const data=doc.attrs.reviewBase;
  const base:Node|null=data ? previous?.base ?? doc.type.schema.nodeFromJSON(data) : null;
  const changes:Revision[]=[];
  if(base) compare(base,doc,0,0,changes);
  const marks:Decoration[]=[];
  for(const {fromB,toB,block} of changes) {
    if(fromB===toB) {
      marks.push(Decoration.widget(fromB,()=>{
        const flag=document.createElement("span");
        flag.className="revision-deleted";
        flag.title="Teks dihapus · lihat Review";
        return flag;
      },{side:-1,key:"revision-deleted"}));
    } else if(block) {
      doc.nodesBetween(fromB,toB,(node,pos)=>{
        if(pos<fromB) return true;
        marks.push(Decoration.node(pos,pos+node.nodeSize,{class:"revision-block"}));
        return false;
      });
    } else marks.push(Decoration.inline(fromB,toB,{class:"revision-added"}));
  }
  return {base,changes,decorations:DecorationSet.create(doc,marks)};
}

export function reviewPlugin() {
  return new Plugin<Review>({
    key:reviewKey,
    state:{
      init:(_,state)=>inspect(state.doc),
      apply(tr,old,prev) {
        if(!tr.docChanged) return old;
        if(!old.base && !tr.doc.attrs.reviewBase) return old;
        return inspect(tr.doc,prev.doc.attrs.reviewBase===tr.doc.attrs.reviewBase ? old : undefined);
      },
    },
    props:{decorations:state=>reviewKey.getState(state)?.decorations},
  });
}

// Store only a clean snapshot, never a chain of snapshots. Document attributes
// are undoable and persist through the same JSON path as ordinary edits.
function snapshot(doc:Node) {
  return {type:doc.type.name,content:doc.content.toJSON()};
}
export function toggleTracking(state:EditorState) {
  const {base,changes}=reviewKey.getState(state)!;
  if(changes.length) return null;
  return closeHistory(state.tr).setDocAttribute("reviewBase",base ? null : snapshot(state.doc));
}

export function decide(state:EditorState,accept:boolean,change?:Revision) {
  const {base,changes}=reviewKey.getState(state)!;
  if(!base || !changes.length || (change && !changes.includes(change))) return null;
  const tr=closeHistory(state.tr);
  const doc=state.doc;
  if(!change) {
    if(!accept) tr.replaceWith(0,doc.content.size,base.content);
    return tr.setDocAttribute("reviewBase",null);
  }
  const {fromA,toA,fromB,toB}=change;
  if(accept) {
    const next=base.replace(fromA,toA,doc.slice(fromB,toB));
    return tr.setDocAttribute("reviewBase",snapshot(next));
  }
  return tr.replace(fromB,toB,base.slice(fromA,toA));
}

export const ReviewExtension=Extension.create({
  name:"documentReview",
  addGlobalAttributes:()=>[{types:["doc"],attributes:{reviewBase:{default:null,rendered:false,parseHTML:()=>null}}}],
  addProseMirrorPlugins:()=>[reviewPlugin()],
});
