import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { build } from "vite";

const project=process.cwd();
const base=resolve(tmpdir());
const test=mkdtempSync(join(base,"aksaradoc-test-"));
const npm=(cwd,...args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{cwd,encoding:"utf8"});
const manifest=JSON.parse(readFileSync("package.json","utf8"));
try {
  const report=JSON.parse(npm(project,"pack","--ignore-scripts","--json","--pack-destination",test,"--cache",join(test,"cache")));
  const packed=Array.isArray(report)?report[0]:report[manifest.name]??report;
  assert(packed.files.every(f=>/^(dist\/(lib|browser)\/|types\/|README.md|package.json|LICENSE)/.test(f.path)), "Unexpected files in package");
  writeFileSync(join(test,"package.json"),JSON.stringify({name:"editor-consumer",private:true,type:"module"}));
  npm(test,"install","--ignore-scripts","--no-audit","--no-fund","--prefer-offline",
    "./"+packed.filename,...["react","react-dom","lucide-react","@types/react","@types/react-dom"].map(p=>p+"@"+manifest.devDependencies[p].replace("^","")));
  writeFileSync(join(test,"consumer.tsx"),`
    import {AksaraDoc, type AksaraDocRef, type SavedDocument} from "@desainkode/aksaradoc";
    const save=(doc:SavedDocument)=>doc.title.trim();
    import {createRef} from "react";
    const ref=createRef<AksaraDocRef>();
    const view=<AksaraDoc ref={ref} features={{sourceCode:true}} template={{enabled:true}} onReady={api=>api.insertPlaceholder("name")} style={{height:"80vh"}} documentTitle="Draft" onSave={({json})=>save(json)}
      defaultContent="<p>Test</p>" onChange={({html,json})=>console.log(html,json.content?.length)} />;
  `);
  execFileSync(process.execPath,[join(project,"node_modules/typescript/bin/tsc"),"--strict","--noEmit",
    "--target","ES2022","--module","ESNext","--moduleResolution","bundler","--jsx","react-jsx","consumer.tsx"],
    {cwd:test,stdio:"inherit"});
  const smoke=`
    import assert from "node:assert/strict";
    import { createRequire } from "node:module";
    import React from "react";
    import { renderToString } from "react-dom/server";
    import { AksaraDoc } from "@desainkode/aksaradoc";
    const require = createRequire(import.meta.url);
    assert.equal(typeof require("@desainkode/aksaradoc").AksaraDoc, "function");
    assert.match(renderToString(React.createElement(AksaraDoc,{initialTitle:"SSR test"})),/SSR test/);
    assert.ok(require.resolve("@desainkode/aksaradoc/style.css"));
    assert.ok(require.resolve("@desainkode/aksaradoc/standalone.js"));
  `;
  execFileSync(process.execPath,["--input-type=module","-e",smoke],{cwd:test,stdio:"inherit"});
  writeFileSync(join(test,"index.html"),'<meta charset="utf-8"><h1>Host application</h1><div id="editor"></div><output id="result"></output><script type="module" src="./app.js"></script>');
  writeFileSync(join(test,"app.js"),`
    import React from "react";
    import {createRoot} from "react-dom/client";
    import {AksaraDoc} from "@desainkode/aksaradoc";
    import "@desainkode/aksaradoc/style.css";
    createRoot(document.getElementById("editor")).render(React.createElement(AksaraDoc,{
      initialTitle:"Consumer test",initialContent:"<p>Dokumen React</p>",height:500,
      onSave:({json})=>document.getElementById("result").textContent=json.title+" | "+json.content[0].content[0].text
    }));
  `);
  await build({configFile:false,root:test,base:"./",logLevel:"error",build:{outDir:join(project,"dist/verification"),emptyOutDir:false}});
  copyFileSync(join(test,packed.filename),join(project,"dist/verification",packed.filename));
  console.log("OK: installed tarball, TypeScript consumer, ESM, CommonJS, server render, CSS, standalone entry, React production build");
} finally {
  if(dirname(test)===base && test.startsWith(join(base,"aksaradoc-test-"))) rmSync(test,{recursive:true,force:true});
}


