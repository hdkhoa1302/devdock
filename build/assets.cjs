const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "..", "assets");
const icons = JSON.parse(
  fs
    .readFileSync(path.join(dir, "icons.js"), "utf8")
    .replace(/^window.icons=/, ""),
);
for (const key of Object.keys(icons))
  icons[key] = fs
    .readFileSync("node_modules/lucide-static/icons/" + key + ".svg", "utf8")
    .split("-->")
    .pop()
    .trim();
fs.writeFileSync(
  path.join(dir, "icons.js"),
  "window.icons=" + JSON.stringify(icons),
);
for (const [file, out] of [
  ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", "inter"],
  [
    "@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2",
    "viet",
  ],
  [
    "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
    "mono",
  ],
])
  fs.copyFileSync("node_modules/" + file, path.join(dir, out + ".woff2"));
require("esbuild").buildSync({
  entryPoints: ["build/vendor.js"],
  bundle: true,
  minify: true,
  outfile: path.join(dir, "vendor.js"),
});
