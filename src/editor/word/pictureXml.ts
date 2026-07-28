import {sides} from "../pictureEditsData";
import {camera,validKey,type Crop,type Projection} from "../pictureEffects";

export const geometry:Record<Crop,string>={Oval:"ellipse",Rounded:"roundRect",Diamond:"diamond",
  Triangle:"triangle",Hexagon:"hexagon",Octagon:"octagon",Star:"star5",Arrow:"rightArrow"};
export const cameras:Record<string,string>={
  "Perspective Left":"perspectiveLeft","Perspective Right":"perspectiveRight",
  "Perspective Above":"perspectiveAbove","Perspective Below":"perspectiveBelow",
  "Isometric Left":"isometricLeftUp","Isometric Right":"isometricRightUp",
};

export function readView(preset:string,lat:string,lon:string,extrusion:string):Projection|null{
  const depth=Math.min(48,Math.max(0,Math.round(Number(extrusion)/12700)));
  const angle=(s:string)=>Math.round((Number(s)/60000+540)%360-180);
  const name=Object.keys(cameras).find(k=>cameras[k]===preset);
  if(name&&!lat&&!lon&&depth===4)return name as Projection;
  if(!name&&preset!=="orthographicFront")return null;
  const initial=camera(name);
  const x=lat?angle(lat):initial?.x??0,y=lon?-angle(lon):initial?.y??0;
  const custom:Projection=`custom:${y},${x},${depth}`;
  return camera(custom)?custom:null;
}

// docx exposes the serialized XML tree via prepForXml. Update only this
// picture, keeping its generated package relationships and media intact.
type Xml=Record<string,unknown>;
function find(tree:unknown,tag:string):Xml|undefined {
  if(!tree||typeof tree!=="object")return;
  if(Object.hasOwn(tree,tag))return tree as Xml;
  for(const child of Object.values(tree)){
    const found=find(child,tag);
    if(found)return found;
  }
}
export function pictureLine(css:unknown){
  const edge=String(css).match(/(?:^|;)\s*border:\s*([\d.]+)px\s+(solid|double|dashed)\s+(#[a-f0-9]{6}|rgb\([\d, ]+\))/i);
  if(!edge||!(Number(edge[1])>0))return null;
  const color=edge[3].startsWith("#")?edge[3].slice(1):edge[3].match(/\d+/g)?.map(n=>Number(n).toString(16).padStart(2,"0")).join("");
  if(!validKey(color))return null;
  return {width:Math.min(20116800,Math.round(Number(edge[1])*9525)),kind:edge[2],color:color.toUpperCase()};
}
export function formatPicture(tree:unknown,attrs:Xml,original?:Xml){
  const props=find(tree,"pic:spPr")?.["pic:spPr"];
  if(!Array.isArray(props))throw Error("Missing picture properties");
  const rect=sides(attrs.sideCrop);
  if(rect)find(tree,"a:srcRect")!["a:srcRect"]={_attr:rect};
  const shape=attrs.cropShape as Crop;
  if(Object.hasOwn(geometry,shape)){
    const geom=find(props,"a:prstGeom")!;
    geom["a:prstGeom"]=[{_attr:{prst:geometry[shape]}},{"a:avLst":{}}];
  }
  if(validKey(attrs.transparentColor)){
    const fill=find(tree,"a:blip")!;
    const color={_attr:{val:attrs.transparentColor.toUpperCase()}};
    fill["a:blip"]=[fill["a:blip"],{"a:clrChange":[{_attr:{useA:1}},
      {"a:clrFrom":[{"a:srgbClr":color}]},
      {"a:clrTo":[{"a:srgbClr":[color,{"a:alpha":{_attr:{val:0}}}]}]}]}];
  }
  const blip=find(tree,"a:blip")!;
  const effects:Record<string,Xml>={
    "Black and White":{"a:grayscl":{}},
    Brighten:{"a:lum":{_attr:{bright:20000}}},
    Darken:{"a:lum":{_attr:{bright:-20000}}},
    "High Contrast":{"a:lum":{_attr:{contrast:40000}}},
    Soft:{"a:blur":{_attr:{rad:9525,grow:0}}},
  };
  const effect=String(attrs.photoEffect);
  if(Object.hasOwn(effects,effect))blip["a:blip"]=[blip["a:blip"]].flat().concat(effects[effect]);
  if(original)blip["a:blip"]=[blip["a:blip"]].flat().concat(original);
  const line=pictureLine(attrs.extraStyle);
  if(line)props.push({"a:ln":[{_attr:{w:line.width,cmpd:line.kind==="double"?"dbl":"sng"}},
    {"a:solidFill":[{"a:srgbClr":{_attr:{val:line.color}}}]},
    {"a:prstDash":{_attr:{val:line.kind==="dashed"?"dash":"solid"}}}]});
  if(effect==="Shadow")props.push({"a:effectLst":[{"a:outerShdw":[
    {_attr:{blurRad:28575,dist:34344,dir:3378600,rotWithShape:0}},
    {"a:srgbClr":[{_attr:{val:"000000"}},{"a:alpha":{_attr:{val:33000}}}]}]}]});
  const view=camera(attrs.projection);
  if(!view)return;
  const preset=cameras[String(attrs.projection)];
  const rotation=(degrees:number)=>((degrees+360)%360)*60000;
  const cam:Xml[]=[{_attr:{prst:preset||"orthographicFront"}}];
  if(!preset)cam.push({"a:rot":{_attr:{lat:rotation(view.x),lon:rotation(-view.y),rev:0}}});
  props.push({"a:scene3d":[{"a:camera":cam},{"a:lightRig":{_attr:{rig:"threePt",dir:"t"}}}]},
    {"a:sp3d":[{_attr:{extrusionH:view.depth*12700,prstMaterial:"matte"}},
      {"a:extrusionClr":[{"a:srgbClr":{_attr:{val:"38475A"}}}]}]});
}
