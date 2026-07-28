import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import postcss from "postcss";
import { build, normalizePath } from "vite";
import config from "../postcss.config.cjs";

// The three targets share a single stylesheet. Keep the compiled result in
// memory for this invocation only so source changes always trigger a fresh scan.
process.env.NODE_ENV ??= "production";
const entry = normalizePath(resolve("src/index.css"));
const result = await postcss(config.plugins).process(await readFile(entry, "utf8"), {
  from: entry, map: false,
});
for (const warning of result.warnings()) console.warn(warning.toString());

for (const mode of process.argv.slice(2)) {
  await build({
    mode,
    css: { postcss: { plugins: [] } },
    plugins: [{
      name: "aksaradoc-shared-css",
      enforce: "pre",
      load(id) {
        if (normalizePath(id) === entry) return result.css;
      },
    }],
  });
}
