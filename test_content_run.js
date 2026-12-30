// 用最小 DOM 桩运行 content.js，验证核心替换流程
global.window = {};
require("./rp-hk-extension/dict.js");

function mkNode(text, ctxText) {
  const parent = {
    nodeType: 1, tagName: "DIV", className: "", textContent: ctxText != null ? ctxText : text,
    title: "", parentElement: null, isContentEditable: false, closest: () => null,
    removeAttribute() {},
  };
  return { nodeType: 3, nodeValue: text, parentElement: parent };
}

global.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
global.NodeFilter = { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 };
const fakeInput = {
  nodeType: 1, tagName: "INPUT", textContent: "",
  _ph: "Search horses, jockeys and trainers ...",
  getAttribute(n) { return n === "placeholder" ? this._ph : null; },
  setAttribute(n, v) { if (n === "placeholder") this._ph = v; },
  querySelectorAll() { return []; },
};
global.document = {
  body: { nodeType: 1, tagName: "BODY", className: "", textContent: "", title: "", parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {}, querySelectorAll: () => [fakeInput] },
  createTreeWalker() { return { nextNode: () => null }; },
  getElementById() { return null; },
  createElement() { return { id: "", textContent: "", remove() {}, appendChild() {} }; },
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
    onChanged: { addListener(fn) { global.__onChanged = fn; } },
  },
};

require("./rp-hk-extension/content.js");

const cases = [
  ["J: A P O'Brien", null, "J: 岳伯仁"],
  ["07:00 22 June 2025", null, "07:00 22 June 2025"],
  ["(18May17 b g)", null, "(18May17 枣色阉马)"],
  ["Sex: Gelding", null, "性别: 阉马"],
  ["Class 4", null, "Class 4"],
  ["QIPCO King George VI And Queen Elizabeth Stakes (Group 1)", null, "英皇锦标 (一级赛)"],
  ["Qatar Prix de l'Arc de Triomphe (Group 1)", null, "凯旋门大赛 (一级赛)"],
  ["Coral-Eclipse Stakes (Group 1)", null, "日蚀大赛 (一级赛)"],
  ["Prix de Diane Longines (Group 1)", null, "法国橡树大赛 (一级赛)"],
  ["QIPCO British Champions Sprint Stakes (Group 1)", null, "英国冠军短途锦标 (一级赛)"],
  ["Queen Elizabeth II Stakes Sponsored By QIPCO (Group 1)", null, "女皇伊利沙伯二世锦标 (一级赛)"],
  ["Ryanair Chase (Grade 1)", null, "Ryanair Chase (一级赛)"],
  ["Supreme Novices' Hurdle (Grade 1)", null, "Supreme Novices' Hurdle (一级赛)"],
  ["Bet365 Handicap (Class 2)", null, "Bet365 Handicap (Class 2)"],
  ["(Group 1)", null, "(一级赛)"],
  ["(Listed Race)", null, "(表列赛)"],
  ["Licence", null, "Licence"],
  ["Licence: Flat", null, "Licence: 平地"],
  ["Class", null, "Class"],
  ["(Class", null, "(Class"],
  ["Flat Tapeta, Class 4", null, "Flat Tapeta, Class 4"],
  ["Today's racecards, tips, form and betting for every racecourse in the UK and Ireland, and for the biggest racing fixtures in the international calendar.", null, "今日英国及爱尔兰各马场的排位表、贴士、近绩与投注，以及国际赛历中最重大赛事的资讯。"],
  ["Today's tips", null, "Today's tips"],
  ["Today", null, "今天"],
  ["Breeders' Cup Classic (Grade 1)", null, "育马者杯经典大赛 (一级赛)"],
  ["Racecards", null, "排位表"],
  ["Results", null, "赛果"],
  ["News", null, "新闻"],
  ["Stable Tours", null, "马房巡礼"],
  ["Racing Tips", null, "赛马贴士"],
  ["Bloodstock", null, "血统"],
  ["Sport Tips", null, "体育贴士"],
  ["Casino", null, "娱乐场"],
  ["Greyhounds", null, "赛狗"],
  ["Statistics", null, "统计"],
  ["RP Recommends", null, "RP 推荐"],
  ["More", null, "更多"],
  ["Today's Racing", null, "Today's Racing"],
  ["DIGITAL NEWSPAPER", null, "电子报"],
  ["HORSE TRACKER", null, "马匹追踪"],
  ["MY BOOKMAKERS", null, "我的博彩公司"],
  ["SUBSCRIBE", null, "订阅"],
  ["LOG IN", null, "登录"],
  ["Dubai World Cup (Group 1)", null, "杜拜世界杯 (一级赛)"],
  ["Ascot Gold Cup (Group 1)", null, "雅士谷金杯 (一级赛)"],
  ["Grand National (Grade 3)", null, "英国国家大赛 (三级赛)"],
  ["Cheltenham Gold Cup (Grade 1)", null, "卓定咸金杯 (一级赛)"],
  ["GOOD TO SOFT (Chs 5.2, Hdl 5.6) (Mostly cloudy)", null, "GOOD TO SOFT (Chs 5.2, Hdl 5.6) (Mostly cloudy)"],
  ["Salvator Mundi", "Salvator Mundi FR 21 t", "Salvator Mundi"],
  ["Salvator Mundi", "Salvator Mundi (SAF)", "沙尔瓦多"],
  ["Jamie Moore & Josh Moore", null, "Jamie Moore & Josh Moore"],
  ["B & J Hayes", null, "比安希斯、威希斯及詹希斯"],
  ["Craig A Williams", null, "韦纪力"],
  ["Owner: Someone", null, "Owner: Someone"],
  ["02:22", null, "02:22"],
  ["Horse Racing Tips", null, "赛马贴士"],
  ["Today's racecards", null, "今日排位表"],
  ["Upcoming races", null, "即将开赛"],
  ["All races", null, "全部赛事"],
  ["Going and non-runners", null, "场地状况与退出马匹"],
  ["Runners Index", null, "出赛马匹索引"],
  ["Expand All", null, "全部展开"],
  ["Show all racecards for this meeting on one page", null, "一页显示本场全部排位表"],
  ["Stable Tours Entries+", null, "马房巡礼 参赛马匹+"],
  ["Racing Tips", null, "赛马贴士"],
  ["RACE CONDITIONS", null, "赛事条件"],
  ["Jumps | 8 races", null, "跳跳 | 8 races"],
  ["Flat | 9 races", null, "平地 | 9 races"],
  ["Rock My Way", null, "Rock My Way"],
  ["Exit", null, "Exit"],
  ["Next", null, "Next"],
  ["Previous", null, "Previous"],
  ["Live", null, "Live"],
  ["Skip", null, "Skip"],
  ["Rock My Way (IRE)", null, "Rock My Way (IRE)"],
  ["My Way", null, "走我路"],
  ["Lord My Way", null, "我走我路"],
  ["Golden Sixty (IRE)", null, "金鎗六十 (IRE)"],
  ["Golden Sixty IRE", null, "金鎗六十 IRE"],
  ["J: Golden Sixty", null, "J: 金鎗六十"],
  ["Winner Golden Sixty", null, "Winner Golden Sixty"],
];

