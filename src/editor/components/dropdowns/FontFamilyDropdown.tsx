import { useState } from "react";
import { Menu } from "./Controls";

const families = ["Arial", "Calibri", "Cambria", "Consolas", "Courier New", "Garamond", "Georgia",
  "Helvetica", "Segoe UI", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana"];

export function FontFamilyDropdown({ value, choose }: { value: string; choose: (name: string) => void }) {
  const [recent, setRecent] = useState<string[]>([]);
  function options(names: string[]) {
    return names.map(name => <button key={name} type="button" style={{ fontFamily: name }}
      onClick={() => {
        setRecent([name, ...recent.filter(item => item !== name)].slice(0, 4));
        choose(name);
      }}>{name}</button>);
  }
  return <Menu label="Font Family" icon={<span className="truncate text-left w-28">{value}</span>}>
    <h4>Theme Fonts</h4>{options(["Calibri", "Cambria"])}
    {recent.length > 0 && <><h4>Recently Used Fonts</h4>{options(recent)}</>}
    <h4>All Fonts</h4>{options(families)}
  </Menu>;
}
