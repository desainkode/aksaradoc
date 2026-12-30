import { Download, FileDown, FilePlus, FolderOpen, History, Printer, ToggleLeft, ToggleRight, LayoutTemplate } from "lucide-react";
import { RibbonGroup } from "../RibbonGroup";
import { useActions } from "../DocumentActions";
import { useWorkspace } from "../../workspace";

export function FileMenu() {
  const {readOnly}=useWorkspace();
  const {save,preview,create,templates,open,drafts,recover,word,busy}=useActions();
  return <>
    <RibbonGroup label="Document">
      <button type="button" disabled={readOnly} onClick={create}><FilePlus/>New Document</button>
      <button type="button" disabled={busy || readOnly} onClick={templates}><LayoutTemplate/>Templates</button>
      <button type="button" disabled={busy || readOnly} title="Open Word (.docx), HTML or JSON (Ctrl+O)" onClick={open}><FolderOpen/>Open</button>
      <button type="button" onClick={save}><Download/>Save JSON</button>
    </RibbonGroup>
    {drafts && <RibbonGroup label="This browser">
      <button type="button" role="switch" aria-label="AutoSave" aria-checked={drafts.enabled} onClick={drafts.toggle}>
        {drafts.enabled?<ToggleRight/>:<ToggleLeft/>}AutoSave {drafts.enabled?"on":"off"}
      </button>
      <button type="button" onClick={recover}><History/>Recover</button>
    </RibbonGroup>}
    <RibbonGroup label="Print & Export">
      <button type="button" disabled={busy} onClick={word}><FileDown/>Export DOCX</button>
      <button type="button" onClick={()=>preview()}><Printer/>Print</button>
      <button type="button" onClick={()=>preview(true)}><FileDown/>Export PDF</button>
    </RibbonGroup>
  </>;
}