function mkNodeInLink(text, testid, href, inNav) {
  function closestFor(sel) {
    if (sel === "a[href]" || sel === "a") return anchor;
    if (inNav && sel.includes("MainNavigation")) return {};
    return null;
  }
  const anchor = {
    nodeType: 1, tagName: "A", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, closest: closestFor,
    getAttribute(n) { return n === "data-testid" ? testid : n === "href" ? href : null; },
    removeAttribute() {},
  };
  const span = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: anchor, isContentEditable: false, closest: closestFor,
    getAttribute() { return null; }, removeAttribute() {},
  };
  return { nodeType: 3, nodeValue: text, parentElement: span };
}

const nodes = cases.map(([t, ctx]) => mkNode(t, ctx));
const linkCases = [
  ["Frankie Dettori", "Link__Horse", "/profile/horse/1/x", "Frankie Dettori"],
  ["Frankie Dettori", "Link__Jockey", "/profile/jockey/1/x", "戴图理"],
  ["James Owen", "Link__Trainer", "/profile/trainer/1/owen", "敖逸荣"],
  ["James Owen", "Link__Horse", "/profile/horse/1/x", "James Owen"],
  ["Eighty Eight", "Link__Horse", "/profile/horse/1/x", "有运孖八"],
  ["My Way", "Link__Horse", "/profile/horse/1/x", "走我路"],
  ["Stable Tours", "Link__StableTours", "https://www.racingpost.com/news/stable-tours/", "马房巡礼", true],
  ["Frankie Dettori", "Link__NewsArticle", "/news/latest/something/123/", "Frankie Dettori", false],
];
const linkNodes = linkCases.map(([t, tid, href, , inNav]) => mkNodeInLink(t, tid, href, inNav));

