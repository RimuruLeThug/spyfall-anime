// Test statique des thèmes clair/sombre (aucune dépendance).
// Lancer depuis la racine du dépôt :  node tests/theme.test.js   (argument optionnel : chemin du dépôt)
// Sortie : une ligne PASS/FAIL par contrôle, un tableau de contraste, puis "ALL GREEN" (code 0) ou "N check(s) FAILED" (code 1).
const fs = require("fs"), path = require("path");
const repo = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const FILES = ["index.html", "regles.html", "404.html"];
const src = {};
for (const f of FILES) src[f] = fs.readFileSync(path.join(repo, f), "utf8");

let failed = 0;
function check(name, fn) {
  try { fn(); console.log("PASS " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n  " + (e && e.message || e)); }
}
function ok(cond, msg) { if (!cond) throw new Error(msg); }

// ---------- analyse ----------
function stripComments(s) { return s.replace(/\/\*[\s\S]*?\*\//g, ""); }
function matchBrace(s, open) { // index de l'accolade fermante correspondant à s[open]==="{"
  let d = 0;
  for (let i = open; i < s.length; i++) { if (s[i] === "{") d++; else if (s[i] === "}") { d--; if (d === 0) return i; } }
  return -1;
}
function splitDecls(body) { // découpe sur ";" hors parenthèses et guillemets
  const out = []; let cur = "", p = 0, q = null;
  for (const ch of body) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === "(") p++; if (ch === ")") p--;
    if (ch === ";" && p === 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
function parseTokens(body) {
  const m = {};
  for (const d of splitDecls(stripComments(body))) {
    const i = d.indexOf(":"); if (i < 0) continue;
    const k = d.slice(0, i).trim(), v = d.slice(i + 1).trim();
    if (k.startsWith("--")) m[k] = v;
  }
  return m;
}
function lightBlock(html) { // premier :root{...} de la feuille de style
  const style = html.indexOf("<style>");
  const i = html.indexOf(":root{", style);
  const open = html.indexOf("{", i), close = matchBrace(html, open);
  return { start: i, end: close + 1, body: html.slice(open + 1, close) };
}
function darkBlocks(html) {
  const re = /\/\*dark:start\*\/([\s\S]*?)\/\*dark:end\*\//g, out = []; let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

const info = {};
for (const f of FILES) {
  const h = src[f], lb = lightBlock(h), db = darkBlocks(h);
  info[f] = { html: h, light: parseTokens(lb.body), lightRaw: lb, darkRaw: db, dark: db[0] ? parseTokens(db[0]) : {} };
}

// ---------- contrôles structurels par fichier ----------
for (const f of FILES) {
  const I = info[f];
  check(f + " : script de thème dans <head> avant <style>", () => {
    const s = I.html.indexOf("<style>"), t = I.html.indexOf("capsule-theme");
    ok(t > -1, "script 'capsule-theme' absent");
    ok(t < s, "le script 'capsule-theme' doit précéder <style>");
    const sc = I.html.lastIndexOf("<script>", t);
    ok(sc > -1 && sc < t && I.html.indexOf("</script>", t) < s, "le script de thème doit être un <script> inline complet, fermé avant <style>");
    ok(I.html.indexOf("</head>") > s, "<style> doit être dans <head>");
  });
  check(f + " : deux blocs /*dark:start*/…/*dark:end*/ identiques", () => {
    ok(I.darkRaw.length === 2, "attendu 2 blocs sombres, trouvé " + I.darkRaw.length);
    ok(I.darkRaw[0] === I.darkRaw[1], "les deux blocs sombres ne sont pas identiques octet pour octet");
    ok(Object.keys(I.dark).length > 20, "bloc sombre quasi vide");
  });
  check(f + " : chaque jeton sombre est défini dans :root clair", () => {
    const miss = Object.keys(I.dark).filter(k => !(k in I.light));
    ok(!miss.length, "absents du :root clair : " + miss.join(", "));
  });
  check(f + " : color-scheme déclaré dans les deux thèmes", () => {
    ok(/color-scheme:\s*light/.test(I.lightRaw.body), "color-scheme:light absent du :root clair");
    for (const b of I.darkRaw) ok(/color-scheme:\s*dark/.test(b), "color-scheme:dark absent d'un bloc sombre");
  });
  check(f + " : metas theme-color (clair + sombre) et color-scheme", () => {
    const head = I.html.slice(0, I.html.indexOf("<style>"));
    const tc = head.match(/<meta\s+name="theme-color"[^>]*>/g) || [];
    ok(tc.length === 2, "attendu 2 metas theme-color, trouvé " + tc.length);
    ok(tc.some(x => /prefers-color-scheme:\s*light/.test(x)) && tc.some(x => /prefers-color-scheme:\s*dark/.test(x)), "il faut une meta clair et une meta sombre (media)");
    ok(/<meta\s+name="color-scheme"\s+content="[^"]*light[^"]*dark[^"]*"/.test(head) || /<meta\s+name="color-scheme"\s+content="[^"]*dark[^"]*light[^"]*"/.test(head), "meta color-scheme (light dark) absente");
  });
  check(f + " : aucun littéral de couleur hors blocs de jetons", () => {
    let h = I.html;
    // retire les blocs de jetons (clair + sombres), la meta theme-color et le script de thème de <head>
    const lb = I.lightRaw; h = h.slice(0, lb.start) + h.slice(lb.end);
    h = h.replace(/\/\*dark:start\*\/[\s\S]*?\/\*dark:end\*\//g, "");
    h = h.replace(/<meta\s+name="theme-color"[^>]*>/g, "");
    const t = h.indexOf("capsule-theme"), sc = h.lastIndexOf("<script>", t), se = h.indexOf("</script>", t);
    ok(t > -1 && sc > -1 && se > -1, "script de thème introuvable");
    h = h.slice(0, sc) + h.slice(se + 9);
    const bad = [];
    const style = (h.match(/<style>[\s\S]*?<\/style>/g) || []).join("\n");
    const css = stripComments(style).replace(/url\((["']?)\/fonts[^)]*\)/g, "");
    const decls = css.match(/[a-z-]+\s*:[^;{}]*(?=[;}])/g) || []; // déclarations seulement (pas de sélecteurs)
    const NAMED = /(^|[\s,(:])(white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|navy|teal|cyan|magenta|lime|maroon|olive|aqua|fuchsia|gold|brown|ivory|beige|tomato|coral|salmon|crimson)(?=[\s,;)!]|$)/i;
    for (const d of decls) {
      const v = d.slice(d.indexOf(":") + 1);
      if (/^\s*$/.test(v) || /^\s*"/.test(v)) continue;
      if (/#[0-9a-fA-F]{3,8}\b/.test(v) || /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i.test(v) || /%23/.test(v) || NAMED.test(v.replace(/"[^"]*"/g, ""))) bad.push("CSS « " + d.trim().slice(0, 80) + " »");
    }
    // attributs HTML inline (hors <script>/<style>)
    const markup = h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
    const reAttr = /\b(style|fill|stroke|stop-color|flood-color|lighting-color|color|bgcolor)\s*=\s*"([^"]*)"/g; let m;
    while ((m = reAttr.exec(markup))) {
      const v = m[2];
      if (/#[0-9a-fA-F]{3,8}\b/.test(v) || /\b(rgba?|hsla?)\(/i.test(v) || /%23/.test(v) || (m[1] !== "style" && /^(white|black|red|blue|green|yellow|gray|grey)$/i.test(v.trim())) || (m[1] === "style" && NAMED.test(v))) bad.push("attribut " + m[1] + "=\"" + v.slice(0, 60) + "\"");
    }
    // scripts : couleurs écrites dans le JS (chaînes de style, SVG générés)
    const scripts = (h.match(/<script>[\s\S]*?<\/script>/g) || []).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    const metaHex = new Set((I.html.match(/<meta\s+name="theme-color"[^>]*>/g) || []).map(x => (x.match(/content="(#[0-9a-fA-F]{6})"/) || [])[1]).filter(Boolean).map(x => x.toLowerCase()));
    for (const m2 of scripts.match(/["'`][^"'`\n]*(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(|hsla?\()[^"'`\n]*["'`]/g) || []) { if (/^["'`]#[0-9a-fA-F]{6}["'`]$/.test(m2) && metaHex.has(m2.slice(1, -1).toLowerCase())) continue; bad.push("JS « " + m2.slice(0, 80) + " »"); }
    ok(!bad.length, bad.length + " littéral(s) : " + bad.slice(0, 6).join(" ; "));
  });
}

// ---------- bouton de thème ----------
for (const f of ["index.html", "regles.html", "404.html"]) {
  check(f + " : bouton #thm accessible (aria-label « Thème sombre », aria-pressed)", () => {
    const m = src[f].match(/<button[^>]*\bid="thm"[^>]*>/);
    ok(m, "bouton #thm absent");
    ok(/aria-label="Thème sombre"/.test(m[0]), "aria-label=\"Thème sombre\" absent");
    ok(/aria-pressed="(true|false)"/.test(m[0]), "aria-pressed absent");
    ok(/<svg/.test(src[f].slice(m.index, src[f].indexOf("</button>", m.index))), "icône SVG absente");
  });
}

// ---------- cohérence entre fichiers ----------
check("jetons partagés : valeurs claires égales dans les 3 fichiers", () => {
  const diffs = [];
  for (const f of FILES.slice(1)) for (const k of Object.keys(info[f].light)) {
    if (k in info["index.html"].light && info["index.html"].light[k] !== info[f].light[k]) diffs.push(f + " " + k);
  }
  ok(!diffs.length, "valeurs claires divergentes : " + diffs.join(", "));
});
check("jetons partagés : valeurs sombres égales dans les 3 fichiers", () => {
  const a = info["index.html"].dark, diffs = [];
  for (const f of FILES.slice(1)) {
    const b = info[f].dark;
    ok(Object.keys(a).length === Object.keys(b).length, f + " : nombre de jetons sombres différent");
    for (const k of Object.keys(b)) if (a[k] !== b[k]) diffs.push(f + " " + k);
  }
  ok(!diffs.length, "valeurs sombres divergentes : " + diffs.join(", "));
});

// ---------- contraste ----------
const idx = info["index.html"];
function resolver(theme) {
  const t = theme === "dark" ? Object.assign({}, idx.light, idx.dark) : idx.light;
  return function res(name, depth) {
    depth = depth || 0; ok(depth < 12, "boucle var() sur --" + name);
    let v = t["--" + name]; ok(v !== undefined, "jeton --" + name + " introuvable (" + theme + ")");
    const m = v.match(/^var\(--([\w-]+)\)$/); if (m) return res(m[1], depth + 1);
    ok(/^#[0-9a-fA-F]{6}$/.test(v), "--" + name + " n'est pas un hex plein (" + v + ")");
    return v.toLowerCase();
  };
}
const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

const TEXT = [];
for (const fg of ["ink", "muted", "off-ink"]) for (const bg of ["shell", "machine", "plate", "raise"]) TEXT.push([fg, bg]);
TEXT.push(["paper-ink", "paper"], ["paper-muted", "paper"], ["on-brand", "brand"]);
for (const bg of ["shell", "machine", "paper", "brand-soft"]) TEXT.push(["brand-ink", bg]);
TEXT.push(["danger", "shell"], ["ink", "seam-hi"], ["toast-ink", "toast-bg"], ["knob-mark", "knob"], ["on-danger", "danger"]);
const UI = [["brand", "shell"], ["brand", "machine"], ["plate-line", "paper"], ["edge", "machine"], ["edge", "shell"], ["stripe-a", "shell"]];
for (const c of ["lieu", "objet", "groupe", "perso", "champion", "people"]) for (const bg of ["shell", "machine", "paper"]) UI.push([c, bg]);
for (const bg of ["shell", "machine", "paper", "plate", "raise", "brand-soft"]) UI.push(["brand-ink", bg, "focus"]);

// Le thème clair est figé par contrat (« la clarté doit rester exactement comme avant ») : ses écarts historiques
// sont signalés « INFO » sans faire échouer le test. Toute paire non listée ici échoue dans les deux thèmes.
const LIGHT_LEGACY = new Set(["objet|shell", "objet|machine", "objet|paper", "people|shell", "people|machine", "people|paper", "lieu|shell", "lieu|machine", "lieu|paper", "perso|shell", "perso|machine", "perso|paper", "champion|paper", "groupe|paper", "groupe|machine", "edge|shell", "edge|machine"]);
const rows = []; let contrastFails = 0;
for (const theme of ["light", "dark"]) {
  const R = resolver(theme);
  const run = (list, min, kind) => {
    for (const [fg, bg, tag] of list) {
      const a = R(fg), b = R(bg), r = ratio(a, b);
      let st = r >= min ? "ok" : "FAIL";
      if (st === "FAIL" && theme === "light" && LIGHT_LEGACY.has(fg + "|" + bg)) st = "INFO";
      if (st === "FAIL") contrastFails++;
      rows.push([theme, (tag || kind), fg + " sur " + bg, a + " / " + b, r.toFixed(2), ">=" + min, st]);
    }
  };
  run(TEXT, 4.5, "texte");
  run(UI, 3, "UI");
}
console.log("\nContraste (index.html, valeurs finales, var() résolus)");
const hdr = ["thème", "type", "paire", "couleurs", "ratio", "seuil", "état"];
const w = hdr.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
const line = r => r.map((c, i) => String(c).padEnd(w[i])).join("  ");
console.log(line(hdr)); console.log(w.map(n => "-".repeat(n)).join("  "));
for (const r of rows) console.log(line(r));
console.log("");
check("contraste WCAG AA : texte >= 4.5:1, éléments d'interface et focus >= 3:1 (clair et sombre)", () => {
  ok(contrastFails === 0, contrastFails + " paire(s) sous le seuil (voir tableau, lignes FAIL)");
});
const infoN = rows.filter(r => r[6] === "INFO").length;
if (infoN) console.log("(" + infoN + " écart(s) INFO dans le thème clair : valeurs historiques figées volontairement)");

if (failed) { console.log("\n" + failed + " check(s) FAILED"); process.exit(1); }
console.log("\nALL GREEN");
