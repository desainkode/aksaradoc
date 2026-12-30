import {useRef,useState} from "react";
import {type Editor,useEditorState} from "@tiptap/react";
import {PaintBucket,PenLine,Sparkles,LayoutPanelLeft} from "lucide-react";
import {RibbonGroup as Group} from "../RibbonGroup";
import {Menu,Choices,Tool} from "../dropdowns/Controls";
import {ShapeGallery} from "../dropdowns/ShapeGallery";
import {Drawing} from "../dropdowns/Illustrations";
import {Palette} from "../dropdowns/Palette";
import {Dialog} from "../Dialog";
import {patchShape,selectedShape,imagePattern,type Shape} from "../../shapes";

export const wraps=["In Line with Text","Square","Top and Bottom","Behind Text","In Front of Text"];
const colors=["#185abd","#ed7d31","#548235","#7030a0","#bf4343","#38546a"];
const effects=["None","Preset","Shadow","Reflection","Glow","Soft Edges","Bevel","3-D Rotation"];
export function ShapeFormatTab({editor:e}:{editor:Editor}){
  useEditorState({editor:e,selector:s=>s.transactionNumber});
  const [modal,open]=useState("");
  const [error,warn]=useState("");
  const file=useRef<HTMLInputElement>(null);
  const a=selectedShape(e);
  if(!a) return null;
  const set=(attrs:Partial<Shape>)=>patchShape(e,attrs);
  const close=()=>{open("");warn("");};
  const shapes:{pos:number;name:string}[]=[];
  e.state.doc.descendants((node,pos)=>{
    if(node.type.name==="shape") shapes.push({pos,name:node.attrs.text || node.attrs.kind});
  });
  function styles(preset:boolean){
    return colors.map((fill,i)=><button key={fill} type="button" title={(preset?"Preset ":"Theme ")+(i+1)}
      aria-label={(preset?"Preset ":"Theme ")+(i+1)}
      onClick={()=>set({fill,paint:preset?"Gradient":"Solid",image:"",stroke:fill,effect:preset?"Shadow":"None"})}>
      <span style={{background:preset?"linear-gradient(white,"+fill+")":fill,border:"1px solid "+fill}}/>
    </button>);
  }
  function dimension(key:"w"|"h",value:number){
    const label=key==="w"?"Width":"Height";
    return <label>{label}<input type="number" min=".25" max="100" step=".01" aria-label={label+" (cm)"}
      key={key+value} defaultValue={value} onKeyDown={ev=>{if(ev.key==="Enter") ev.currentTarget.blur();}}
      onBlur={ev=>{
        const input=ev.currentTarget;
        if(input.validity.valid && input.value && Number(input.value)!==value) set({[key]:Number(input.value)});
        else input.value=String(value);
      }}/>cm</label>;
  }
  return <div className="doc-tools shape-tools">
    <Group label="Insert Shapes"><ShapeGallery editor={e} mini canvas={()=>open("New Drawing Canvas")}/></Group>
    <Group label="Shape Styles">
      <div className="shape-styles">{styles(false)}</div>
      <Menu label="Shape Styles" wide>
        <h4>Theme Styles</h4><div className="shape-styles">{styles(false)}</div>
        <h4>Presets</h4><div className="shape-styles">{styles(true)}</div>
      </Menu>
      <div className="tool-stack">
        <Menu label="Shape Fill" icon={<><PaintBucket/>Shape Fill</>} wide>
          <Palette choose={fill=>set({fill,paint:"Solid",image:""})} more="More Fill Colors..."/>
          <button type="button" onClick={()=>set({fill:"none",paint:"Solid",image:""})}>No Fill</button>
          <button type="button" onClick={()=>file.current?.click()}>Picture...</button>
          <Choices values={["Gradient","Texture"]} choose={paint=>set({paint,image:"",fill:a.fill==="none"?colors[0]:a.fill})}/>
        </Menu>
        <input hidden type="file" ref={file} accept="image/png,image/jpeg,image/webp,image/gif" onChange={ev=>{
          const f=ev.target.files?.[0];ev.target.value="";
          if(!f) return;
          const {from}=e.state.selection,original=e.state.doc.nodeAt(from);
          const reader=new FileReader();
          reader.onload=()=>{
            const image=String(reader.result);
            if(!imagePattern.test(image)) return warn("Choose a PNG, JPEG, WebP or GIF file.");
            if(!e.isDestroyed && e.state.doc.nodeAt(from)===original) patchShape(e,{paint:"Picture",image},from);
          };
          reader.onerror=()=>warn("Could not read this image.");
          reader.readAsDataURL(f);
        }}/>
        <Menu label="Shape Outline" icon={<><PenLine/>Shape Outline</>} wide>
          <Palette choose={stroke=>set({stroke})}/>
          <button type="button" onClick={()=>set({stroke:"none"})}>No Outline</button>
          <details><summary>Weight</summary><Choices values={["0.5 pt","1 pt","1.5 pt","2.25 pt","3 pt","4.5 pt","6 pt"]}
            choose={v=>set({weight:parseFloat(v)})}/></details>
          <details><summary>Dashes</summary><Choices values={["Solid","Dots","Dashes","Dash Dot"]} choose={dash=>set({dash})}/></details>
        </Menu>
        <Menu label="Shape Effects" icon={<><Sparkles/>Shape Effects</>}>
          <Choices values={effects} choose={effect=>set({effect})}/>
        </Menu>
      </div>
    </Group>
    <Group label="WordArt Styles"><div className="shape-art">
      {["Normal","Outline","Shadow"].map((art,i)=><Tool key={art} label={art+" WordArt"} active={a.art===art}
        onClick={()=>set({art,ink:["#ffffff","#ffdf80","#17365d"][i]})}>A</Tool>)}
      <Menu label="Text Fill" icon="Text Fill" wide><Palette choose={ink=>set({ink})}/></Menu>
    </div></Group>
    <Group label="Text"><div className="tool-stack">
      <Tool label="Edit Text" onClick={()=>open("Edit Text")}>Edit Text</Tool>
      <Menu label="Text Direction" icon="Text Direction"><Choices values={["Horizontal","Rotate 90°","Rotate 270°"]} choose={direction=>set({direction})}/></Menu>
      <Menu label="Align Text" icon="Align Text"><Choices values={["Top","Middle","Bottom"]} choose={align=>set({align})}/></Menu>
    </div><Tool label="Create Link" onClick={()=>open("Create Link")}>Create Link</Tool></Group>
    <Group label="Arrange">
      <div className="tool-stack">
        <Menu label="Position" icon="Position"><Choices values={["Left","Center","Right"]} choose={position=>set({position,x:0,y:0})}/></Menu>
        <Menu label="Wrap Text" icon="Wrap Text"><Choices values={wraps} choose={wrap=>set({wrap})}/></Menu>
        <Menu label="Selection Pane" icon={<><LayoutPanelLeft/>Selection Pane</>}>
          {shapes.map(({pos,name},i)=><button key={pos} type="button" aria-pressed={pos===e.state.selection.from}
            onClick={()=>e.chain().setNodeSelection(pos).scrollIntoView().run()}>{i+1}. {name}</button>)}
        </Menu>
      </div>
      <div className="tool-stack">
        <Tool label="Bring Forward" disabled={a.layer>=10} onClick={()=>set({layer:a.layer+1,wrap:a.wrap==="Behind Text"?"In Front of Text":a.wrap})}>Bring Forward</Tool>
        <Tool label="Send Backward" disabled={a.layer<=-10} onClick={()=>set({layer:a.layer-1})}>Send Backward</Tool>
        <Menu label="Rotate" icon="Rotate"><Choices values={["Right 90°","Left 90°","Reset"]} choose={v=>set({angle:v==="Reset"?0:(a.angle+(v.startsWith("Right")?90:270))%360})}/></Menu>
      </div>
    </Group>
    <Group label="Size"><div className="tool-stack">{dimension("h",a.h)}{dimension("w",a.w)}</div></Group>
    {error && <button role="alert" onClick={close}>{error}</button>}
    {modal==="New Drawing Canvas"?<Drawing editor={e} name={modal} close={close}/>:modal &&
      <Dialog title={modal} action="Apply" close={close} submit={form=>{
        const value=String(form.get("value")||"");
        if(modal==="Edit Text") set({text:value});
        else {
          if(value && !/^https?:\/\/[^\s]+$/i.test(value)) return warn("Use an http or https URL.");
          set({link:value});
        }
        close();
      }}>
        {modal==="Edit Text"?<label>Text<textarea name="value" rows={4} autoFocus defaultValue={a.text}/></label>:
          <label>URL<input type="url" name="value" defaultValue={a.link} placeholder="https://"/></label>}
        {error && <p role="alert">{error}</p>}
      </Dialog>}
  </div>;
}
