/** @type {import('tailwindcss').Config} */
module.exports = {
  corePlugins: { preflight:false },
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "var(--ad-border)",
        input: "#e1dfdd",
        ring: "#185abd",
        background: "#f3f2f1",
        foreground: "#201f1e",
        primary: "var(--ad-accent)",
        "primary-hover": "var(--ad-accent-hover)",
        ribbon: "var(--ad-ribbon-bg)",
        "ribbon-border": "#d2d0ce",
        paper: "#ffffff",
        "paper-shadow": "0 2px 6px rgba(0, 0, 0, 0.12)",
        status: "var(--ad-status-bg)",
        "status-border": "#d2d0ce",
        "text-main": "#201f1e",
        "text-secondary": "var(--ad-text-secondary)",
        "title-bar": "#185abd",
        "tab-bar": "#185abd",
      },
    },
  },
  plugins: [],
}