function mkNodeInRaceTitle(text) {
  const p = {
    nodeType: 1, tagName: "P", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, removeAttribute() {},
    closest(sel) {
      if (sel === '[data-testid="Text__RaceTitle"]') return p;
      return null;
    },
    getAttribute() { return null; },
  };
  const span = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: p, isContentEditable: false, removeAttribute() {},
    closest(sel) {
      if (sel === '[data-testid="Text__RaceTitle"]') return p;
      return null;
    },
    getAttribute() { return null; },
  };
  return { nodeType: 3, nodeValue: text, parentElement: span };
}
const raceTitleCases = [
  ["Leopardstown Golf, Padel, Range Handicap Hurdle", "Leopardstown Golf, Padel, Range Handicap Hurdle"],
  ["Crimson Rambler Handicap", "Crimson Rambler Handicap"],
  ["Dubai World Cup (Group 1)", "杜拜世界杯 (一级赛)"],
];
const raceTitleNodes = raceTitleCases.map(([t]) => mkNodeInRaceTitle(t));

function mkNodeInMeetingTitle(text) {
  const p = {
    nodeType: 1, tagName: "P", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, removeAttribute() {},
    closest(sel) {
      if (sel === '[data-testid*="MeetingTitle"]' || sel === '[data-testid="Text__MeetingTitle"]') return p;
      return null;
    },
    getAttribute() { return null; },
  };
  const span = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: p, isContentEditable: false, removeAttribute() {},
    closest(sel) {
      if (sel === '[data-testid*="MeetingTitle"]' || sel === '[data-testid="Text__MeetingTitle"]') return p;
      return null;
    },
    getAttribute() { return null; },
  };
  return { nodeType: 3, nodeValue: text, parentElement: span };
}
const meetingCases = [
  ["Leopardstown", "李奥柏"],
  ["Leopardstown (IRE)", "李奥柏 (IRE)"],
  ["Chester", "车士达"],
  ["Exit", "Exit"],
];
const meetingNodes = meetingCases.map(([t]) => mkNodeInMeetingTitle(t));

function mkNodeInTime(text, testid) {
  const closestFor = (sel) => {
    if (sel.includes("RaceTime") || sel.includes("StartTime") || sel.includes("MeetingTime") ||
        sel.includes("RaceDetails") || sel.includes("RaceHeader")) return p;
    return null;
  };
  const p = {
    nodeType: 1, tagName: "P", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, removeAttribute() {},
    closest: closestFor, getAttribute() { return null; },
  };
  const span = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: p, isContentEditable: false, removeAttribute() {},
    closest: closestFor, getAttribute() { return null; },
  };
  return { nodeType: 3, nodeValue: text, parentElement: span };
}
const timeCases = [
  ["12:15", "Text__RaceTime", "20:15"],
  ["11:40 - 15:43", "Text__MeetingTime", "19:40 - 23:43"],
  ["13:38", "Text__StartTime", "21:38"],
  ["11:40 Leopardstown", "Text__RaceTimeAndMeeting", "19:40 李奥柏"],
];
const timeNodes = timeCases.map(([t, tid]) => mkNodeInTime(t, tid));

function mkNodeInRaceConditions(text) {
  const closestFor = (sel) => (sel.includes("RaceConditions") ? p : null);
  const p = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: null, isContentEditable: false, removeAttribute() {},
    closest: closestFor, getAttribute() { return null; },
  };
  const span = {
    nodeType: 1, tagName: "SPAN", className: "", textContent: text, title: "",
    parentElement: p, isContentEditable: false, removeAttribute() {},
    closest: closestFor, getAttribute() { return null; },
  };
  return { nodeType: 3, nodeValue: text, parentElement: span };
}
const rcCases = [
  "£6,000",
  "guaranteed",
  "3yo+ Rated 46-65 (also open to such horses rated 45 and below)",
  "highest weight: 4yo+ 10st; 3yo 9st 11lb",
  "Minimum weights: 8-9;",
  "3-y-o: 8-6;",
  "Penalties after December 19th, each race won, 3yo 6lb; 4-6yo 5lb; 7yo+ 4lb",
  "Weight for age 3yo from 4yo+ 3lb",
  "Crimson Rambler's Handicap Mark 67",
  "Entries 23",
  "pay £30",
  "Penalty value 1st £3,140.40 2nd £1,473.60 3rd £736.20 4th £368.40 5th £183.60",
  "2yo fillies which are in Bands B, C and D",
  "Allowances Band C from Band B 3lb per band",
  "Sellers and Claimers excluded for the purposes of penalties",
];
const rcNodes = rcCases.map((t) => mkNodeInRaceConditions(t));

