// 真实页面片段夹具测试：用 Domino 解析 fixtures/*.html，把 content.js 当普通脚本运行。
// 运行：node test_fixtures.js
const fs = require("fs");
const path = require("path");
const domino = require("domino");

global.window = {};
require("./rp-hk-extension/dict.js");
const DICT = global.window.__RP_DICT__;
delete require.cache[require.resolve("./rp-hk-extension/dict.js")];

let passed = 0;
let failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log("PASS", label); }
  else { failed++; console.log("FAIL", label); }
}

function loadFixture(name, opts = {}) {
  const html = fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
  const win = domino.createWindow(html);
  // Domino 不实现布局；给登录检测的 isVisibleEl 一个可见宽度
  try {
    Object.defineProperty(win.HTMLElement.prototype, "offsetWidth", { get() { return 100; } });
    Object.defineProperty(win.HTMLElement.prototype, "offsetHeight", { get() { return 20; } });
  } catch (e) {}
  global.window = win;
  global.document = win.document;
  global.Node = win.Node;
  global.NodeFilter = win.NodeFilter;
  global.location = { pathname: opts.pathname || "/racecards/187/leopardstown/2026-12-28/936172", search: "", hash: "" };
  global.sessionStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
  global.MutationObserver = class {
    constructor(cb) { this.cb = cb; }
    observe() {}
    disconnect() {}
  };
  win.__RP_DICT__ = DICT;
  win.__RP_TERMS__ = undefined;
  const localStore = Object.assign({}, opts.local || {});
  let onChanged = null;
  global.chrome = {
    storage: {
      sync: { get(defaults, cb) { cb(Object.assign({}, defaults, opts.settings || {})); } },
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
  delete require.cache[require.resolve("./rp-hk-extension/content.js")];
  require("./rp-hk-extension/content.js");
  return {
    win,
    localStore,
    toggle(changes) { if (onChanged) onChanged(changes, "sync"); },
  };
}

// ---------------- racecards fixture ----------------
const rc = loadFixture("racecards.html", { settings: { loginToast: false } });
let d = rc.win.document;
const q = (s) => d.querySelector(s);
const txt = (s) => q(s) && q(s).textContent;

check(txt('[data-testid="Link__Racecards"]') === "排位表", "nav Racecards");
check(txt('[data-testid="Link__StableTours"]') === "马房巡礼", "nav Stable Tours (inside nav exception)");
check(txt('[data-testid="Text__MeetingTitle"]') === "李奥柏 (IRE)", "meeting title");
check(txt('[data-testid="Text__MeetingTime"]') === "19:40 - 23:43", "meeting time +8");
check(txt('[data-testid="Text__MeetingOverview"]') === "跳跳 | 8 races", "meeting overview term");
check(txt('[data-testid="Text__RaceTime"]') === "20:15", "race time +8");
check(txt('[data-testid="Text__RaceTitle"]') === "Leopardstown Golf, Padel, Range Handicap Hurdle", "non-pattern race title stays English");
check(txt('[data-testid="Container__RaceConditionsContent"]').includes("保证奖金"), "race conditions translation");
check(txt('[data-testid="Link__Horse"]') === "名演说", "split horse name stitched");
check(q('[data-testid="Link__Horse"]').getAttribute("title") === "Notable Speech", "horse title original");
check(txt('[data-testid="Link__Jockey"]') === "戴图理", "jockey link with type hint");
check(txt('[data-testid="Link__Trainer"]') === "敖逸荣", "trainer link with type hint");
check(txt("#montys-star") === "Monty's Star", "possessive horse name not partially translated");
check(txt("#montys-star-curly") === "Monty’s Star", "curly possessive horse name not partially translated");
check(txt("#monty-solo") === "必赢", "standalone Monty still translates");
check(q('[data-testid="Text__Owner"]').textContent.includes("G R Smith"), "owner name not translated");
check(!q('[data-testid="Text__Owner"]').textContent.includes("G史密"), "owner name not matched to trainer");
check(txt("#partial-stitch") === "金鎗六十 is great", "partial stitched element");
check(q("#partial-stitch").childNodes.length === 3, "partial stitch keeps original child nodes");
check(q("#offers").style.display === "none", "offer section hidden");
check(q("#ad-slot").style.display === "none", "data-ad-slot hidden");
check(q('[data-testid="Container__SuccessBoxes"]').style.display === "none", "SuccessBoxes hidden");
check(q("#stories").classList.contains("rphk-ignore"), "TOP STORIES marked rphk-ignore");
check(txt("#stories a span") === "Golden Sixty", "news link un-translated under cleanup");
check(q("footer").textContent.includes("Golden Sixty"), "footer un-translated under cleanup");
check(q("#search").getAttribute("placeholder") === "搜索马匹、骑师和练马师…", "placeholder translated");
check(q("#search-suggestions span").textContent === "Notable Speech (GB) - 2021", "search suggestion not translated");
check(!!d.getElementById("rphk-format"), "race-conditions format style present");

// 关闭翻译：文本/属性/结构恢复，隐藏功能仍保持
rc.toggle({ translate: { newValue: false } });
check(txt('[data-testid="Text__MeetingTitle"]') === "LEOPARDSTOWN (IRE)", "meeting title restored");
check(txt('[data-testid="Text__MeetingTime"]') === "11:40 - 15:43", "meeting time restored");
check(txt('[data-testid="Text__MeetingOverview"]') === "Jumps | 8 races", "meeting overview restored");
check(txt('[data-testid="Text__RaceTime"]') === "12:15", "race time restored");
check(txt('[data-testid="Link__Horse"]') === "Notable Speech", "split horse name restored");
check(q('[data-testid="Link__Horse"]').getAttribute("title") === null, "horse title attribute removed");
check(txt("#partial-stitch") === "Golden Sixty is great", "partial stitched text restored");
check(q("#partial-stitch").childNodes.length === 3, "partial stitch child nodes restored");
check(q("#search").getAttribute("placeholder") === "Search horses, jockeys and trainers ...", "placeholder restored");
check(q("#offers").style.display === "none", "cleanup still hides offers while translate off");
check(!!d.getElementById("rphk-format"), "format style still present while translate off");

// 重新打开翻译
rc.toggle({ translate: { newValue: true } });
check(txt('[data-testid="Text__MeetingTitle"]') === "李奥柏 (IRE)", "meeting title re-translated");
check(txt('[data-testid="Link__Horse"]') === "名演说", "split horse name re-translated");

// 关闭净化：广告/推广/新闻区/页脚恢复；新闻和页脚重新参与翻译
rc.toggle({ hideAds: { newValue: false } });
check(q("#offers").style.display === "flex", "offer section restored to original inline display");
check(q("#ad-slot").style.display === "block", "data-ad-slot restored to original inline display");
check(q('[data-testid="Container__SuccessBoxes"]').style.display === "block", "SuccessBoxes restored to original inline display");
check(!q("#stories").classList.contains("rphk-ignore"), "TOP STORIES class removed");
check(txt("#stories a span") === "金鎗六十", "news link translated after cleanup off");
check(q("footer").textContent.includes("金鎗六十"), "footer translated after cleanup off");

// ---------------- homepage fixture ----------------
const hp = loadFixture("homepage.html", { pathname: "/", settings: { loginToast: false } });
d = hp.win.document;
check(d.querySelector('[data-testid="UpcomingRaces"] [data-testid="Link__Horse"]').textContent === "名演说", "homepage race table translated");
check(d.querySelector("#home-news span").textContent === "Golden Sixty", "homepage news not translated under cleanup");
hp.toggle({ hideAds: { newValue: false } });
check(d.querySelector("#home-news span").textContent === "金鎗六十", "homepage news translated after cleanup off");

// ---------------- news article fixture ----------------
const news = loadFixture("news_article.html", { pathname: "/news/fixture-story", settings: { loginToast: false } });
d = news.win.document;
check(d.querySelector('[data-testid="Link__Horse"]').textContent === "Golden Sixty", "news article not translated");
news.toggle({ hideAds: { newValue: false } });
check(d.querySelector('[data-testid="Link__Horse"]').textContent === "Golden Sixty", "news article still not translated after cleanup off");

// ---------------- login fixtures ----------------
const lo = loadFixture("login_out.html", {
  pathname: "/racecards/187/leopardstown/2026-12-28/936172",
  settings: { loginToast: true },
  local: { rphkWasLoggedIn: "1" },
});
const toast = lo.win.document.getElementById("rphk-logout-toast");
check(!!toast && toast.textContent.includes("登录状态好像掉了"), "login drop toast with real /auth/login link");
check(lo.localStore.rphkWasLoggedIn === "0", "login state switched to logged-out");

const li = loadFixture("login_in.html", {
  pathname: "/racecards/187/leopardstown/2026-12-28/936172",
  settings: { loginToast: true, translate: false, hideAds: false },
  local: {},
});
check(li.localStore.rphkWasLoggedIn === "1", "icon-only /my-account link detected as logged-in");

const la = loadFixture("login_out.html", {
  pathname: "/racecards/187/leopardstown/2026-12-28/936172",
  settings: { loginToast: true, loginAlways: true, translate: false, hideAds: false },
  local: {},
});
const toast2 = la.win.document.getElementById("rphk-logout-toast");
check(!!toast2 && toast2.textContent.includes("当前未登录 Racing Post"), "loginAlways shows not-logged-in toast");

// ---------------- horse profile comment fixture ----------------
const hpc = loadFixture("horse_profile.html", {
  pathname: "/profile/horse/4507213/bint-al-daar/form/",
  settings: { loginToast: false },
});
const hpcd = hpc.win.document;
check(hpcd.querySelector('[data-testid="Text__HorseProfileEntry__Comment"]').textContent.includes("in May; this is third run for yard"), "horse profile comment stays English");
check(!hpcd.querySelector('[data-testid="Text__HorseProfileEntry__Comment"]').textContent.includes("猎鹰五月"), "horse profile comment May not translated");

// ---------------- profile tabs fixture ----------------
const pt = loadFixture("profile_tabs.html", {
  pathname: "/profile/jockey/77767/billy-loughnane/",
  settings: { loginToast: false },
});
const pd = pt.win.document;
check(pd.querySelector('[data-testid="Tab__JockeyProfile__form"]').textContent === "近况", "jockey tab Form translated");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__booked-rides"]').textContent === "骑乘预定", "jockey tab Booked Rides translated");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__horses"]').textContent === "马匹", "jockey tab Horses translated");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__stats"]').textContent === "统计", "jockey tab Stats translated");
pt.toggle({ translate: { newValue: false } });
check(pd.querySelector('[data-testid="Tab__JockeyProfile__form"]').textContent === "Form", "jockey tab Form restored");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__booked-rides"]').textContent === "Booked Rides", "jockey tab Booked Rides restored");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__horses"]').textContent === "Horses", "jockey tab Horses restored");
check(pd.querySelector('[data-testid="Tab__JockeyProfile__stats"]').textContent === "Stats", "jockey tab Stats restored");

