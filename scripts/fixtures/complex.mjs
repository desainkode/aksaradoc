import {fixtures} from "./fidelity.mjs";
export const markers=Array.from({length:84},(_,i)=>"row"+String(i).padStart(3,"0"));
export const words=Array.from({length:620},(_,i)=>"word"+String(i).padStart(3,"0"));
export const cases={
  spans:'<table style="table-layout:fixed;width:100%"><caption>Totals</caption><colgroup><col style="width:30%"><col style="width:5%"><col style="width:65%"></colgroup><thead><tr><th colspan="2">Heading</th><th>Value</th></tr></thead><tbody>'+
    markers.map((m,i)=>'<tr>'+(i===0?'<td colspan="2" rowspan="84">Region</td>':'')+'<td>'+m+'</td></tr>').join("")+'</tbody></table>',
  mixed:'<table><thead><tr><th>Heading</th><th>Value</th></tr></thead><tbody><tr><td><p>'+words.slice(0,310).join(" ")+'</p><ul><li>ListItem</li></ul>'+
    '<table><tbody><tr><td>NestedValue</td></tr></tbody></table>'+fixtures.image+'<p>'+words.slice(310).join(" ")+'</p></td><td>Region</td></tr></tbody></table>',
};
