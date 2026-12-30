// Scope Tailwind's reset, utilities and component styles to the editor and its portals.
const scope = {
  postcssPlugin: "aksaradoc-scope",
  OnceExit(root) {
    root.walkRules(rule => {
      if (rule.parent.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
      rule.selectors = rule.selectors.map(selector => {
        if (["html", "body", ":host", ":root"].includes(selector)) return ".aksaradoc-root";
        if (/^\.aksaradoc-root\b/.test(selector)) return selector;
        return ":where(.aksaradoc-root) " + selector;
      });
    });
  },
};
module.exports = { plugins: [require("tailwindcss"),require("autoprefixer"),scope] };