function mkStitchNode(parts) {
  const textKids = parts.map((p) => ({ nodeType: 3, nodeValue: p, parentElement: null }));
  const comment = { nodeType: 8 };
  const kids = [];
  textKids.forEach((k, i) => { kids.push(k); if (i < parts.length - 1) kids.push(comment); });
  const parent = {
    nodeType: 1, tagName: "SPAN", className: "", title: "", parentElement: null, isContentEditable: false,
    closest: () => null, getAttribute() { return null; }, removeAttribute() {},
    childNodes: kids, firstChild: kids[0],
    get textContent() { return this.childNodes.filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(""); },
    set textContent(v) { this.childNodes = [{ nodeType: 3, nodeValue: v, parentElement: this }]; this.firstChild = this.childNodes[0]; },
  };
  textKids.forEach((k) => { k.parentElement = parent; });
  return textKids[0];
}
const stitchNode1 = mkStitchNode(["Notable", " Speech"]);
const stitchNode2 = mkStitchNode(["Stable ", "Tours"]);

function mkInlineStitch(parts) {
  function makeEl(tag, parent) {
    const el = {
      nodeType: 1, tagName: tag, className: "", title: "", parentElement: parent, isContentEditable: false,
      closest: () => null, getAttribute() { return null; }, removeAttribute() {},
      childNodes: [], firstChild: null,
      get textContent() { return this.childNodes.map((n) => (n.nodeType === 3 ? n.nodeValue : n.textContent)).join(""); },
      set textContent(v) { this.childNodes = [{ nodeType: 3, nodeValue: v, parentElement: this }]; this.firstChild = this.childNodes[0]; },
    };
    return el;
  }
  const root = makeEl("DIV", null);
  let firstText = null;
  parts.forEach((p) => {
    if (p.tag) {
      const el = makeEl(p.tag, root);
      const t = { nodeType: 3, nodeValue: p.text, parentElement: el };
      el.childNodes = [t]; el.firstChild = t; root.childNodes.push(el);
      if (!firstText) firstText = t;
    } else {
      const t = { nodeType: 3, nodeValue: p.text, parentElement: root };
      root.childNodes.push(t);
      if (!firstText) firstText = t;
    }
  });
  root.firstChild = root.childNodes[0];
  return { root, node: firstText };
}
const inline1 = mkInlineStitch([{ tag: "B", text: "Notable" }, { text: " Speech" }]);
const inline2 = mkInlineStitch([{ tag: "SPAN", text: "Golden" }, { tag: "SPAN", text: " Sixty" }]);
global.__obs.cb([{ type: "childList", addedNodes: [...nodes, ...linkNodes, ...raceTitleNodes, ...meetingNodes, ...timeNodes, ...rcNodes, stitchNode1, stitchNode2, inline1.node, inline2.node] }]);

