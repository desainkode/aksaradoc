import { Node } from "@tiptap/react";

export const cm = 96 / 2.54;
export function centimeters(value?:string) {
  const match=String(value).match(/^(-?[\d.]+)(cm|mm|pt|px|in)$/);
  if(!match) return 0;
  const unit=match[2];
  return (Number(match[1])||0)*(unit==="mm"?0.1:unit==="pt"?2.54/72:unit==="px"?1/cm:unit==="in"?2.54:1);
}
export const kinds = ["Left","Center","Right"] as const;
export type Stop = { at:number; kind:typeof kinds[number] };

export function stops(value:unknown):Stop[] {
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value.filter(s=>s && Number.isFinite(s.at) && s.at>0 &&
    s.at<=100 && kinds.includes(s.kind)).sort((a,b)=>a.at-b.at) : [];
}

export const TabSpace = Node.create({
  name:"tabSpace", group:"inline", inline:true, atom:true, selectable:false,
  parseHTML:()=>[{tag:"span[data-tab-space]"}],
  renderHTML:()=>["span",{"data-tab-space":""},"\t"],
  renderText:()=>"\t",
  addKeyboardShortcuts(){
    const insert=()=>{
      const e=this.editor;
      if(!e.isEditable || !stops(e.state.selection.$from.parent.attrs.tabStops).length) return false;
      return e.commands.insertContent({type:this.name});
    };
    return {Tab:()=>!this.editor.isActive("table") && insert(),"Mod-Tab":insert};
  },
});

// Measure each following text run with the actual fonts, independently of zoom.
export function layoutTabs(root:HTMLElement,scale=1) {
  for(const tab of root.querySelectorAll<HTMLElement>("[data-tab-space]")) {
    const block=tab.closest<HTMLElement>("p,h1,h2,h3,h4,h5,h6");
    if(!block) continue;
    const range=document.createRange();
    range.selectNodeContents(block);
    range.setStartAfter(tab);
    const next=Array.from(block.querySelectorAll("[data-tab-space],br")).find(el=>
      tab.compareDocumentPosition(el) & 4);
    if(next) range.setEndBefore(next);
    tab.style.width="0px";
    const left=block.getBoundingClientRect().left;
    const x=(tab.getBoundingClientRect().left-left)/scale + centimeters(block.style.marginLeft)*cm;
    const stop=stops(block.dataset.tabStops).find(s=>s.at*cm>x+0.5);
    const factor=stop?.kind==="Right"?1:stop?.kind==="Center"?0.5:0;
    const run=factor?Array.from(range.getClientRects()).reduce((sum,r)=>sum+r.width/scale,0):0;
    tab.style.width=Math.max(1,stop?stop.at*cm-x-factor*run:cm*1.25)+"px";
  }
}