// ---------------- profile form margin terms fixture ----------------
const pf = loadFixture("profile_form.html", {
  pathname: "/profile/jockey/77767/billy-loughnane/",
  settings: { loginToast: false },
});
const pfd = pf.win.document;
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__1"] a span').textContent === "落后 5½l, ", "btn margin translated to 落后");
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__2"] a span').textContent === "领先 1½l, ", "by margin translated to 领先");
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__3"] a span').textContent === "落后 hd, ", "btn short margin translated");
check(pfd.querySelector('[data-testid="Row__HorseProfileForm__1"] a span').textContent === "领先 2l, ", "horse profile btn/by margin translated");
check(pfd.querySelector('[data-testid="Row__HorseProfileForm__2"] a').textContent === " 落后 3L 星杰 9-7", "horse profile standalone btn translated");
check(pfd.querySelector('[data-testid="Row__HorseProfileForm__3"] a').textContent === " 领先 ¾L 星杰 9-7", "horse profile standalone by translated");
check(!pfd.querySelector('[data-testid="Row__HumanProfileForm__4"] a').textContent.includes("领先 The Sea"), "By The Sea not treated as margin");
pf.toggle({ translate: { newValue: false } });
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__1"] a span').textContent === "btn 5½l, ", "btn margin restored");
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__2"] a span').textContent === "by 1½l, ", "by margin restored");
check(pfd.querySelector('[data-testid="Row__HumanProfileForm__4"] a span').textContent === "btn nk, ", "btn nk margin restored");
check(pfd.querySelector('[data-testid="Row__HorseProfileForm__2"] a').textContent === " btn 3L 星杰 9-7", "horse profile standalone btn restored");
check(pfd.querySelector('[data-testid="Row__HorseProfileForm__3"] a').textContent === " by ¾L 星杰 9-7", "horse profile standalone by restored");

