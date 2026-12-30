import type { Attributes } from "@tiptap/core";

function attribute(key:string,pattern:RegExp,css?:(value:string)=>string):Attributes {
  const data="data-"+key.toLowerCase();
  return {[key]:{default:null,parseHTML:el=>el.getAttribute(data),
    renderHTML:a=>{
      const value=a[key];
      if(!value || !pattern.test(value)) return {};
      return {[data]:value,...(css?{style:css(value)}:{})};
    }}};
}
const color=/^#[a-f0-9]{6}$/i;
export const tableFormat={
  ...attribute("theme",color,v=>"--table-ink:"+v),
  ...attribute("options",/^[a-z ]+$/),
  ...attribute("tableAlign",/^(left|center|right)$/),
  ...attribute("repeatRows",/^\d+$/),
};
export const sides=["top","right","bottom","left"] as const;
export const lineNames=["No Border","Solid","Medium","Thick","Dotted","Short Dash","Long Dash","Dash Dot","Dash Dot Dot","Double","Triple","Thick Thin","Thin Thick"];
export const cellFormat:Attributes={
  ...attribute("fill",color,v=>"background-color:"+v),
  ...attribute("horizontal",/^(left|center|right)$/,v=>"text-align:"+v),
  ...attribute("vertical",/^(top|middle|bottom)$/,v=>"vertical-align:"+v),
  ...attribute("direction",/^(horizontal-tb|vertical-rl|vertical-lr)$/,v=>"writing-mode:"+v),
  ...attribute("padding",/^(\d+(\.\d+)?cm ?){1,4}$/,v=>"padding:"+v),
  ...attribute("diagonal",/^(up|down|both) #[a-f0-9]{6}$/i,v=>{
    const [dir,c]=v.split(" ");
    const stroke=(d:string)=>"linear-gradient(to bottom "+d+",transparent 49.5%,"+c+" 50%,transparent 50.5%)";
    return "background-image:"+(dir==="both"?stroke("left")+","+stroke("right"):stroke(dir==="down"?"left":"right"));
  }),
};
function stroke(side:string,value:string){
  const [weight,kind,ink]=value.split(" ");
  const border="border-"+side+":";
  if(!kind || ["solid","dotted","dashed","double"].includes(kind)) return border+value;
  const horizontal=side==="top" || side==="bottom";
  const widths:Record<string,number[]>={
    longdash:[9,3],dashdot:[6,2,1,2],dashdotdot:[6,2,1,2,1,2],
    triple:[1,1,1,1,1],thickthin:[2,1,1],thinthick:[1,1,2],
  };
  const segments=widths[kind],parallel=segments.length%2===0;
  const unit=Math.max(0.75,parseFloat(weight));
  let end=0;
  const stops=segments.map((n,i)=>{
    const start=end;
    end+=unit*n;
    return (i%2?"transparent":ink)+" "+start+"pt "+end+"pt";
  });
  const direction=parallel?(horizontal?"right":"bottom"):horizontal?"bottom":"right";
  const size=(parallel?unit:end)+"pt";
  const layer="repeating-linear-gradient(to "+direction+","+stops.join(",")+") "+side+" / "+
    (horizontal?"100% "+size:size+" 100%")+" no-repeat";
  return border+"none;--stroke-"+side+":"+layer;
}
for(const side of sides) Object.assign(cellFormat,attribute("edge"+side,
  /^(none|[\d.]+pt (solid|dotted|dashed|double|longdash|dashdot|dashdotdot|triple|thickthin|thinthick) #[a-f0-9]{6})$/,v=>stroke(side,v)));

