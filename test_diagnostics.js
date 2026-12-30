// 结构化诊断候选测试：漏翻/跳过的原因、context、父链
const fs = require("fs");
const domino = require("domino");

global.window = {};
require("./rp-hk-extension/dict.js");
const DICT = global.window.__RP_DICT__;
delete require.cache[require.resolve("./rp-hk-extension/dict.js")];

const html = fs.readFileSync("fixtures/diagnostics.html", "utf8");
const win = domino.createWindow(html);
try {
  Object.defineProperty(win.HTMLElement.prototype, "offsetWidth", { get() { return 100; } });
  Object.defineProperty(win.HTMLElement.prototype, "offsetHeight", { get() { return 20; } });
} catch (e) {}
global.window = win;
global.document = win.document;
global.Node = win.Node;
global.NodeFilter = win.NodeFilter;
global.location = { pathname: "/racecards/187/leopardstown/2026-12-28/936172", search: "", hash: "" };
global.sessionStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
global.MutationObserver = class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} };
win.__RP_DICT__ = DICT;
const localStore = {};
let onChanged = null;
global.chrome = {
  storage: {
    sync: { get(defaults, cb) { cb(Object.assign({}, defaults, { loginToast: false })); } },
    local: {
      get(defaults, cb) {
        const out = {};
        for (const k of Object.keys(defaults || {})) {
          out[k] = Object.prototype.hasOwnProperty.call(localStore, k) ? localStore[k] : defaults[k];
        }
        cb(out);
      },
      set(obj) { Object.assign(localStore, obj); },
      remove(k) { delete localStore[k]; },
    },
    onChanged: { addListener(fn) { onChanged = fn; } },
  },
  runtime: { getURL(p) { return "chrome-extension://fixture/" + p; } },
};
require("./rp-hk-extension/content.js");

setTimeout(() => {
  const list = Array.isArray(localStore.rphkDiagCandidates) ? localStore.rphkDiagCandidates : [];
  const reasons = new Set(list.map((c) => c.reason));
  const checks = [
    [list.length > 0, "diagnostic candidates recorded"],
    [list.every((c) => typeof c.text === "string" && typeof c.reason === "string"), "candidate text/reason fields"],
    [list.every((c) => Array.isArray(c.parents) && c.parents.length >= 1 && c.parents.length <= 3), "candidate has up to 3-level parent chain"],
    [reasons.has("blacklist"), "records blacklist reason"],
    [reasons.has("context-protection"), "records context-protection reason"],
    [reasons.has("type-hint-mismatch"), "records type-hint-mismatch reason"],
    [reasons.has("no-entry"), "records no-entry reason"],
    [reasons.has("skipped:footer"), "records skipped footer"],
    [reasons.has("skipped:search-widget"), "records skipped search widget"],
  ];
  let failed = 0;
  for (const [ok, label] of checks) {
    console.log(ok ? "PASS" : "FAIL", label);
    if (!ok) failed++;
  }
  console.log("reasons:", [...reasons].join(", "));
  process.exit(failed ? 1 : 0);
}, 1300);
