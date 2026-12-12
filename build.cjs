const fs = require("fs"),
  es = require("esbuild");
let js = es.buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  write: false,
  minify: true,
  legalComments: "none",
}).outputFiles[0].text;
fs.writeFileSync(
  "Ringworld.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace("/*APP*/", () => js)
    .replace("/*LICENSE*/", () =>
      fs.readFileSync("node_modules/three/LICENSE", "utf8"),
    ),
);
fs.mkdirSync("docs", { recursive: true });
fs.copyFileSync("Ringworld.html", "docs/index.html");
fs.writeFileSync("docs/.nojekyll", "");
