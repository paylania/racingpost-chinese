// 只加载小术语包（dict_terms.js）+ 完整词典不走 content_scripts 时的启动检查
global.window = {};
require("./rp-hk-extension/dict_terms.js");

global.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
global.NodeFilter = { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 };
global.sessionStorage = { getItem() { return null; }, setItem() {} };
global.document = {
  body: {
    nodeType: 1, tagName: "BODY", className: "", textContent: "", title: "",
    parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {},
    appendChild(el) { this._last = el; },
    querySelectorAll: () => [],
  },
  createTreeWalker() { return { nextNode: () => null }; },
  getElementById() { return null; },
  createElement() {
    return {
      id: "", className: "", textContent: "", style: { cssText: "" },
      setAttribute() {}, addEventListener() {}, appendChild() {}, remove() {},
      isConnected: true,
    };
  },
  querySelectorAll: () => [],
  head: { appendChild() {} },
  documentElement: { appendChild() {} },
};
global.MutationObserver = class {
  constructor(cb) { this.cb = cb; global.__obs = this; }
  observe() {}
  disconnect() {}
};
global.chrome = {
  storage: {
    sync: { get(defaults, cb) { cb(defaults); } },
    local: { set() {} },
    onChanged: { addListener() {} },
  },
  runtime: { getURL(p) { return "chrome-extension://test/" + p; } },
};

require("./rp-hk-extension/content.js");

function mkNode(text) {
  const parent = {
    nodeType: 1, tagName: "DIV", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, closest: () => null,
    removeAttribute() {},
  };
  return { nodeType: 3, nodeValue: text, parentElement: parent };
}
const n = mkNode("Racecards");
setTimeout(() => {
  global.__obs.cb([{ type: "childList", addedNodes: [n] }]);
  setTimeout(() => {
    console.log(n.nodeValue === "排位表" ? "PASS" : "FAIL", "terms-only start + nav term =>", JSON.stringify(n.nodeValue));
  }, 300);
}, 400);
