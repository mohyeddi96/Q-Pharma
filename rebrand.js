// node rebrand.js --dry   (يعرض فقط ما سيتغير)
// node rebrand.js         (ينفّذ التغيير ويحفظ نسخة .bak لكل ملف)
const fs = require("fs"), path = require("path");
const dry = process.argv.includes("--dry");
const EXT = [".js", ".html", ".css", ".json", ".md"];
const RULES = [
  [/nexa-pharmacy-desktop/g, "q-pharma"],
  [/NEXA|Nexa/g, "Q-Pharma"],
  [/nexa/g, "qpharma"],
];
let total = 0;
for (const f of fs.readdirSync(".")) {
  if (!EXT.includes(path.extname(f)) || f === "rebrand.js") continue;
  const src = fs.readFileSync(f, "utf8");
  let out = src, n = 0;
  for (const [re, to] of RULES) out = out.replace(re, () => (n++, to));
  if (!n) continue;
  total += n;
  console.log(`${f}: ${n} استبدال`);
  if (dry) {
    for (const m of src.matchAll(/.{0,40}nexa.{0,40}/gi)) console.log("   …" + m[0].replace(/\n/g, " "));
  } else {
    fs.writeFileSync(f + ".bak", src);
    fs.writeFileSync(f, out);
  }
}
console.log("المجموع:", total);
