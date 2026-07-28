import type {Editor} from "@tiptap/react";
import {List,ListOrdered,ListTree} from "lucide-react";
import {Menu,Tool} from "./Controls";

const bullets=[["disc","●"],["circle","○"],["square","■"],["diamond","❖"],["arrow","➢"],["check","✓"]];
const numbers=[["decimal","1.","2.","3."],["paren","1)","2)","3)"],["upper-roman","I.","II.","III."],
  ["upper-alpha","A.","B.","C."],["alpha-paren","a)","b)","c)"],["lower-alpha","a.","b.","c."],["lower-roman","i.","ii.","iii."]];
const levels=[["decimal","1.","a.","i."],["outline","1.","1.1.","1.1.1."],["upper-roman","I.","a.","i."],["disc","●","○","■"]];
export function ListGallery({editor,indent}:{editor:Editor;indent:(more:boolean)=>void}){
  const run=()=>editor.chain().focus();
  function choose(style:string){
    const bullet=bullets.some(([id])=>id===style);
    const type=bullet?"bulletList":"orderedList";
    const chain=run();
    if(!editor.isActive(type))bullet?chain.toggleBulletList():chain.toggleOrderedList();
    const custom=["diamond","arrow","check","paren","alpha-paren","outline"].includes(style);
    chain.updateAttributes(type,{"list-style-type":custom?null:style,listPattern:custom?style:null}).run();
  }
  const active=editor.isActive("listItem");
  function gallery(items:string[][],title:string){
    return <>
      <h4>{title}</h4>
      <div className={"list-gallery"+(items===bullets?" symbols":"")+(items===levels?" levels":"")}>
        <button type="button" onClick={()=>{if(active)run().liftListItem("listItem").run()}}>None</button>
        {items.map(([id,...sample])=><button type="button" key={id} aria-label={sample.join(" ")} title={sample.join(" ")}
          onClick={()=>choose(id)}>{sample.map((v,i)=><span key={i}>{v}</span>)}</button>)}
      </div>
      <button type="button" disabled={!active} onClick={()=>indent(true)}>Increase Level</button>
      <button type="button" disabled={!active} onClick={()=>indent(false)}>Decrease Level</button>
    </>;
  }
  return <>
    <Tool label="Bullets" active={editor.isActive("bulletList")} onClick={()=>run().toggleBulletList().run()}><List/></Tool>
    <Menu label="Bullet Library" wide icon={null}>{gallery(bullets,"Bullet Library")}</Menu>
    <Tool label="Numbering" active={editor.isActive("orderedList")} onClick={()=>run().toggleOrderedList().run()}><ListOrdered/></Tool>
    <Menu label="Numbering Library" wide icon={null}>{gallery(numbers,"Numbering Library")}</Menu>
    <Menu label="Multilevel List" wide icon={<ListTree/>}>{gallery(levels,"List Library")}</Menu>
  </>;
}