// ---------------- local Hong Kong context fixture ----------------
const lh = loadFixture("local_hk.html", {
  pathname: "/racecards/416/sha-tin/2026-12-26/936309/",
  settings: { loginToast: false },
});
const lhd = lh.win.document;
check(lhd.querySelector('[data-testid="Text__RaceTitle"]').textContent.includes("女皇银禧纪念杯"), "local HK Group 1 race name translated");
check(lhd.querySelector('[data-testid="Text__RaceTitle"]').textContent.includes("一级赛"), "local HK Group 1 grade marked");
check(lhd.querySelector('#handicap-race').textContent.includes("沙田锦标"), "local HK Group 2 Handicap race name translated");
check(lhd.querySelector('#handicap-race').textContent.includes("二级赛"), "local HK Group 2 Handicap grade marked");
check(lhd.querySelector('[data-testid="Link__Horse"]').textContent.includes("卓诺人生"), "Sha Tin local horse override");

const lhAway = loadFixture("local_hk.html", {
  pathname: "/racecards/187/leopardstown/2026-12-28/936172",
  settings: { loginToast: false },
});
check(lhAway.win.document.querySelector('[data-testid="Link__Horse"]').textContent.includes("力美人生"), "non-HK page keeps overseas horse translation");

// ---------------- Braze modal fixture ----------------
const bm = loadFixture("braze_modal.html", {
  pathname: "/",
  settings: { loginToast: false },
});
const bmd = bm.win.document;
check(bmd.querySelector("#braze-modal").style.display === "none", "Braze modal hidden by cleanup");
check(bmd.querySelector("#braze-close").__rphkBrazeClosed === true, "Braze close button auto-clicked");
bm.toggle({ hideAds: { newValue: false } });
check(bmd.querySelector("#braze-modal").style.display === "block", "Braze modal restored when cleanup off");

