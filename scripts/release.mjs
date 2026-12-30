import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {zipSync,unzipSync,strToU8} from "fflate";

const {name,version}=JSON.parse(readFileSync("package.json","utf8"));
assert.match(version,/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i);
const out=join("releases",version);
mkdirSync(out,{recursive:true});
const tar=name.replace(/^@/,"").replace("/","-")+"-"+version+".tgz";
const paths=["standalone.html","browser/aksaradoc.css","browser/aksaradoc.global.js","browser/THIRD_PARTY_NOTICES.md"];
const web=Object.fromEntries(paths.map(path=>[path,readFileSync(join("dist",path))]));
const benchmark=execFileSync(process.execPath,["--experimental-strip-types","scripts/benchmark.mjs"],{encoding:"utf8"});
console.log(benchmark);
assert.equal(JSON.parse(benchmark).words,87300);
const files={
  [tar]:readFileSync(join("dist/verification",tar)),
  ["aksaradoc-standalone-"+version+".zip"]:zipSync(web),
  "benchmark.json":strToU8(benchmark),
  "README.md":readFileSync("README.md"),
  "CHANGELOG.md":readFileSync("CHANGELOG.md"),
};
const full={...web,[tar]:files[tar],"README.md":files["README.md"],"CHANGELOG.md":files["CHANGELOG.md"],
  "benchmark.json":files["benchmark.json"],"examples/penerima.xlsx":readFileSync("scripts/fixtures/recipients.xlsx")};
files["aksaradoc-"+version+".zip"]=zipSync(full);
const checks=[];
for(const [filename,bytes] of Object.entries(files)) {
  const path=join(out,filename);
  writeFileSync(path,bytes);
  const saved=readFileSync(path);
  assert.ok(saved.equals(bytes));
  if(filename.endsWith(".zip")){
    const archive=unzipSync(saved);
    const expected=filename.includes("standalone")?web:full;
    assert.deepEqual(Object.keys(archive).sort(),Object.keys(expected).sort());
    for(const key of Object.keys(expected)) assert.ok(Buffer.from(archive[key]).equals(expected[key]));
  }
  checks.push(createHash("sha256").update(saved).digest("hex")+"  "+filename);
}
writeFileSync(join(out,"SHA256SUMS.txt"),checks.join("\n")+"\n");
console.log("Verified release files in",out);
