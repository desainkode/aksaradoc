import { useRef, useState } from "react";
import { type Editor, useEditorState } from "@tiptap/react";
import { FilePlus, Link2, MessageSquarePlus, Video, Sigma, Omega, SquarePen, Type, Calendar, Paperclip, PenLine } from "lucide-react";
import { RibbonGroup as Group } from "../RibbonGroup";
import { Menu, Tool, Choices } from "../dropdowns/Controls";
import { Drawing, Illustrations, fileInsert } from "../dropdowns/Illustrations";
import { Tables } from "../dropdowns/Tables";
import { Dialog } from "../Dialog";
import { para, insertBreak } from "../../documentNodes";
import { useParts } from "../../runningParts";
import { useWorkspace } from "../../workspace";


const boxes = ["Simple Text Box","Austin Quote","Austin Sidebar","Banded Quote","Banded Sidebar","Facet Quote"];
const symbols = Array.from("©®™€£¥±×÷∞≠≈≤≥πΩαβ→✓");
const equations = ["a² + b² = c²","E = mc²","x = (−b ± √(b² − 4ac)) / 2a","A = πr²","∫₀¹ x dx = ½"];
const br = { type: "pageBreak" };

export function InsertTab({ editor }: { editor: Editor }) {
  const parts=useParts();
  const { settings, update } = useWorkspace();
  const [modal, open] = useState("");
  const [error, warn] = useState("");
  const [art, design] = useState(0);
  const object = useRef<HTMLInputElement>(null);
  const close = () => { open(""); warn(""); };
  const run = () => editor.chain().focus();
  const text = (value: string) => run().insertContent({type:"text", text:value}).run();
  const {selected} = useEditorState({ editor, selector: ({editor}) => {
    const {doc,selection:{from,to}} = editor.state;
    return {selected:doc.textBetween(from,to,"\n"), doc, from, to};
  }});
  const bookmarks: string[] = [];
  editor.state.doc.descendants(node=>{ if(node.type.name==="bookmark") bookmarks.push(node.attrs.name); });
  const colors = ["#185abd","#9c4100","#8e24aa","#008060","#23395d"];
  const paint = (n:number) => ({color:colors[n%5],shadow:["1px 2px 2px #999","0 0 6px #80cfff","3px 3px 0 #ccc"][Math.floor(n/5)]});
  const link = (href:string,label:string) => {
    if (selected) run().setLink({href,target:href.startsWith("#")?"_self":"_blank"}).run();
    else run().insertContent({type:"text",text:label,marks:[{type:"link",attrs:{href,target:href.startsWith("#")?"_self":"_blank"}}]}).run();
  };
  function submit(data:FormData) {
    const value = String(data.get("value") || "").trim();
    if (modal==="Link" || modal==="Online Video") {
      if(!/^https?:\/\/[^\s]+$/i.test(value)) return warn("Use a full http or https URL.");
      if(modal==="Link") link(value,String(data.get("label") || value));
      else if (/\.(mp4|webm|ogg)(\?|$)/i.test(value)) run().insertContent({type:"video",attrs:{src:value}}).run();
      else link(value,"▶ Online video");
    } else if (modal==="Bookmark") {
      if (!/^[\p{L}\p{N}_-]+$/u.test(value) || bookmarks.includes(value)) return warn("Use a unique name without spaces.");
      run().setTextSelection(editor.state.selection.from).insertContent({type:"bookmark",attrs:{name:value}}).run();
    } else if (modal==="Cross-reference") {
      if (!value) return warn("Insert a bookmark first.");
      link("#doc-"+value,value);
    } else if (modal==="Comment") {
      if(selected) run().setMark("comment",{title:value}).run();
      else run().insertContent({type:"text",text:"💬",marks:[{type:"comment",attrs:{title:value}}]}).run();
    } else if(modal==="WordArt") {
      const { color, shadow } = paint(art);
      run().insertContent({type:"text",text:value,marks:[{type:"bold"},{type:"fontStyle",attrs:{color,"text-shadow":shadow,"font-size":"28pt"}}]}).run();
    } else if(boxes.includes(modal)) {
      run().insertContent({type:"textBox",attrs:{design:modal},content:value.split("\n").map(para)}).run();
    } else if(modal==="Signature Line" || modal==="eSignature") {
      run().insertContent({type:"textBox",attrs:{design:"Signature",width:55},content:[para("_____________________"),para(value)]}).run();
    } else if(value) text(value);
    close();
  }
  const heading = (title:string) => ({type:"heading",attrs:{level:3},content:para(title).content});
  return <div className="doc-tools">
    {parts.editing==="body" && <Group label="Pages">
      <Menu label="Cover Page" icon={<FilePlus />}>
        <Choices values={["Simple","Report","Proposal"]} choose={name=>run().insertContentAt(0,[
          heading(name==="Simple"?"Document title":name),para(name==="Simple"?"Subtitle":new Date().toLocaleDateString()),br,
        ], {updateSelection:false}).run()} />
      </Menu>
      <div className="tool-stack">
        <Tool label="Blank Page" onClick={()=>insertBreak(editor,"Page",true)}>Blank Page</Tool>
        <Tool label="Page Break" onClick={()=>insertBreak(editor)}>Page Break</Tool>
      </div>
    </Group>}
    <Group label="Tables"><Tables editor={editor} /></Group>
    <Group label="Illustrations"><Illustrations editor={editor} /></Group>
    <Group label="Media"><Tool label="Online Video" onClick={()=>open("Online Video")}><Video /></Tool></Group>
    <Group label="Links">
      <Tool label="Link" onClick={()=>open("Link")}><Link2 /></Tool>
      <div className="tool-stack">
        <Tool label="Bookmark" onClick={()=>open("Bookmark")}>Bookmark</Tool>
        <Tool label="Cross-reference" onClick={()=>open("Cross-reference")}>Cross-reference</Tool>
        {editor.isActive("link") && <Tool label="Remove Link" onClick={()=>run().unsetLink().run()}>Remove Link</Tool>}
      </div>
    </Group>
    <Group label="Comments">
      <Tool label="Comment" onClick={()=>open("Comment")}><MessageSquarePlus /></Tool>
      {editor.isActive("comment") && <button type="button" onClick={()=>run().unsetMark("comment",{extendEmptyMarkRange:true}).run()}>Remove</button>}
    </Group>
    <Group label="Header & Footer">
      {(["header","footer"] as const).map(part=>{
        const name=part==="header"?"Header":"Footer";
        return <Menu key={part} label={name} icon={name}>
          <button type="button" onClick={()=>parts.go(part)}>Edit {name}</button>
          <button type="button" onClick={()=>{parts[part].editor?.commands.clearContent();parts.go(part);}}>Remove {name}</button>
        </Menu>;
      })}
      <Menu label="Page Number" icon="Page Number"><Choices values={["Top","Bottom","None"]} choose={number=>update({number})}/></Menu>
    </Group>
    <Group label="Text">
      <Menu label="Text Box" icon={<SquarePen />} wide>
        <h4>Built-in</h4><div className="grid grid-cols-3 box-gallery"><Choices values={boxes} choose={open} /></div>
        <button type="button" onClick={()=>open("Draw Text Box")}>Draw Text Box</button>
      </Menu>
      <div className="tool-stack">
      <Menu label="Quick Parts" icon="Quick Parts">
        <Choices values={[settings.title,"Page "+settings.page,"© "+new Date().getFullYear()]} choose={text} />
      </Menu>
      <Menu label="WordArt" icon={<><Type />WordArt</>} wide><div className="grid grid-cols-5">
        {Array.from({length:15},(_,i)=><button key={i} type="button" aria-label={"WordArt "+(i+1)}
          style={{fontSize:22,fontWeight:700,color:paint(i).color,textShadow:paint(i).shadow}}
          onClick={()=>{design(i);open("WordArt");}}>A</button>)}
      </div></Menu>
      <Tool label="Drop Cap" onClick={()=>run().updateAttributes("paragraph",{dropCap:!editor.getAttributes("paragraph").dropCap}).run()}>Drop Cap</Tool>
      </div>
      <div className="tool-stack">
      <Tool label="Signature Line" onClick={()=>open("Signature Line")}>Signature Line</Tool>
      <Tool label="Date & Time" onClick={()=>text(new Date().toLocaleString())}><Calendar />Date &amp; Time</Tool>
      <Menu label="Object" icon={<><Paperclip />Object</>}>
        <button type="button" onClick={()=>object.current?.click()}>Object…</button>
        <button type="button" onClick={()=>run().setHardBreak().run()}>Line break</button>
        <button type="button" onClick={()=>run().setHorizontalRule().run()}>Horizontal line</button>
      </Menu>
      </div>
      <input hidden ref={object} type="file" onChange={e=>{
        const file = e.target.files?.[0]; if(file) fileInsert(editor,file,false,warn); e.target.value="";
      }} />
    </Group>
    <Group label="Symbols">
      <Menu label="Equation" icon={<Sigma />} wide>
        <h4>Built-In</h4><Choices values={equations} choose={text} />
        <Choices values={["Insert New Equation","Ink Equation"]} choose={open} />
      </Menu>
      <Menu label="Symbol" icon={<Omega />} wide>
        <div className="grid grid-cols-5"><Choices values={symbols} choose={text} /></div>
        <details><summary>More Symbols…</summary><div className="grid grid-cols-5">
          <Choices values={Array.from("∑∏∫√∂∆µθλφσ∇↔↕↑↓←★♥°")} choose={text} />
        </div></details>
      </Menu>
    </Group>
    <Group label="eSignature"><Tool label="eSignature" onClick={()=>open("eSignature")}><PenLine /></Tool></Group>
    {modal && (["Draw Text Box","Ink Equation","Draw signature"].includes(modal)
      ? <Drawing name={modal} editor={editor} close={close} />
      : <Dialog title={modal} close={close} submit={submit}>
        {modal==="Cross-reference" ? <label>Bookmark<select name="value">{bookmarks.map(b=><option key={b}>{b}</option>)}</select></label>
          : <label>{["Link","Online Video"].includes(modal)?"URL":modal==="eSignature"?"Signer name":modal}
            <textarea rows={boxes.includes(modal)?4:2} name="value" autoFocus required
              defaultValue={boxes.includes(modal)||modal==="WordArt"?selected:""} />
          </label>}
        {modal==="Link" && !selected && <label>Display text<input name="label" /></label>}
        {modal==="Online Video" && <p>Direct MP4, WebM or OGG videos play inline. Other URLs open as links.</p>}
        {modal==="eSignature" && <button type="button" onClick={()=>open("Draw signature")}>Draw signature</button>}
        {error && <p role="alert">{error}</p>}
      </Dialog>)}
  </div>;
}