setTimeout(() => {
  let ok = 0;
  nodes.forEach((n, i) => {
    const [src, , want] = cases[i];
    const got = n.nodeValue;
    const pass = got === want;
    if (pass) ok++;
    console.log(pass ? "PASS" : "FAIL", JSON.stringify(src), "=>", JSON.stringify(got), pass ? "" : "| want " + JSON.stringify(want));
  });
  console.log(ok + "/" + cases.length);
  let lok = 0;
  linkNodes.forEach((n, i) => {
    const [src, tid, href, want] = linkCases[i];
    const pass = n.nodeValue === want;
    if (pass) lok++;
    console.log(pass ? "PASS" : "FAIL", tid, JSON.stringify(src), "=>", JSON.stringify(n.nodeValue), pass ? "" : "| want " + JSON.stringify(want));
  });
  console.log(lok + "/" + linkCases.length, "link type-hint");
  let rok = 0;
  raceTitleNodes.forEach((n, i) => {
    const [src, want] = raceTitleCases[i];
    const pass = n.nodeValue === want;
    if (pass) rok++;
    console.log(pass ? "PASS" : "FAIL", "RaceTitle", JSON.stringify(src), "=>", JSON.stringify(n.nodeValue), pass ? "" : "| want " + JSON.stringify(want));
  });
  console.log(rok + "/" + raceTitleCases.length, "race-title");
  let mok = 0;
  meetingNodes.forEach((n, i) => {
    const [src, want] = meetingCases[i];
    const pass = n.nodeValue === want;
    if (pass) mok++;
    console.log(pass ? "PASS" : "FAIL", "MeetingTitle", JSON.stringify(src), "=>", JSON.stringify(n.nodeValue), pass ? "" : "| want " + JSON.stringify(want));
  });
  console.log(mok + "/" + meetingCases.length, "meeting-title");
  let tok = 0;
  timeNodes.forEach((n, i) => {
    const [src, tid, want] = timeCases[i];
    const pass = n.nodeValue === want;
    if (pass) tok++;
    console.log(pass ? "PASS" : "FAIL", tid, JSON.stringify(src), "=>", JSON.stringify(n.nodeValue), pass ? "" : "| want " + JSON.stringify(want));
  });
  console.log(tok + "/" + timeCases.length, "race-time");
  rcNodes.forEach((n) => {
    console.log("RC", JSON.stringify(rcCases[rcNodes.indexOf(n)]), "=>", JSON.stringify(n.nodeValue));
  });
  console.log(stitchNode1.parentElement.textContent === "名演说" ? "PASS" : "FAIL", "stitch Notable Speech =>", JSON.stringify(stitchNode1.parentElement.textContent));
  console.log(stitchNode2.parentElement.textContent === "马房巡礼" ? "PASS" : "FAIL", "stitch Stable Tours =>", JSON.stringify(stitchNode2.parentElement.textContent));
  console.log(inline1.root.textContent === "名演说" ? "PASS" : "FAIL", "inline stitch <b>Notable</b> Speech =>", JSON.stringify(inline1.root.textContent));
  console.log(inline2.root.textContent === "金鎗六十" ? "PASS" : "FAIL", "inline stitch <span>Golden</span><span> Sixty</span> =>", JSON.stringify(inline2.root.textContent));
  console.log(fakeInput._ph === "搜索马匹、骑师和练马师…" ? "PASS" : "FAIL", "placeholder =>", JSON.stringify(fakeInput._ph));

  // offers 区块隐藏/恢复测试
  const sectionStyle = { _map: {}, setProperty(k, v) { this._map[k] = v; }, removeProperty(k) { delete this._map[k]; } };
  const headingEl = { nodeType: 1, tagName: "H2", textContent: "TODAY'S OFFERS", className: "", title: "", parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {} };
  const sectionEl = { nodeType: 1, tagName: "SECTION", textContent: "TODAY'S OFFERS ... CLAIM OFFER ...", className: "", title: "", parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {}, style: sectionStyle };
  headingEl.parentElement = sectionEl;
  const offerNode = { nodeType: 3, nodeValue: "TODAY'S OFFERS", parentElement: headingEl };
  global.__obs.cb([{ type: "childList", addedNodes: [offerNode] }]);
  setTimeout(() => {
    console.log(sectionStyle._map.display === "none" ? "PASS" : "FAIL", "offers section hidden =>", JSON.stringify(sectionStyle._map));
    // MORE OFFERS：卡片没有 CLAIM OFFER 按钮，只有 T&Cs / 18+
    const style2 = { _map: {}, setProperty(k, v) { this._map[k] = v; }, removeProperty(k) { delete this._map[k]; } };
    const h2 = { nodeType: 1, tagName: "H2", textContent: "MORE OFFERS", className: "", title: "", parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {} };
    const sec2 = { nodeType: 1, tagName: "SECTION", textContent: "MORE OFFERS New customers only. T&Cs apply. 18+", className: "", title: "", parentElement: null, isContentEditable: false, closest: () => null, removeAttribute() {}, style: style2 };
    h2.parentElement = sec2;
    const n2 = { nodeType: 3, nodeValue: "MORE OFFERS", parentElement: h2 };
    global.__obs.cb([{ type: "childList", addedNodes: [n2] }]);
    setTimeout(() => {
      console.log(style2._map.display === "none" ? "PASS" : "FAIL", "MORE OFFERS section hidden =>", JSON.stringify(style2._map));
      if (global.__onChanged) global.__onChanged({ hideAds: { newValue: false } }, "sync");
      setTimeout(() => {
        console.log(!sectionStyle._map.display ? "PASS" : "FAIL", "offers section restored =>", JSON.stringify(sectionStyle._map));
        if (global.__onChanged) global.__onChanged({ translate: { newValue: false } }, "sync");
        setTimeout(() => {
          const n3 = mkNode("Racecards");
          global.__obs.cb([{ type: "childList", addedNodes: [n3] }]);
          setTimeout(() => {
            console.log(n3.nodeValue === "Racecards" ? "PASS" : "FAIL", "translate off keeps English =>", JSON.stringify(n3.nodeValue));
          }, 250);
        }, 300);
      }, 200);
    }, 300);
  }, 350);
}, 400);
