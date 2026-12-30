// 掉登录提醒测试：模拟右上角从 MY ACCOUNT 变成 LOG IN
global.window = {};
require("./rp-hk-extension/dict.js");

global.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
global.NodeFilter = { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 };

const state = { account: "MY ACCOUNT" };
const created = [];
const sessionMap = {};
const localStore = {};
global.sessionStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(sessionMap, k) ? sessionMap[k] : null; },
  setItem(k, v) { sessionMap[k] = String(v); },
};
global.document = {
  body: {
    nodeType: 1, tagName: "BODY", className: "", textContent: "MY ACCOUNT", title: "",
    parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {},
    appendChild(el) { created.push(el); },
    querySelectorAll: () => [],
  },
  createTreeWalker() { return { nextNode: () => null }; },
  getElementById(id) { return created.find((e) => e.id === id) || null; },
  createElement() {
    const el = {
      id: "", className: "", textContent: "", children: [], style: { cssText: "" },
      setAttribute() {}, addEventListener() {}, appendChild(c) { this.children.push(c); },
      remove() { const i = created.indexOf(this); if (i >= 0) created.splice(i, 1); },
      isConnected: true,
    };
    return el;
  },
  querySelectorAll(sel) {
    if (sel === "a, button, [role='button']") {
      return [{ textContent: state.account, offsetWidth: 100, offsetHeight: 20, getClientRects: () => [1] }];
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
    sync: { get(defaults, cb) { cb(defaults); } },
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

const loginStored = localStore.rphkWasLoggedIn;
console.log(loginStored === "1" ? "PASS" : "FAIL", "initial logged-in stored =>", loginStored);

// 模拟掉登录
state.account = "LOG IN";
global.document.body.textContent = "LOG IN";

setTimeout(() => {
  global.__obs.cb([{ type: "childList", addedNodes: [] }]);
  setTimeout(() => {
    const toast = created.find((e) => e.id === "rphk-logout-toast");
    console.log(toast ? "PASS" : "FAIL", "logout toast shown =>", toast ? JSON.stringify(toast.children.map((c) => c.textContent)) : "none");
    console.log(localStore.rphkWasLoggedIn === "0" ? "PASS" : "FAIL", "logged-out stored =>", localStore.rphkWasLoggedIn);
  }, 300);
}, 3400);
