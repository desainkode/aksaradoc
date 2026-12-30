import { useState } from "react";

const theme = ["ffffff","111827","e7e6e6","44546a","185abd","ed7d31","a5a5a5","ffc000","5b9bd5","70ad47",
  "fafafa","d6d6d6","f7f6f5","d6dce5","dae8fc","fce4d6","ededed","fff2cc","deebf7","e2f0d9",
  "e0e0e0","595959","aeabab","8497b1","4472c4","f4b183","bfbfbf","ffd966","9dc3e6","a9d18e",
  "bfbfbe","262626","757171","222a35","17365d","843c0c","525252","806000","1f4e78","375623",
  "f2f2f2","808080","d6dce4","adb9ca","b4c7e7","f8cbad","dbdbdb","ffe699","bdd7ee","c6e0b4",
  "d9d9d9","404040","8497b0","333f50","2f5597","c65911","7b7b7b","bf9000","2e75b6","548235"];
const standard = ["c00000","ff0000","ffc000","ffff00","92d050","00b050","00b0f0","0070c0","002060","7030a0"];
const additional = ["ff99cc","ff00ff","800080","800000","808000","008080","00ffff","008000","0000ff","000000"];

function luminance(hex: string) {
  return [0,2,4].reduce((sum, offset, index) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return sum + [0.2126,0.7152,0.0722][index] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  }, 0);
}

export function Palette({ choose, light, more = "More Colors…" }: {
  choose: (color: string) => void; light?: boolean; more?: string;
}) {
  const [contrast, setContrast] = useState(false);
  return <>
    {Object.entries({ "Theme Colors": theme, "Standard Colors": standard, "Additional Colors": additional })
      .map(([name, colors]) => <div key={name}>
        <h4>{name}</h4>
        <div className="swatches">
          {colors.map(hex => {
            const lum = luminance(hex) + .05;
            if (contrast && (light ? lum / .05 : 1.05 / lum) < 4.5) return null;
            return <button type="button" key={hex} title={"#" + hex} aria-label={"#" + hex}
              style={{ background: "#" + hex }} onClick={() => choose("#" + hex)} />;
          })}
        </div>
      </div>)}
    <label>{more}<input type="color" onChange={e => choose(e.target.value)} /></label>
    <label><input type="checkbox" checked={contrast} onChange={e => setContrast(e.target.checked)} />High-contrast only</label>
  </>;
}