// ---------------- racecard course time strip fixture ----------------
const ct = loadFixture("course_times.html", {
  pathname: "/racecards/1353/newcastle-aw/2026-12-30/935050",
  settings: { loginToast: false },
});
const ctd = ct.win.document;
check(ctd.querySelectorAll('a[href*="935050"]')[0].textContent === "23:20", "racecard course strip time +8");
check(ctd.querySelectorAll('a[href*="935053"]')[0].textContent === "23:55", "racecard course strip second time +8");

// ---------------- jockey booked rides profile entries fixture ----------------
const pe = loadFixture("profile_entries.html", {
  pathname: "/profile/jockey/77767/billy-loughnane/booked-rides/",
  settings: { loginToast: false },
});
const ped = pe.win.document;
check(ped.querySelector('[data-testid="Container__ProfileEntryHeading"]').textContent.includes("23:55"), "profile booked rides time +8");
check(!ped.querySelector('[data-testid="Container__ProfileEntryHeading"]').textContent.includes("15:55"), "profile booked rides original time replaced");

// ---------------- Chinese search fixture ----------------
const cs = loadFixture("search_box.html", {
  pathname: "/racecards/1353/newcastle-aw/2026-12-30/935050",
  settings: { loginToast: false },
});
const csd = cs.win.document;
const csInput = csd.getElementById("site-search");
csInput.value = "金鎗";
csInput.dispatchEvent(new cs.win.Event("input", { bubbles: true }));
const csPanel = csd.getElementById("rphk-cn-search");
check(!!csPanel && csPanel.textContent.includes("金鎗六十"), "Chinese search panel finds Golden Sixty");
check(csPanel.textContent.includes("马 · GOLDEN SIXTY"), "Chinese search panel shows type and English name");

// ---------------- finisher horse name fixture ----------------
const fn = loadFixture("finisher.html", {
  pathname: "/profile/horse/9655914/huwa-baree/form/",
  settings: { loginToast: false },
});
const fnd = fn.win.document;
check(fnd.querySelector('[data-testid="Link__933977__Finisher"]').textContent.includes("光华帝"), "finisher horse name translated with margin prefix");
check(!fnd.querySelector('[data-testid="Link__933977__Finisher"]').textContent.includes("金朗宁"), "finisher horse name not translated as jockey name");

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
