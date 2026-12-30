// 子选项测试：打开页面时未登录也提示
global.window = {};
require("./rp-hk-extension/dict.js");

global.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
global.NodeFilter = { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 };
const created = [];
const localStore = {};
global.sessionStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
global.document = {
  body: {
    nodeType: 1, tagName: "BODY", className: "", textContent: "LOG IN", title: "",
    parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {},
    appendChild(el) { created.push(el); },
    querySelectorAll: () => [],
  },
  createTreeWalker() { return { nextNode: () => null }; },
  getElementById(id) { return created.find((e) => e.id === id) || null; },
  createElement() {
    return {
      id: "", className: "", textContent: "", children: [], style: { cssText: "" },
      setAttribute() {}, addEventListener() {}, appendChild(c) { this.children.push(c); },
      remove() { const i = created.indexOf(this); if (i >= 0) created.splice(i, 1); },
      isConnected: true,
    };
  },
  querySelectorAll(sel) {
    if (sel === "a, button, [role='button']") {
      return [{ textContent: "LOG IN", offsetWidth: 100, offsetHeight: 20, getClientRects: () => [1] }];
    }
    return [];
  },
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
    sync: {
      get(defaults, cb) { cb(Object.assign({}, defaults, { loginAlways: true })); },
    },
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
    onChanged: { addListener() {} },
  },
};

require("./rp-hk-extension/content.js");

setTimeout(() => {
  const toast = created.find((e) => e.id === "rphk-logout-toast");
  const msg = toast && toast.children.map((c) => c.textContent).join(" | ");
  console.log(msg && msg.includes("当前未登录 Racing Post") ? "PASS" : "FAIL", "loginAlways shows not-logged-in toast =>", msg || "none");
  console.log(localStore.rphkWasLoggedIn === "0" ? "PASS" : "FAIL", "logged-out stored =>", localStore.rphkWasLoggedIn);
}, 300);
