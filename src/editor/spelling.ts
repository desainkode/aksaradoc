import { Extension } from "@tiptap/react";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import type { Node } from "@tiptap/pm/model";

const forms = new Map(Object.entries({
  aktifitas:"aktivitas", analisa:"analisis", antri:"antre", apotik:"apotek",
  azas:"asas", atmosfir:"atmosfer", atlit:"atlet", berfikir:"berpikir",
  cabe:"cabai", cidera:"cedera", coklat:"cokelat",
  detil:"detail", diagnosa:"diagnosis", efektifitas:"efektivitas",
  ekstrim:"ekstrem", eksport:"ekspor", faham:"paham", fikir:"pikir",
  frekwensi:"frekuensi", hakekat:"hakikat", himbau:"imbau", himbauan:"imbauan",
  hutang:"utang", ijin:"izin", ijasah:"ijazah",
  insyaf:"insaf", jadual:"jadwal", jaman:"zaman", jendral:"jenderal",
  karir:"karier", katagori:"kategori", ketrampilan:"keterampilan",
  komplit:"komplet", konkrit:"konkret", kreatifitas:"kreativitas", kwalitas:"kualitas",
  kwantitas:"kuantitas", kwitansi:"kuitansi", lembab:"lembap", lobang:"lubang",
  managemen:"manajemen",
  merubah:"mengubah", metoda:"metode", milyar:"miliar",
  nasehat:"nasihat", negri:"negeri", nopember:"november", obyek:"objek",
  peraktek:"praktik", perancis:"prancis",
  pernafasan:"pernapasan", praktek:"praktik", propinsi:"provinsi", prosentase:"persentase",
  rapih:"rapi", rejeki:"rezeki", resiko:"risiko", respon:"respons",
  sekedar:"sekadar", sekertaris:"sekretaris",
  silahkan:"silakan", sistim:"sistem", subyek:"subjek",
  tehnik:"teknik", telpon:"telepon", teoritis:"teoretis", terimakasih:"terima kasih",
  trampil:"terampil", tanggungjawab:"tanggung jawab", ummat:"umat",
  adlah:"adalah", adalh:"adalah", adnaya:"adanya", akna:"akan", ataw:"atau",
  bagaiamana:"bagaimana", bebrapa:"beberapa", berikuut:"berikut", bnyak:"banyak",
  dalma:"dalam", dengna:"dengan", dgnan:"dengan", denagn:"dengan", dokumn:"dokumen",
  indoneisa:"Indonesia", karna:"karena", kerena:"karena", krena:"karena",
  merupkan:"merupakan", pemrintah:"pemerintah", penulisna:"penulisan", sya:"saya",
  saay:"saya", sangta:"sangat", sebgai:"sebagai", seprti:"seperti", sekarng:"sekarang",
  sudha:"sudah", tdak:"tidak", tidka:"tidak", tdiak:"tidak", untk:"untuk",
  unuk:"untuk", utuk:"untuk", utnuk:"untuk", yagn:"yang", ynag:"yang", yng:"yang",
}));

type Issue = {from:number;to:number;word:string;replacement:string};
type Options = {enabled:boolean;auto:boolean;ignored:ReadonlySet<string>};
type Proof = Options & {issues:Issue[];decorations:DecorationSet};
export const proofKey = new PluginKey<Proof>("indonesianSpelling");

// Positions are local to immutable text blocks, so moving a block doesn't rescan it.
const cache = new WeakMap<Node,Issue[]>();
function scan(block:Node) {
  const cached=cache.get(block);
  if(cached) return cached;
  const issues:Issue[]=[];
  if(!block.type.spec.code) {
    const text=block.textBetween(0,block.content.size,"","\ufffc");
    for(const token of text.matchAll(/\S+/gu)) {
      if(/[@/\\#]|\w\.\w/u.test(token[0])) continue;
      for(const match of token[0].matchAll(/[\p{L}\p{M}\p{N}_]+/gu)) {
        const word=match[0], lower=word.toLowerCase();
        const standard=forms.get(lower);
        if(!standard) continue;
        const from=token.index+match.index, to=from+word.length;
        const node=block.childAfter(from);
        // Never flatten multiple styles or change links and inline code.
        if(!node.node?.isText || node.offset+node.node.nodeSize<to ||
          node.node.marks.some(mark=>mark.type.name==="link" || mark.type.spec.code)) continue;
        let replacement=standard;
        if(word===word.toUpperCase()) replacement=standard.toUpperCase();
        else if(word!==lower) {
          if(word.slice(1)!==lower.slice(1)) continue;
          replacement=standard[0].toUpperCase()+standard.slice(1);
        }
        issues.push({from,to,word,replacement});
      }
    }
  }
  cache.set(block,issues);
  return issues;
}

function check(doc:Node,{enabled,auto,ignored}:Options):Proof {
  const issues:Issue[]=[];
  if(enabled) doc.descendants((node,pos)=>{
    if(!node.isTextblock) return;
    for(const item of scan(node)) if(!ignored.has(item.word.toLowerCase()))
      issues.push({...item,from:pos+1+item.from,to:pos+1+item.to});
    return false;
  });
  const decorations=DecorationSet.create(doc,issues.map(i=>Decoration.inline(i.from,i.to,
    {class:"aksara-typo",title:i.word+" → "+i.replacement})));
  return {enabled,auto,ignored,issues,decorations};
}

export function correct(state:EditorState,item:Issue,suffix="") {
  if(!proofKey.getState(state)?.issues.includes(item)) return null;
  const marks=state.doc.nodeAt(item.from)!.marks;
  const tr=closeHistory(state.tr).replaceWith(item.from,item.to,state.schema.text(item.replacement,marks));
  if(suffix) tr.insertText(suffix,item.from+item.replacement.length);
  return tr;
}

export function spellingPlugin() {
  return new Plugin<Proof>({
    key:proofKey,
    state:{
      init:(_,state)=>check(state.doc,{enabled:true,auto:false,ignored:new Set()}),
      apply(tr,old) {
        const patch=tr.getMeta(proofKey);
        return patch || tr.docChanged ? check(tr.doc,{...old,...patch}) : old;
      },
    },
    props:{
      decorations:state=>proofKey.getState(state)?.decorations,
      attributes:state=>({lang:"id",spellcheck:String(proofKey.getState(state)?.enabled ?? true),autocorrect:"off"}),
      handleTextInput(view,from,to,text) {
        const proof=proofKey.getState(view.state);
        if(!proof?.auto || view.composing || from!==to || !/^[ .,;!?)]$/.test(text)) return false;
        const item=proof.issues.find(i=>i.to===from);
        if(!item) return false;
        const tr=correct(view.state,item,text);
        if(!tr) return false;
        view.dispatch(tr.scrollIntoView());
        return true;
      },
    },
  });
}

export const Spelling=Extension.create({
  name:"indonesianSpelling",
  addProseMirrorPlugins:()=>[spellingPlugin()],
});
