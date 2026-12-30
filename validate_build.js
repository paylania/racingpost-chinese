// 构建后自动校验：广告选择器合法性、terms 与专名冲突、同名马/骑师/练马师数量
// 用法：node validate_build.js（hkjc2026_build.py 末尾会自动调用）
const fs = require("fs");
const path = require("path");
const domino = require("domino");

const root = __dirname;
const content = fs.readFileSync(path.join(root, "rp-hk-extension", "content.js"), "utf8");
const dictPath = fs.existsSync(path.join(root, "rp-hk-extension", "dict_full.json"))
  ? path.join(root, "rp-hk-extension", "dict_full.json")
  : path.join(root, "hkjc_all", "dictionary.json");
const dict = JSON.parse(fs.readFileSync(dictPath, "utf8"));
const errors = [];

// ---- CSS selectors ----
const m = content.match(/const AD_CSS = `([\s\S]*?)`;/);
if (!m) {
  errors.push("未找到 AD_CSS");
} else {
  const css = m[1];
  const sel = css.slice(0, css.indexOf("{"));
  if (!sel) errors.push("AD_CSS 没有 selector 列表");
  const doc = domino.createWindow("<html><body></body></html>").document;
  try {
    doc.querySelectorAll(sel);
    console.log("PASS AD_SELECTOR syntax (" + sel.length + " chars)");
  } catch (e) {
    errors.push("AD_SELECTOR 语法错误: " + e.message);
  }
}
const rm = content.match(/const REMOVED_AD_RULES = \[([\s\S]*?)\];/);
if (rm) {
  let rules = [];
  try {
    rules = new Function("return [" + rm[1] + "];")();
  } catch (e) {
    errors.push("REMOVED_AD_RULES 数组解析失败: " + e.message);
  }
  const doc = domino.createWindow("<html><body></body></html>").document;
  for (const r of rules) {
    try { doc.querySelectorAll(r); } catch (e) { errors.push("已移除规则语法错误 " + r + ": " + e.message); }
  }
  console.log("PASS REMOVED_AD_RULES syntax (" + rules.length + " rules)");
}

// ---- terms 与专名冲突 ----
const terms = Object.keys((dict.terms && dict.terms.term) || {});
const termConflicts = [];
for (const term of terms) {
  const k = term.toLowerCase();
  for (const [groupName, group] of Object.entries(dict)) {
    if (groupName === "meta" || groupName === "terms" || !group || typeof group !== "object") continue;
    for (const [type, map] of Object.entries(group)) {
      if (!map || typeof map !== "object") continue;
      for (const name of Object.keys(map)) {
        if (name.toLowerCase() === k) termConflicts.push({ term, groupName, type, name });
      }
    }
  }
}
if (termConflicts.length) {
  console.error("FAIL terms 与专名冲突:", JSON.stringify(termConflicts, null, 2));
  errors.push(termConflicts.length + " 个 terms 与专名冲突");
} else {
  console.log("PASS terms 与专名无精确冲突 (" + terms.length + " terms)");
}

// ---- 同名马/骑师/练马师 ----
const hkjc = dict.hkjc || {};
const names = { horse: new Map(), jockey: new Map(), trainer: new Map() };
for (const type of Object.keys(names)) {
  for (const en of Object.keys(hkjc[type] || {})) names[type].set(en.toLowerCase(), en);
}
function overlap(a, b) {
  const out = [];
  for (const k of names[a].keys()) if (names[b].has(k)) out.push(names[a].get(k));
  return out;
}
const hj = overlap("horse", "jockey");
const ht = overlap("horse", "trainer");
const jt = overlap("jockey", "trainer");
console.log(`INFO same-name overlaps: horse/jockey=${hj.length}, horse/trainer=${ht.length}, jockey/trainer=${jt.length}`);
if (ht.length) console.log("  horse/trainer:", ht.join(" | "));
if (hj.length) console.log("  horse/jockey:", hj.join(" | "));

if (errors.length) {
  console.error("\nBUILD VALIDATION FAILED:");
  for (const e of errors) console.error(" -", e);
  process.exit(1);
}
console.log("BUILD VALIDATION OK");
