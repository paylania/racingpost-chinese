(() => {
  // 初始只有「术语包」（dict_terms.js）；赛马相关页面再按需 fetch dict_full.json 补全
  const DICT0 = window.__RP_DICT__ || window.__RP_TERMS__ || {};
  let entries = [];
  let raceEntries = [];
  let byLower = new Map();
  let RE = /(?!)/g;
  let raceMap = new Map();
  let searchIndex = null;
  let personByKey = new Map();
  let surnames = [];
  let PERSON_RE = null;
  let firstByKey = new Map();
  let firstNames = [];
  let FULL_RE = null;
  let FULL2_RE = null;
  let hintIndex = {};
  let ALL_INDEX = { map: byLower, re: RE };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]");
  const normKey = (s) => s.toLowerCase().replace(/’/g, "'");
  const ZW_RE = /[\u200b-\u200d\u2060\ufeff]/g;

  // ---- 赛事名索引：只在平地分级赛 / 表列赛时翻译 ----
  // 归一化：小写、去重音、&→and、去标点、去撇号、压空格
  function raceKey(s) {
    let t = String(s).toLowerCase();
    if (t.normalize) t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return t
      .replace(/&/g, " and ")
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }
  // 赛事名匹配：先原样，再去掉开头 1..6 个词（赞助商前缀）或结尾 1..3 个词（Longines 之类），
  // 最后同时去头去尾；只在平地分级赛/表列赛里调用
  function lookupRace(s) {
    const k = raceKey(s);
    if (!k) return null;
    if (raceMap.has(k)) return raceMap.get(k);
    const toks = k.split(" ");
    for (let i = 1; i <= 6 && i < toks.length; i++) {
      const kk = toks.slice(i).join(" ");
      if (raceMap.has(kk)) return raceMap.get(kk);
    }
    for (let j = 1; j <= 3 && j < toks.length; j++) {
      const kk = toks.slice(0, toks.length - j).join(" ");
      if (raceMap.has(kk)) return raceMap.get(kk);
    }
    for (let i = 1; i <= 4; i++) {
      for (let j = 1; j <= 2; j++) {
        if (i + j >= toks.length) continue;
        const kk = toks.slice(i, toks.length - j).join(" ");
        if (raceMap.has(kk)) return raceMap.get(kk);
      }
    }
    return null;
  }
  // 平地分级赛 / 表列赛的判定：带 Group/Grade/Listed，且不带跳栏词
  const PATTERN_RE = /\b(?:Group\s*[123]|Grade\s*[123]|Listed(?:\s+(?:Race|Stakes))?)\b/i;
  const JUMPS_RE = /\b(?:Chase|Chases|Hurdle|Hurdles|Steeple|Steeplechase|Bumper|NH|National\s+Hunt|Cross\s+Country|Hunter\s+Chase)\b/i;
  // 词典里混进的少量跳栏赛事（名字里没有 Chase/Hurdle 字样）——用户要求也翻译
  const JUMPS_RACE_NAMES = new Set();
  function gradeLabels(s) {
    const out = [];
    s.replace(/\b(?:Group|Grade)\s*([123])\b/gi, (m, n) => { out.push(["一级赛", "二级赛", "三级赛"][Number(n) - 1]); return m; });
    s.replace(/\bListed(?:\s+(?:Race|Stakes))?\b/gi, (m) => { out.push("表列赛"); return m; });
    return out;
  }
  function translateRace(s) {
    // 非平地分级/表列（让赛、条件赛、跳栏等）：保持英文，只标级别
    if (!PATTERN_RE.test(s) || JUMPS_RE.test(s)) return raceGrade(s);
    const name = s.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim(); // 去掉 (Group 1)/(GBB Race)/(Class 4) 等
    const hit = lookupRace(name) || lookupRace(s);
    if (!hit) return raceGrade(s);
    if (JUMPS_RACE_NAMES.has(raceKey(hit.en))) return raceGrade(s);
    let out = lang === "zh-HK" ? (hit.hk || hit.cn) : (hit.cn || hit.hk);
    const labels = gradeLabels(s);
    if (labels.length) out += " (" + labels.join("、") + ")";
    return out;
  }

  // ---- 构建/重建索引：术语包（dict_terms.js）和完整词典（dict_full.json）都走这里 ----
  function buildIndex(raw) {
    entries = [];
    raceEntries = [];
    searchIndex = null;
    for (const group of Object.values(raw || {})) {
      if (!group || typeof group !== "object") continue;
      for (const [type, map] of Object.entries(group)) {
        if (!map || typeof map !== "object") continue;
        if (type === "race") {   // 赛事名单独建索引（只在平地分级赛/表列赛时用）
          for (const [en, val] of Object.entries(map)) {
            if (typeof val === "string") raceEntries.push({ en, hk: val, cn: val });
            else if (val && typeof val === "object") raceEntries.push({ en, hk: val.hk || "", cn: val.cn || val.hk || "" });
          }
          continue;
        }
        for (const [en, val] of Object.entries(map)) {
          if (typeof val === "string") entries.push({ en, hk: val, cn: val, type });
          else if (val && typeof val === "object") entries.push({ en, hk: val.hk || "", cn: val.cn || val.hk || "", type, cc: val.cc || null });
        }
      }
    }
    // 长词条优先，避免 "Fox" 抢先匹配 "Fox Hill"
    entries.sort((a, b) => b.en.length - a.en.length);
    byLower = new Map(entries.map((e) => [e.en.toLowerCase(), e]));
    const makeRe = (list) => list.length
      ? new RegExp("(?<![A-Za-z0-9])(" + list.map((e) => esc(e.en)).join("|") + ")(?![A-Za-z0-9])", "gi")
      : /(?!)/g;
    RE = makeRe(entries);

    // 赛事名索引
    raceMap = new Map();
    for (const e of raceEntries) {
      const k = raceKey(e.en);
      if (k && !raceMap.has(k)) raceMap.set(k, e);
      // 也收「去掉括号别名」的写法：Coolmore Legacy Stakes (Queen of the Turf Stakes) → coolmore legacy stakes
      const base = raceKey(e.en.replace(/\([^)]*\)/g, " "));
      if (base && base !== k && !raceMap.has(base)) raceMap.set(base, e);
    }

    // ---- 缩写归一化索引：Racing Post 常用 "A P O'Brien / W P Mullins / F-H Graffard" ----
    const isPartnership = (s) => /[&/]|\band\b/i.test(s); // 组合名不参与缩写索引
    personByKey = new Map();
    const surnameSet = new Set();
    for (const e of entries) {
      if (e.type !== "jockey" && e.type !== "trainer") continue;
      if (isPartnership(e.en)) continue;
      const toks = e.en.trim().split(/\s+/).filter(Boolean);
      if (toks.length < 2) continue;
      const surname = toks[toks.length - 1];
      const first = toks[0];
      if (!first) continue;
      const key = first[0].toLowerCase() + "|" + surname.toLowerCase();
      if (!personByKey.has(key)) personByKey.set(key, e);
      surnameSet.add(surname);
    }
    surnames = [...surnameSet].sort((a, b) => b.length - a.length);
    PERSON_RE = surnames.length
      ? new RegExp("\\b(?:[A-Z](?:[.-][A-Z])?\\.?\\s*){1,4}(" + surnames.map(esc).join("|") + ")\\b", "g")
      : null;

    // ---- 全名 + 中间名：Racing Post 会写 "Joseph Patrick O'Brien"，词典只有 "Joseph O'Brien" ----
    firstByKey = new Map();
    const firstSet = new Set();
    for (const e of entries) {
      if (e.type !== "jockey" && e.type !== "trainer") continue;
      if (isPartnership(e.en)) continue;
      const toks = e.en.trim().split(/\s+/).filter(Boolean);
      if (toks.length < 2) continue;
      const surname = toks[toks.length - 1];
      const first = toks[0];
      if (!first || first.length < 3 || /^[A-Z]\.$/.test(first)) continue;
      const key = first.toLowerCase() + "|" + surname.toLowerCase();
      if (!firstByKey.has(key)) firstByKey.set(key, e);
      firstSet.add(first);
    }
    firstNames = [...firstSet].sort((a, b) => b.length - a.length);
    FULL_RE = firstNames.length && surnames.length
      ? new RegExp(
          "\\b(" + firstNames.map(esc).join("|") + ")" +
          "(?:\\s+(?:[A-Z][A-Za-z'’.-]*|(?:de|del|van|von|da|di|la|le|dos|der|den|du))){0,3}" +
          "\\s+(" + surnames.map(esc).join("|") + ")\\b",
          "g"
        )
      : null;
    // 兜底：全名带中间名、但 HKJC 只用「首字母 + 姓」的写法
    FULL2_RE = surnames.length
      ? new RegExp(
          "\\b([A-Z][A-Za-z'’.-]+)" +
          "(?:\\s+(?:[A-Z][A-Za-z'’.-]*|(?:de|del|van|von|da|di|la|le|dos|der|den|du))){0,3}" +
          "\\s+(" + surnames.map(esc).join("|") + ")\\b",
          "g"
        )
      : null;

    // 按元素类型提示拆分的子词典（避免每次都在全量 45k 条上跑大正则）
    const allowed = {
      horse: ["horse"],
      jockey: ["jockey"],
      trainer: ["trainer"],
      course: ["course", "term"], // 场地名里会夹着 A.W 这样的术语
    };
    hintIndex = {};
    for (const [h, types] of Object.entries(allowed)) {
      const list = entries.filter((e) => types.includes(e.type));
      const map = new Map();
      for (const e of list) {
        const k = e.en.toLowerCase();
        if (!map.has(k)) map.set(k, e);
      }
      hintIndex[h] = { map, re: makeRe(list) };
    }
    ALL_INDEX = { map: byLower, re: RE };
  }
  function indexFor(typeHint) {
    return (typeHint && hintIndex[typeHint]) ? hintIndex[typeHint] : ALL_INDEX;
  }
  buildIndex(DICT0);

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE", "SVG",
    "INPUT", "SELECT", "OPTION",
  ]);
  const nodes = new Set();        // 已替换的文本节点（用于关闭/切换时还原）
  const original = new WeakMap(); // 文本节点 -> 原文
  const titled = new Map();       // 元素 -> 我们加的 title
  const attrOrig = new Map();     // 元素 -> 原始 placeholder（搜索框等输入提示）
  let processed = new WeakSet();  // 本渲染已处理过的文本节点
  let translateOn = true;         // 1+2 合并：港译（名字 + UI/术语/赛事条件）
  let lang = "zh-CN";             // zh-CN = 简体（默认），zh-HK = 繁体
  let tz8 = true;                 // true = 时间显示为东八区 +8，跨午夜写成 24:xx / 31:xx
  let hideAds = true;             // 4+5+6 合并：广告/推广/新闻区/页脚/搜索推荐
  let loginToast = true;          // 7：登录掉线提示
  let observer = null;
  let timer = null;
  let pendingMuts = [];           // 累积 MutationObserver 批次，避免中间批次被丢弃
  let lastWritten = new WeakMap(); // 文本节点 -> 我们上次写入的值（用于忽略自己引起的变更）
  const missed = new Set();       // "J: xxx / T: xxx" 里没翻译出来的英文名（诊断用）
  let missedTimer = null;
  const offerHidden = new Map(); // 元素 -> [原 display, 原 display priority]（被隐藏的推广区块）
  const adDirtyRoots = new Set(); // 新增节点里的广告待检查根（增量隐藏，不再每轮扫全页）
  const newsMarked = new Set();   // 被 markNewsSection 加上 rphk-ignore 的区块（关闭净化时恢复）

  function noteMissed(name) {
    if (!name || missed.has(name)) return;
    missed.add(name);
    clearTimeout(missedTimer);
    missedTimer = setTimeout(() => {
      try {
        chrome.storage.local.set({ missedNames: [...missed].slice(0, 300) });
      } catch (e) {}
    }, 800);
  }

  // ---- 诊断候选：漏翻/被跳过元素（text/testid/class/父链/reason） ----
  const diagCandidates = [];
  const diagSeen = new Set();
  const diagReasonCounts = {};
  let diagWriteTimer = null;
  function noteDiagCandidate(node, reason, textOverride) {
    if (!node || diagCandidates.length >= 300) return;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return;
    const raw = textOverride != null ? textOverride : (node.nodeType === 3 ? node.nodeValue : el.textContent);
    const text = String(raw || "").replace(/\s+/g, " ").trim();
    if (!text || !/[A-Za-z]/.test(text)) return;
    const limit = reason.indexOf("skipped:") === 0 ? 30 : 80;
    if ((diagReasonCounts[reason] || 0) >= limit) return;
    const testid = el.getAttribute ? (el.getAttribute("data-testid") || "") : "";
    const cls = typeof el.className === "string" ? el.className : "";
    const key = reason + "|" + text.slice(0, 80) + "|" + testid + "|" + cls;
    if (diagSeen.has(key)) return;
    diagSeen.add(key);
    diagReasonCounts[reason] = (diagReasonCounts[reason] || 0) + 1;
    const parents = [];
    let p = el.parentElement;
    for (let i = 0; p && i < 3; i++, p = p.parentElement) {
      parents.push({
        tag: p.tagName ? p.tagName.toLowerCase() : "",
        testid: p.getAttribute ? (p.getAttribute("data-testid") || "") : "",
        class: typeof p.className === "string" ? p.className : "",
      });
    }
    diagCandidates.push({ text: text.slice(0, 160), testid, class: cls, parents, reason });
    clearTimeout(diagWriteTimer);
    diagWriteTimer = setTimeout(() => {
      diagWriteTimer = null;
      try {
        chrome.storage.local.set({
          rphkDiagCandidates: diagCandidates.slice(0, 400),
          rphkDiagPage: pathNow(),
        });
      } catch (e) {}
    }, 800);
  }
  function resetDiag() {
    diagCandidates.length = 0;
    diagSeen.clear();
    for (const k of Object.keys(diagReasonCounts)) delete diagReasonCounts[k];
    clearTimeout(diagWriteTimer);
    diagWriteTimer = null;
  }
  let diagCurrentNode = null;
  let diagTranslateReason = null;
  function setDiagTranslateReason(reason) {
    if (diagCurrentNode && !diagTranslateReason) diagTranslateReason = reason;
  }

  // 记录仍是英文的 "J: / T: 人名"
  function checkLabel(src, out, node) {
    const m = src.match(/^\s*([JT]):\s*([A-Za-z][A-Za-z'’\- ]{2,60})\s*$/);
    if (!m) return;
    const rest = out.replace(/^\s*[JT]:\s*/, "");
    if (/[A-Za-z]/.test(rest)) {
      noteMissed(m[2].trim());
      if (node) noteDiagCandidate(node, "no-entry", src);
    }
  }

  // 取文本节点所在小块的文字（含 "(IRE)" 这类国码），用于同名马消歧
  function getContext(node) {
    let fallback = "";
    let el = node.parentElement;
    for (let i = 0; el && i < 4; i++, el = el.parentElement) {
      const t = el.textContent || "";
      if (!t || t.length > 300) continue;
      if (!fallback) fallback = t;
      if (/\([A-Z]{2,3}\)/.test(t)) return t;
    }
    return fallback;
  }

  // 元素级类型提示：根据链接的 data-testid / href 判断这是马、骑师还是练马师
  // 例：<a data-testid="Link__Horse" href="/profile/horse/..."> / Link__Jockey / Link__Trainer
  const hintCache = new WeakMap();
  function typeHintFor(el) {
    if (!el || !el.closest) return "";
    if (hintCache.has(el)) return hintCache.get(el);
    let h = "";
    if (el.closest('[data-testid*="MeetingTitle"], [data-testid*="MeetingName"], [data-testid*="MeetingOverview"], [data-testid*="RaceTimeAndMeeting"]')) {
      h = "course";
    } else {
      const a = el.closest("a[href]");
      if (a) {
        const tid = a.getAttribute ? (a.getAttribute("data-testid") || "") : "";
        const href = a.getAttribute ? (a.getAttribute("href") || "") : "";
        if (/finisher/i.test(tid)) h = "horse";
        else if (/horse/i.test(tid) || /\/profile\/horse(?:\/|$)/i.test(href)) h = "horse";
        else if (/jockey/i.test(tid) || /\/profile\/jockey(?:\/|$)/i.test(href)) h = "jockey";
        else if (/trainer/i.test(tid) || /\/profile\/trainer(?:\/|$)/i.test(href)) h = "trainer";
      }
    }
    hintCache.set(el, h);
    return h;
  }

  // 个人资料页的 tab（Form / Booked Rides / Horses / Stats）只做这几个标签的定点翻译
  // 不放进全局 terms，避免把赛马卡里的 Form / Stats 等普通词一起翻掉。
  const PROFILE_TAB_LABELS = {
    "form": ["近况", "近況"],
    "booked rides": ["骑乘预定", "騎乘預定"],
    "booked-rides": ["骑乘预定", "騎乘預定"],
    "horses": ["马匹", "馬匹"],
    "stats": ["统计", "統計"],
  };
  function profileTabLabel(el) {
    if (!el || !el.closest) return null;
    const tab = el.closest('[role="tab"][data-testid^="Tab__"], [data-testid*="ProfileTabs"] [role="tab"]');
    if (!tab) return null;
    const tid = tab.getAttribute ? (tab.getAttribute("data-testid") || "") : "";
    const suffix = tid.split("__").pop().toLowerCase();
    const text = (tab.textContent || "").trim().toLowerCase();
    return PROFILE_TAB_LABELS[suffix] || PROFILE_TAB_LABELS[text] || null;
  }

  // ---- 赛事条件段落专用词表（只在 RaceConditionsContent 里用，不走马名词典）----
  const RC_MONTHS = { January: "1月", February: "2月", March: "3月", April: "4月", May: "5月", June: "6月", July: "7月", August: "8月", September: "9月", October: "10月", November: "11月", December: "12月" };
  function rcMonth(m) {
    const k = m[0].toUpperCase() + m.slice(1).toLowerCase();
    return RC_MONTHS[k] || m;
  }
  const RC_RULES = [
    [/also open to such horses rated (\d+) and below/gi, "亦接受评分 $1 分或以下的马匹"],
    [/\bwhich (?:are|is) in Bands? ([A-D](?:\s*,\s*[A-D])*(?:\s*,?\s*and\s+[A-D])?)/gi,
      (m, g) => "（属 " + g.replace(/\s*,\s*/g, "、").replace(/\s*,?\s*and\s+/gi, "、") + " 组别）"],
    [/\bfillies\b/gi, "雌马"],
    [/\bfilly\b/gi, "雌马"],
    [/\bSellers and Claimers excluded for the purposes of penalties\b/gi, "售马赛及认领赛不计入罚磅"],
    [/\bSellers and Claimers\b/gi, "售马赛及认领赛"],
    [/\bexcluded for the purposes of penalties\b/gi, "不计入罚磅"],
    [/\bBand ([A-D])\s+from\s+Band ([A-D])\b/gi, "$1 组对 $2 组"],
    [/\bAllowances?\b/gi, "减磅"],
    [/\bBand ([A-D])\b/gi, "$1 组"],
    [/(\d+)\s*lbs?\s+per\s+band/gi, "每差一组 $1 磅"],
    [/(\d+)yo\+/gi, "$1岁及以上"],
    [/(\d+)-(\d+)yo/gi, "$1至$2岁"],
    [/(\d+)-y-o/gi, "$1岁马"],
    [/(\d+)yo/gi, "$1岁"],
    [/\b1st\b/gi, "第1名"],
    [/\b2nd\b/gi, "第2名"],
    [/\b3rd\b/gi, "第3名"],
    [/\b4th\b/gi, "第4名"],
    [/\b5th\b/gi, "第5名"],
    [/(\d+)st\b/gi, "$1英石"],
    [/(\d+)lb\b/gi, "$1磅"],
    [/\bafter\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?/gi,
      (m, mon, day) => rcMonth(mon) + day + "日之后"],
    [/\bTotal prize fund\b/gi, "总奖金"],
    [/\bPrize fund\b/gi, "奖金"],
    [/\bPrize money\b/gi, "奖金"],
    [/\bPenalty value\b/gi, "计罚奖金"],
    [/\bWeight for age\b/gi, "马龄负重"],
    [/\bHandicap Mark\b/gi, "让磅评分"],
    [/\bMinimum weights?\b/gi, "最低负重"],
    [/\bhighest weight\b/gi, "最高负重"],
    [/\bWeights\b/gi, "负重"],
    [/\bPenalties\b/gi, "罚磅"],
    [/\beach race won\b/gi, "每胜一仗"],
    [/\bEntries\b/gi, "报名马匹"],
    [/\bpay\b/gi, "报名费"],
    [/\bRated\b/gi, "评分"],
    [/\bfrom\b/gi, "对"],
    [/\bFor\b/g, "供"],
    [/['’]s\s+/g, "的"],
    [/\bguaranteed\b/gi, "（保证奖金）"],
  ];
  function translateRaceConditions(s) {
    let out = s;
    for (const [re, rep] of RC_RULES) out = out.replace(re, rep);
    return out;
  }

  // ---- 跨内联子元素拼接（<span>Notable</span> <span>Speech</span> 这种）----
  const INLINE_TAGS = new Set(["SPAN", "STRONG", "B", "I", "EM", "SMALL", "MARK", "U", "S", "SUB", "SUP", "A"]);
  function inlineOnly(el, depth) {
    if (!el || !el.childNodes || depth > 5) return false;
    for (let i = 0; i < el.childNodes.length; i++) {
      const k = el.childNodes[i];
      if (k.nodeType === 3 || k.nodeType === 8) continue;
      if (k.nodeType !== 1) return false;
      if (!INLINE_TAGS.has(k.tagName)) return false;
      if (!inlineOnly(k, depth + 1)) return false;
    }
    return true;
  }
  function collectTextNodes(el) {
    const out = [];
    const walk = (x) => {
      const kids = x.childNodes;
      if (!kids) return;
      for (let i = 0; i < kids.length; i++) {
        const k = kids[i];
        if (k.nodeType === 3) out.push(k);
        else if (k.nodeType === 1) walk(k);
      }
    };
    walk(el);
    return out;
  }
  function findInlineStitchRoots(el) {
    let cur = el;
    const roots = [];
    for (let i = 0; cur && cur.childNodes && i < 8; i++, cur = cur.parentElement) {
      const full = cur.textContent || "";
      if (full.length > 200) break;
      if (!inlineOnly(cur, 0)) break;
      if (collectTextNodes(cur).length >= 2) roots.push(cur);
    }
    // 从最高（最完整）到最低排列；最高的整段翻不了再退到下一层
    return roots.reverse();
  }
  // 只有「整段文本本身就是一个词条 / 带国码的名字 / 赛事名」才在跨元素拼接时翻，
  // 避免整段句子被部分替换
  function translateWholeText(core, ctx, typeHint) {
    const hit = byLower.get(normKey(core));
    if (hit && typeOk(hit, typeHint)) return pick(hit, ctx, core);
    const m = core.match(/^(.*?)(\s*\([A-Z]{2,3}\))$/);
    if (m) {
      const h = byLower.get(normKey(m[1].trim()));
      if (h && typeOk(h, typeHint)) return pick(h, ctx, m[1].trim()) + m[2];
    }
    if (RACE_HINT_RE.test(core)) return translateRace(core);
    return null;
  }
  function tryStitchInline(node, ctx) {
    const pel = node.parentElement;
    if (!pel || !pel.closest) return false;
    if (pel.closest('[data-testid*="RaceConditions"]')) return false;
    // 快速排除：附近没有任何兄弟节点/内联元素，不可能是被拆开的短语
    const hasSiblings = (el) => !!(el && el.childNodes && el.childNodes.length > 1);
    if (!hasSiblings(pel) && !hasSiblings(pel.parentElement)) return false;
    const roots = findInlineStitchRoots(pel);
    for (const root of roots) {
      const full = root.textContent || "";
      const core = full.trim();
      if (!core || core.length > 200) continue;
      const outCore = translateWholeText(core, ctx, typeHintFor(root));
      if (!outCore || outCore === core) continue;
      const list = collectTextNodes(root);
      if (list.length < 2) continue;
      const idx = full.indexOf(core);
      const lead = full.slice(0, idx);
      const tail = full.slice(idx + core.length);
      list.forEach((n, i) => {
        original.set(n, n.nodeValue);
        nodes.add(n);
        const nv = i === 0 ? lead + outCore + tail : "";
        n.nodeValue = nv;
        lastWritten.set(n, nv);
        processed.add(n);
      });
      if (!root.title) {
        root.title = core;
        titled.set(root, true);
      }
      return true;
    }
    return false;
  }

  // 元素级整段匹配的适用范围：子节点全是文本/注释，且至少有 2 个文本节点
  // （React 常用 <!-- --> 把一段名字拆成多个文本节点）
  function isStitchableElement(el) {
    if (!el || !el.childNodes || el.childNodes.length < 2) return false;
    let textCount = 0;
    for (let i = 0; i < el.childNodes.length; i++) {
      const n = el.childNodes[i];
      if (n.nodeType === 3) textCount++;
      else if (n.nodeType !== 8) return false; // 8 = COMMENT_NODE
    }
    if (textCount < 2) return false;
    const t = el.textContent || "";
    return !!t && t.length <= 600;
  }

  // 赛时元素：时间 +8 只在这些元素里生效（避免视频时长、文章时间被一起 +8）
  const raceTimeCache = new WeakMap();
  function isRaceTimeNode(el) {
    if (!el || !el.closest) return false;
    if (raceTimeCache.has(el)) return raceTimeCache.get(el);
    const v = !!el.closest('[data-testid*="RaceTime"], [data-testid*="StartTime"], [data-testid*="MeetingTime"], [data-testid*="RaceDetails"], [data-testid*="RaceHeader"], [data-testid^="Container__ProfileEntry__"], [data-testid="Container__ProfileEntryHeading"], [data-sentry-element="S.CourseTimeWrapper"], [data-sentry-source-file="CourseTime.tsx"]');
    raceTimeCache.set(el, v);
    return v;
  }

  // 词条类型与元素提示是否一致（只约束马/骑师/练马师三类）
  function typeOk(hit, typeHint) {
    if (!typeHint || !hit) return true;
    if (hit.type === "horse" || hit.type === "jockey" || hit.type === "trainer" || hit.type === "course") {
      return hit.type === typeHint;
    }
    return true;
  }

  function skipNodeReason(node) {
    const el = node.parentElement;
    if (!el) return "no-parent";
    if (SKIP_TAGS.has(el.tagName)) return "skip-tag";
    if (el.isContentEditable) return "contenteditable";
    if (el.closest("[contenteditable='true']")) return "contenteditable";
    if (hideAds && el.closest && el.closest('footer, [data-testid="Container__Footer"]')) return "footer"; // 页脚不翻译（净化开关）
    // 马主（Owner）整块不翻译：包括 profile/owner 链接和 Owner 容器（马主名不是马名/练马师）
    if (el.closest && el.closest('a[href*="/profile/owner/"], [data-testid*="Owner"]')) return "owner";
    // 马匹资料页 Entry 的 Comment 不翻译（里面的月份/马场/人名容易被误当马名翻译）
    if (el.closest && el.closest('[data-testid="Text__HorseProfileEntry__Comment"], [data-testid*="HorseProfileEntry__Comment"]')) return "comment";
    if (el.closest && el.closest(".rphk-ignore")) return "rphk-ignore";   // 新闻区整块不翻译
    // 首页 RaceMatrix 的 Today/Tomorrow/日期 切换按钮：保持英文（"Saturday" 会撞马名→礼拜六）
    if (el.closest && el.closest('[data-testid*="RaceMatrix__Toggle"], [data-sentry-component="ButtonTabs"]')) return "race-matrix-toggle";
    // 搜索框/搜索建议下拉：不翻译（改文本可能干扰站内搜索结果的点击跳转）
    if (hideAds && el.closest && el.closest('[role="listbox"], [role="option"], [aria-label*="Search" i], [class*="search" i], [id*="search" i], [data-testid*="search" i]')) return "search-widget";
    const a = el.closest ? el.closest("a[href]") : null;
    if (a) {
      const href = a.getAttribute("href") || "";
      // 新闻文章/新闻卡片链接（/news/xxx...）；导航菜单（如 Stable Tours 指向 /news/stable-tours/）除外
      const inNav = a.closest && a.closest('nav, [data-testid*="MainNavigation"], [data-testid*="MainMenu"]');
      if (hideAds && !inNav && /\/news\/.+/i.test(href)) return "news-link";
    }
    const cls = el.className;
    if (typeof cls === "string" && cls.includes("rphk-ignore")) return "rphk-ignore";
    return "";
  }
  function skipNode(node) {
    return !!skipNodeReason(node);
  }

  // 产地码集合（用于同名马消歧：有的页面写 "(IRE)"，有的只写 "FR"）
  const COUNTRY_CODES = new Set([
    "GB", "IRE", "FR", "GER", "JPN", "USA", "AUS", "NZ", "SAF", "ARG", "BRZ", "CHI", "PER",
    "URU", "CAN", "ITY", "SPA", "TUR", "KOR", "HK", "SIN", "UAE", "KSA", "CZE", "SWE", "DEN",
    "NOR", "POL", "BEL", "NED", "SUI", "AUT", "HUN", "RUS", "IND", "SVK", "ROM", "BUL", "POR",
  ]);

  function countryIn(ctx) {
    const toks = ctx.match(/[A-Z]{2,4}/g) || [];
    for (const t of toks) if (COUNTRY_CODES.has(t)) return t;
    return "";
  }

  // 首字母兜底：只有当词典里那个名字是「单个首字母 + 姓」时才用（如 K Philippart de Foy）。
  // 如果词典是「多个首字母」（J S Moore / C Y Ho），说明其中带中间名，页面写全名（Jamie Moore / Vincent Ho）
  // 时可能是另一个人，不拿首字母去凑。
  function initialFallback(key) {
    const hit = personByKey.get(key);
    if (!hit) return null;
    const toks = hit.en.trim().split(/\s+/);
    if (!/^[A-Z]\.?$/.test(toks[0])) return null;            // 词典里必须是首字母写成的人名（如 K Philippart de Foy）
    if (toks.length >= 2 && /^[A-Z]\.?$/.test(toks[1])) return null; // 多首字母（J S Moore / C Y Ho）不凑
    // 只有「首字母 + 带小写介词的复姓」（Philippart de Foy）才兜底；
    // 普通「J Moore / J Stan Moore」这类（J=John/Jamie/James）不拿首字母去凑
    const hasParticle = toks.slice(1, -1).some((t) => /^(?:de|del|van|von|da|di|la|le|dos|der|den|du)$/i.test(t));
    if (!hasParticle) return null;
    return hit;
  }

  // HK 本地赛事页面（Sha Tin / Happy Valley）：同名马优先使用 cc.HK 的本地译名
  let localHkPathCache = null;
  let localHkPathValue = false;
  function isLocalHKPage() {
    const p = pathNow();
    if (p === localHkPathCache) return localHkPathValue;
    localHkPathCache = p;
    localHkPathValue = /(?:^|\/)(?:sha-tin|happy-valley)(?:[-/]|$)/i.test(p);
    return localHkPathValue;
  }

  function pick(hit, ctx, orig) {
    if (hit.cc && isLocalHKPage() && hit.cc.HK) {
      const v = hit.cc.HK;
      return lang === "zh-HK" ? (v.hk || v.cn) : (v.cn || v.hk);
    }
    // 同名马：按页面上的产地码（"(IRE)" 或裸码 "FR"）选对应译名
    if (hit.cc && ctx) {
      const pm = ctx.match(/\(([A-Z]{2,4})\)/);
      const code = pm ? pm[1] : countryIn(ctx);
      if (code) {
        const v = hit.cc[code];
        if (v) return lang === "zh-HK" ? (v.hk || v.cn) : (v.cn || v.hk);
        // 页面标的产地和词典里这匹马的所有产地都不符 → 不是同一匹马，不翻译
        return orig != null ? orig : (lang === "zh-HK" ? hit.hk : hit.cn);
      }
    }
    return lang === "zh-HK" ? (hit.hk || hit.cn) : (hit.cn || hit.hk);
  }

  // 赛事名不翻译；但 (Listed Race)/(Group 1)/(Grade 1) 这类级别要标出来
  const RACE_HINT_RE = /\b(?:Handicap|Stakes|Trophy|Novice|Maiden|Chase|Hurdles?|Selling|Claiming|Conditions?|Derby|Oaks|Guineas|Plate|Cup|Classic|Allowance|Purse|Bumper|Nursery|Juvenile|Trial|Memorial|Prize|Qualifier|Listed\s+Race|Group\s*[123]|Grade\s*[123]|Class\s*\d+)\b/i;

  // 毛色 / 性别标记（如 "(18May17 b g)" → "(18May17 枣色阉马)"）
  const COAT_MAP = {
    b: "枣色", bay: "枣色", ch: "栗色", chestnut: "栗色", gr: "灰色", grey: "灰色", gray: "灰色",
    br: "褐色", brown: "褐色", ro: "沙色", roan: "沙色", bl: "黑色", black: "黑色",
    wh: "白色", white: "白色", db: "深枣色", dkb: "深枣色",
  };
  const SEX_MAP = {
    g: "阉马", gelding: "阉马", c: "公马", colt: "公马", h: "雄马", horse: "雄马",
    m: "母马", mare: "母马", f: "雌马", filly: "雌马", rig: "隐睾马", stallion: "雄马",
  };
  const MARK_RE = /\((\d{1,2}[A-Za-z]{3}\d{2,4})\s+([A-Za-z]{1,3})\s+([A-Za-z]{1,5})\)/g;
  // 场地状况 / 天气（GOOD TO SOFT、Mostly cloudy 等）不翻译
  const GOING_RE = /\b(?:GOOD|SOFT|FIRM|HEAVY|HOLDING|YIELDING|STANDARD)\b/i;
  const WEATHER_RE = /\b(?:(?:Mostly|Partly|Light|Heavy|Scattered)\s+)?(?:cloudy|sunny|showers?|rain|drizzle|mist|fog|haze|windy|overcast|thunderstorms?|snow|sleet|fair|clear)\b/i;
  function raceGrade(s) {
    return s
      .replace(/\bListed(?:\s+Race)?\b/gi, "表列赛")
      .replace(/\b(?:Group|Grade)\s*([123])\b/gi, (m, n) => ["一级赛", "二级赛", "三级赛"][Number(n) - 1]);
  }

  // 时间 +8（东八区）。跨午夜沿用日式电视写法：23:30 → 31:30（不折回 7:30）
  const TIME_RE = /(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?![\d.])/g;
  function shiftTime(s) {
    return s.replace(TIME_RE, (m, hh, mm) => {
      const t = parseInt(hh, 10) + 8;
      return String(t).padStart(2, "0") + ":" + mm;
    });
  }

  function translateMarks(s) {
    return s
      .replace(MARK_RE, (m, date, coat, sex) => {
        const c = COAT_MAP[coat.toLowerCase()];
        const x = SEX_MAP[sex.toLowerCase()];
        if (!c || !x) return m;
        return "(" + date + " " + c + x + ")";
      })
      .replace(/\b(Sex|Colour|Color)\s*:\s*([A-Za-z]+)\b/g, (m, k, v) => {
        const isSex = k.toLowerCase() === "sex";
        const t = (isSex ? SEX_MAP : COAT_MAP)[v.toLowerCase()];
        if (!t) return m;
        return (isSex ? "性别" : "毛色") + ": " + t;
      });
  }

  // 日期（如 "22 June 2025"）整段保护，避免 "June" 这类马名把月份改掉
  const DATE_RE = /\b\d{1,2}\s+(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec))\.?(?:\s+\d{4})?\b|\b(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec))\.?\s+\d{4}\b|\b(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec))\.?\s+\d{1,2},?\s+\d{4}\b/g;

  function translate(s, ctx, typeHint, allowTime) {
    const dates = [];
    const masked = s.replace(DATE_RE, (m) => {
      dates.push(m);
      return "\uE000" + (dates.length - 1) + "\uE001";
    });
    let out = translateInner(masked, ctx, typeHint, allowTime);
    if (dates.length) out = out.replace(/\uE000(\d+)\uE001/g, (m, i) => dates[+i]);
    return out;
  }

  function translateInner(s, ctx, typeHint, allowTime) {
    // 整节点恰好是一个 UI 术语时优先按术语翻译
    // （如 "RACE CONDITIONS" 会被 RACE_HINT_RE 里的 Conditions 误当成赛事名分支）
    if (!typeHint) {
      const whole = s.trim();
      if (whole) {
        const th = byLower.get(normKey(whole));
        if (th && th.type === "term") return pick(th, ctx, whole);
      }
    }
    // 赛事名：平地分级赛 / 表列赛翻成港译；其余保持英文（仍标级别）
    if (RACE_HINT_RE.test(s)) {
      return translateRace(s);
    }
    // 有元素类型提示时只查该类型的子词典（避免每次都在全量 45k 条上跑大正则）
    const idx = indexFor(typeHint);
    let out = s.replace(idx.re, function (m, _g, offset, whole) {
      // 全部小写的普通英文单词（son / cash / item / data…）不当作马名
      if (!/[A-Z]/.test(m)) { setDiagTranslateReason("context-protection"); return m; }
      // 界面标签 / 级别标注，不当马名：
      //  Licence＝骑师/练马师执照（Licence: Flat），不是马名 "Licence"（特准）
      //  Class＝赛事级别（Class 4 / (Class 4)），不是马名 "CLASS"（高班）
      //  Exit / Next / Previous / Live / Skip＝登录弹窗、分页、筛选等按钮，不是马名
      if (/^(?:class|licen[cs]e|exit|next|previous|live|skip)$/i.test(m)) { setDiagTranslateReason("blacklist"); return m; }
      const hit = idx.map.get(normKey(m));
      if (!hit) { setDiagTranslateReason("no-entry"); return m; }
      if (!typeOk(hit, typeHint)) { setDiagTranslateReason("type-hint-mismatch"); return m; } // 元素类型与词条类型不一致（如骑师链接里命中马名）
      // 单词名（如 "Sir"）的上下文保护：
      //  - 后面紧跟另一个词（"Sir Michael" / "Son of ..."）→ 不动
      //  - 前面是大写开头的词（"Invincible Spirit"）→ 属于更长专名，不动
      if (!/\s/.test(m)) {
        const after = whole.slice(offset + m.length);
        // 后面还跟着另一个词，或 possessive 的 's / ’s（如 Monty's Star）→ 是更长专名的一部分
        if (/^\s*(?:[A-Za-z]|['’])/.test(after)) { setDiagTranslateReason("context-protection"); return m; }
        const before = whole.slice(0, offset);
        const prev = before.match(/([A-Za-z][A-Za-z'’]*)\s*$/);
        if (prev && /^[A-Z]/.test(prev[1])) { setDiagTranslateReason("context-protection"); return m; }
      }
      // 多词「马名 / 界面术语」的保护：命中词旁边还紧挨着别的英文词
      // （如 "Rock My Way" 只命中 "My Way"；"Horse Racing Tips" 里只命中 "Racing Tips"）
      // → 这只是更长短语的一部分，不翻（称谓 Mr/Sir 和国家码 IRE/FR 等例外）
      if ((hit.type === "horse" || hit.type === "term") && /\s/.test(m)) {
        const isTitle = (w) => /^(?:Mr|Mrs|Ms|Miss|Sir|Dame|Dr|Lady|Lord)\.?$/i.test(w);
        const before = whole.slice(0, offset);
        const after = whole.slice(offset + m.length);
        const prev = before.match(/([A-Za-z][A-Za-z'’.-]*)\s*$/);
        const next = after.match(/^\s*([A-Za-z][A-Za-z'’.-]*)/);
        const isMargin = (w) => /^(?:L|nk|hd|shd|nse|nose|short)$/i.test(w);
        if (prev && /^[A-Z]/.test(prev[1]) && !isTitle(prev[1]) && !isMargin(prev[1])) { setDiagTranslateReason("context-protection"); return m; }
        if (next && /^[A-Z]/.test(next[1]) && !isTitle(next[1]) &&
            !COUNTRY_CODES.has(next[1].toUpperCase())) { setDiagTranslateReason("context-protection"); return m; }
      }
      // 赛道名后面自带国码（"San Anita (USA)" / "Ascot (AUS)"）时不再阻止；
      // 如果命中的是带国码的别名，保留原国码便于辨认
      const picked = pick(hit, ctx, m);
      const suffix = m.match(/\s*\([A-Z]{2,3}\)$/);
      return suffix ? picked + suffix[0] : picked;
    });
    // 含 "&" 的组合名（如 "Jamie Moore & Josh Moore"）只走词典精确匹配；
    // 不做「首字母/全名」兜底，避免把组合里的每个人单独错配成别的同姓人
    const isPair = /&/.test(s);
    // 马名/场地名元素里不需要再跑人物缩写索引
    const allowPersons = !typeHint || typeHint === "jockey" || typeHint === "trainer";
    if (!isPair && allowPersons && PERSON_RE) {
      out = out.replace(PERSON_RE, (m, surname, offset, whole) => {
        // 若「首字母 + 姓」前面紧挨着一个大写开头的名字词（如 "Craig A Williams"），
        // 说明这只是更长人名的一部分，别用缩写去匹配
        const before = whole.slice(0, offset);
        const prev = before.match(/([A-Za-z][A-Za-z'’.-]*)\s*$/);
        if (prev && /^[A-Z]/.test(prev[1]) &&
            !/^(?:Mr|Mrs|Ms|Miss|Sir|Dame|Dr|Lady|Lord)\.?$/.test(prev[1])) {
          return m;
        }
        const first = m.trim()[0].toLowerCase();
        const hit = personByKey.get(first + "|" + normKey(surname));
        return hit && typeOk(hit, typeHint) ? pick(hit) : m;
      });
    }
    if (!isPair && allowPersons && FULL_RE) {
      out = out.replace(FULL_RE, (m, first, surname) => {
        const hit = firstByKey.get(normKey(first) + "|" + normKey(surname));
        return hit && typeOk(hit, typeHint) ? pick(hit) : m;
      });
    }
    if (!isPair && allowPersons && FULL2_RE) {
      out = out.replace(FULL2_RE, (m, first, surname) => {
        const key = normKey(first) + "|" + normKey(surname);
        const hit = firstByKey.get(key) ||
          initialFallback(first[0].toLowerCase() + "|" + normKey(surname));
        return hit && typeOk(hit, typeHint) ? pick(hit) : m;
      });
    }
    // 去掉紧贴在中文译名前的称谓（Mr / Sir / Dame / Dr ...）
    out = out.replace(/\b(?:Mr|Mrs|Ms|Miss|Sir|Dame|Dr|Lady|Lord)\.?\s+(?=[\u3400-\u9fff])/g, "");
    out = translateMarks(out);
    // 时间 +8 只允许在赛时元素里做（避免视频时长/文章时间被 +8）
    if (tz8 && allowTime) out = shiftTime(out);
    return out;
  }

  // "TODAY'S OFFERS" / "TODAY'S TOP OFFERS" / "MORE OFFERS" 这类博彩推广区块：
  // 从标题往上找最近的「含 offer 卡片特征」（CLAIM OFFER / T&Cs / 18+ / Free Bet）的容器整块隐藏
  function hideOfferAncestor(node) {
    if (!hideAds) return; // hideAds = 4+5+6 合并开关
    let el = node.parentElement;
    let target = null;
    for (let i = 0; el && i < 10; i++, el = el.parentElement) {
      const t = el.textContent || "";
      if (/CLAIM (?:THIS )?OFFER|T&Cs|Terms apply|18\+|Free Bet/i.test(t)) { target = el; break; }
    }
    if (!target || offerHidden.has(target)) return;
    let prevDisplay = "", prevPriority = "";
    try {
      if (target.style.getPropertyValue) prevDisplay = target.style.getPropertyValue("display");
      if (target.style.getPropertyPriority) prevPriority = target.style.getPropertyPriority("display");
    } catch (e) {}
    offerHidden.set(target, [prevDisplay, prevPriority]);
    target.style.setProperty("display", "none", "important");
  }

  function restoreOffers() {
    for (const [el, prev] of offerHidden) {
      try {
        if (prev[0]) el.style.setProperty("display", prev[0], prev[1] || "");
        else el.style.removeProperty("display");
      } catch (e) {}
    }
    offerHidden.clear();
  }

  // ---- 新闻区/新闻文章不翻译 ----
  function isNewsPage() {
    try {
      const p = (location && location.pathname) || "";
      return /^\/news(?:\/|$)/i.test(p);
    } catch (e) {
      return false;
    }
  }

  // 首页：只翻顶部出赛表（Upcoming races / Today's racecards / RaceMatrix），
  // 新闻、专题、推荐等正文全部不动（导航/顶部栏/搜索框在正文容器之外，照常翻译）
  const HOME_RACE_ALLOW = '[data-testid*="UpcomingRaces"], [data-testid*="RaceMatrix"], [data-testid*="RaceAccordions"], [data-testid*="RaceIndexHeader"], [data-testid*="MeetingCard"]';

  function isHomePage() {
    try {
      const p = (location && location.pathname) || "";
      return p === "/" || p === "" || /^\/home\/?$/i.test(p);
    } catch (e) {
      return false;
    }
  }

  function homeSkip(node) {
    if (!isHomePage()) return false;
    const el = node.parentElement;
    if (!el || !el.closest) return false;
    if (!el.closest('[data-sentry-element="S.GridLayoutWrapperContent"], main')) return false;
    if (el.closest(HOME_RACE_ALLOW)) return false;
    return true;
  }

  // 首页/栏目页的 "TOP STORIES" / "TODAY'S STORIES"：把整个区块标成 rphk-ignore
  function markNewsSection(node) {
    let el = node.parentElement;
    for (let i = 0; el && i < 8; i++, el = el.parentElement) {
      if (el.querySelector && el.querySelector('a[href*="/news/"]')) {
        try {
          if (!el.classList.contains("rphk-ignore")) {
            el.classList.add("rphk-ignore");
            newsMarked.add(el);
          }
        } catch (e) {}
        return;
      }
    }
  }

  function processText(node) {
    if (!translateOn && !hideAds) return;
    const skipR = skipNodeReason(node);
    if (skipR) { noteDiagCandidate(node, "skipped:" + skipR); return; }
    if (translateOn && hideAds && homeSkip(node)) { noteDiagCandidate(node, "skipped:homepage-news"); return; }
    if (processed.has(node)) return;
    const orig = node.nodeValue;
    if (!orig || orig.length > 800) return;
    processed.add(node);
    const search = orig.replace(ZW_RE, "");
    // 隐藏 "TODAY'S OFFERS" / "TODAY'S TOP OFFERS" 推广区块
    if (hideAds && /^(?:(?:TODAY['’]S|MORE|TOP|BEST|LATEST|OTHER|ALL)\s+)*OFFERS$/i.test(search.trim())) hideOfferAncestor(node);
    if (!translateOn) return;
    // 新闻文章页（racingpost.com/news/...）：一律不翻译
    if (isNewsPage()) { noteDiagCandidate(node, "skipped:news-page"); return; }
    // 首页/栏目页的 "TOP STORIES" / "TODAY'S STORIES"：整块标记为不翻译
    if (hideAds && /^(?:TODAY['’]S\s+)?(?:TOP\s+)?STORIES$/i.test(search.trim())) markNewsSection(node);
    const ctx0 = getContext(node); // 每个节点只取一次上下文
    // 马主（Owner）字段暂不翻译
    const ownRe = /^\s*(?:O|Owner|Owners)\s*[:：]/i;
    if (ownRe.test(search) || ownRe.test(ctx0)) { noteDiagCandidate(node, "skipped:owner"); return; }
    // 场地状况 / 天气不翻译（如 "GOOD TO SOFT (Chs 5.2, Hdl 5.6) (Mostly cloudy)"）
    const goingCtx = GOING_RE.test(search) || GOING_RE.test(ctx0) || /\(Chs\s|\(Hdl\s/.test(ctx0);
    const weatherOnly = !search.replace(WEATHER_RE, "").replace(/[^A-Za-z]/g, "");
    if (WEATHER_RE.test(search) && (goingCtx || (weatherOnly && /^\s*[\(\[]/.test(search)))) { noteDiagCandidate(node, "skipped:weather"); return; }
    // 个人资料页 tab：只翻这四个定点标签
    const profileTab = profileTabLabel(node.parentElement);
    if (profileTab) {
      const tabOut = lang === "zh-HK" ? profileTab[1] : profileTab[0];
      if (tabOut !== orig) {
        original.set(node, orig);
        nodes.add(node);
        node.nodeValue = tabOut;
        lastWritten.set(node, tabOut);
        const el = node.parentElement;
        if (el && !el.title) {
          el.title = orig.trim();
          titled.set(el, true);
        }
      }
      return;
    }
    // 个人资料页赛果表里的 margin 词：btn = 落后，by = 领先
    // 只匹配表格行里「btn/by + 距离/短头」这种写法，避免误伤人名里的 by
    const formRow = node.parentElement && node.parentElement.closest
      ? node.parentElement.closest('[data-testid*="ProfileForm"], [data-testid^="Row__HumanProfileForm__"], [data-testid^="Row__HorseProfileForm__"]')
      : null;
    if (formRow) {
      // 两种结构都要支持：
      // 1) 同一文本节点：btn 5½l, / by 1½l,
      // 2) 马匹资料页：文本节点只有 " btn " / " by "，距离在下一个 span 里
      const marginRe = /^(\s*)(btn|by)(?=\s*(?:[0-9½¼¾]|hd\b|nk\b|shd\b|nse\b|nose\b|short\b|$))/i;
      const marginOut = search.replace(marginRe, (m, ws, word) => ws + (
        word.toLowerCase() === "btn"
          ? (lang === "zh-HK" ? "落後" : "落后")
          : (lang === "zh-HK" ? "領先" : "领先")
      ));
      if (marginOut !== search) {
        original.set(node, orig);
        nodes.add(node);
        node.nodeValue = marginOut;
        lastWritten.set(node, marginOut);
        return;
      }
    }
    // 赛事标题元素（data-testid="Text__RaceTitle"）：只走赛事名逻辑
    // （分级赛查港译、其他保持英文），不把标题里的词当马名/骑师/练马师翻
    if (tryStitchInline(node, ctx0)) return;
    const rtEl = node.parentElement && node.parentElement.closest
      ? node.parentElement.closest('[data-testid="Text__RaceTitle"]')
      : null;
    if (rtEl) {
      let rtOut = translateRace(search);
      if (rtOut !== orig) {
        original.set(node, orig);
        nodes.add(node);
        node.nodeValue = rtOut;
        lastWritten.set(node, rtOut);
        const el = node.parentElement;
        if (el && !el.title) {
          el.title = orig.trim();
          titled.set(el, true);
        }
      }
      return;
    }
    // 赛事条件段落（RaceConditionsContent）：用专用词表翻译，不走马名词典
    const rcEl = node.parentElement && node.parentElement.closest
      ? node.parentElement.closest('[data-testid*="RaceConditions"]')
      : null;
    if (rcEl) {
      const rcOut = translateRaceConditions(search);
      if (rcOut !== orig) {
        original.set(node, orig);
        nodes.add(node);
        node.nodeValue = rcOut;
        lastWritten.set(node, rcOut);
        const el = node.parentElement;
        if (el && !el.title) {
          el.title = orig.trim();
          titled.set(el, true);
        }
      }
      return;
    }
    const timeEl = isRaceTimeNode(node.parentElement);
    // 元素级整段匹配：名字被拆成多个文本节点（如 React 的 <!-- --> 分隔）时，
    // 用整段 textContent 去匹配，命中再把整个元素文本替换掉
    const pel = node.parentElement;
    if (pel && isStitchableElement(pel)) {
      const full = pel.textContent || "";
      const core = full.trim();
      if (core) {
        const outCore = translate(core, ctx0, typeHintFor(pel), timeEl);
        if (outCore !== core) {
          const idx = full.indexOf(core);
          const lead = full.slice(0, idx);
          const tail = full.slice(idx + core.length);
          // 不用 pel.textContent 替换（会拆掉原节点并可能打断 TreeWalker/React 结构），
          // 只把翻译写进第一个文本节点，其余文本节点清空；关闭时逐个节点恢复。
          const textNodes = collectTextNodes(pel);
          textNodes.forEach((n, i) => {
            original.set(n, n.nodeValue);
            nodes.add(n);
            const nv = i === 0 ? lead + outCore + tail : "";
            n.nodeValue = nv;
            lastWritten.set(n, nv);
            processed.add(n);
          });
          if (!pel.title) {
            pel.title = core;
            titled.set(pel, true);
          }
          return;
        }
      }
    }
    const typeHint = typeHintFor(node.parentElement);
    const idx = indexFor(typeHint);
    const allowPersons = !typeHint || typeHint === "jockey" || typeHint === "trainer";
    idx.re.lastIndex = 0;
    let probe = idx.re.test(search);
    idx.re.lastIndex = 0;
    if (!probe && allowPersons && PERSON_RE) {
      PERSON_RE.lastIndex = 0;
      probe = PERSON_RE.test(search);
      PERSON_RE.lastIndex = 0;
    }
    if (!probe && allowPersons && FULL_RE) {
      FULL_RE.lastIndex = 0;
      probe = FULL_RE.test(search);
      FULL_RE.lastIndex = 0;
    }
    if (!probe && allowPersons && FULL2_RE) {
      FULL2_RE.lastIndex = 0;
      probe = FULL2_RE.test(search);
      FULL2_RE.lastIndex = 0;
    }
    if (!probe && tz8 && timeEl) {
      TIME_RE.lastIndex = 0;
      probe = TIME_RE.test(search);
      TIME_RE.lastIndex = 0;
    }
    if (!probe && RACE_HINT_RE.test(search)) probe = true;
    if (!probe) {
      MARK_RE.lastIndex = 0;
      probe = MARK_RE.test(search);
      MARK_RE.lastIndex = 0;
      if (!probe && /\b(?:Sex|Colour|Color)\s*:\s*[A-Za-z]+\b/.test(search)) probe = true;
    }
    if (!probe) {
      checkLabel(search, search, node);
      if (typeHint) {
        let gm = false;
        try { ALL_INDEX.re.lastIndex = 0; gm = ALL_INDEX.re.test(search); ALL_INDEX.re.lastIndex = 0; } catch (e) {}
        noteDiagCandidate(node, gm ? "type-hint-mismatch" : "no-entry", search);
      }
      return;
    }
    diagCurrentNode = node;
    diagTranslateReason = null;
    const replaced = translate(search, ctx0, typeHint, timeEl);
    const translatedReason = diagTranslateReason;
    diagCurrentNode = null;
    diagTranslateReason = null;
    checkLabel(search, replaced, node);
    if (replaced === orig) {
      if (translatedReason) {
        noteDiagCandidate(node, translatedReason, search);
      } else if (typeHint && /[A-Za-z]/.test(search)) {
        let gm = false;
        try { ALL_INDEX.re.lastIndex = 0; gm = ALL_INDEX.re.test(search); ALL_INDEX.re.lastIndex = 0; } catch (e) {}
        noteDiagCandidate(node, gm ? "type-hint-mismatch" : "no-entry", search);
      }
      return;
    }
    original.set(node, orig);
    nodes.add(node);
    node.nodeValue = replaced;
    lastWritten.set(node, replaced);

    // 悬停提示：给出英文原文（若该元素还没有 title）
    const el = node.parentElement;
    if (el && !el.title) {
      el.title = orig.trim();
      titled.set(el, true);
    }
  }

  // 输入框 placeholder（如搜索框 "Search horses, jockeys and trainers ..."）
  function processPlaceholders(root) {
    if (!root) return;
    const list = [];
    if (root.nodeType === Node.ELEMENT_NODE && root.getAttribute && root.getAttribute("placeholder")) list.push(root);
    if (root.querySelectorAll) {
      for (const el of root.querySelectorAll("[placeholder]")) list.push(el);
    }
    for (const el of list) {
      if (attrOrig.has(el)) continue;
      const ph = el.getAttribute("placeholder");
      if (!ph) continue;
      const src = ph.trim();
      const out = translate(src, el.textContent || "");
      if (out && out !== src) {
        attrOrig.set(el, ph);
        el.setAttribute("placeholder", out);
      }
    }
  }

  function scanRoot(root) {
    if (!root || (!translateOn && !hideAds)) return;
    if (root.nodeType === Node.TEXT_NODE) {
      processText(root);
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const r = skipNodeReason(n);
        if (r) { noteDiagCandidate(n, "skipped:" + r); return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) processText(n);
    if (translateOn) processPlaceholders(root);
  }

  function restoreAll() {
    for (const n of nodes) {
      const o = original.get(n);
      if (o != null) n.nodeValue = o;
    }
    nodes.clear();
    for (const el of titled.keys()) {
      el.removeAttribute("title");
    }
    titled.clear();
    for (const [el, ph] of attrOrig) {
      try { el.setAttribute("placeholder", ph); } catch (e) {}
    }
    attrOrig.clear();
    for (const el of newsMarked) {
      try { el.classList.remove("rphk-ignore"); } catch (e) {}
    }
    newsMarked.clear();
    // 统一恢复所有 DOM 改动：推广区块/广告的 inline display、样式表、格式样式、toast
    restoreOffers();
    restoreHiddenAds();
    adDirtyRoots.clear();
    if (adSheet) {
      try {
        document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter((s) => s !== adSheet);
      } catch (e) {}
      adSheet = null;
    }
    const st = document.getElementById("rphk-hide-ads");
    if (st) st.remove();
    const fmt = document.getElementById("rphk-format");
    if (fmt) fmt.remove();
    const toast = document.getElementById("rphk-logout-toast");
    if (toast) toast.remove();
    processed = new WeakSet();
    lastWritten = new WeakMap();
    pendingMuts = [];
  }

  function flushMutations() {
    maybeLoadFullForPath();
    const all = pendingMuts;
    pendingMuts = [];
    for (const m of all) {
      if (m.type === "characterData") {
        const n = m.target;
        if (!n || n.nodeType !== Node.TEXT_NODE) continue;
        if (lastWritten.get(n) === n.nodeValue) continue; // 这是我们自己写入的
        processed.delete(n);
        processText(n);
        continue;
      }
      if (m.type === "childList") {
        for (const added of m.addedNodes) {
          if (added.nodeType === Node.ELEMENT_NODE) {
            if (hideAds) adDirtyRoots.add(added);
            scanRoot(added);
          } else if (added.nodeType === Node.TEXT_NODE) processText(added);
        }
      }
    }
    // 只检查本轮新增的子树，不再每轮对全页 querySelectorAll
    if (hideAds) {
      if (adDirtyRoots.size) {
        for (const r of adDirtyRoots) hideAdNodes(r);
        adDirtyRoots.clear();
      }
    } else {
      adDirtyRoots.clear();
    }
    checkLoginState();
  }

  // ---- 掉登录提醒：右上角从 MY ACCOUNT 变成 LOG IN 时，左下角提示 5 秒 ----
  // 登录状态存 chrome.storage.local（跨标签页/刷新/重开浏览器都记得），
  // 不再用 sessionStorage（新标签页会丢，导致掉线后发现不了）
  const LOGIN_KEY = "rphkWasLoggedIn";
  let lastLoginCheck = 0;
  let storedLoginState = null; // "1" / "0" / null
  let loginStateReady = false;
  let loginAlways = false;       // 子选项：打开页面时未登录也提示（不必先记录过已登录）
  let loginPromptedThisPage = false;
  function loadLoginState(cb) {
    const finish = () => { loginStateReady = true; if (cb) cb(); };
    try {
      chrome.storage.local.get({ [LOGIN_KEY]: null }, (res) => {
        storedLoginState = res && res[LOGIN_KEY] != null ? String(res[LOGIN_KEY]) : null;
        // 一次性迁移旧的 sessionStorage 状态
        if (storedLoginState == null) {
          try {
            const legacy = sessionStorage.getItem(LOGIN_KEY);
            if (legacy != null) {
              storedLoginState = String(legacy);
              chrome.storage.local.set({ [LOGIN_KEY]: storedLoginState });
            }
          } catch (e) {}
        }
        // 旧版遗留的 sessionStorage 状态不再保留
        try { sessionStorage.removeItem(LOGIN_KEY); } catch (e) {}
        // 提示关闭时不留旧状态，之后重新打开不会补弹
        if (!loginToast) {
          storedLoginState = null;
          try { chrome.storage.local.remove(LOGIN_KEY); } catch (e) {}
        }
        finish();
      });
    } catch (e) { finish(); }
  }

  function isVisibleEl(el) {
    if (!el) return false;
    if (el.checkVisibility) {
      try {
        if (!el.checkVisibility({ checkVisibilityCSS: true })) return false;
      } catch (e) {}
    }
    if (el.offsetWidth || el.offsetHeight) return true;
    return !!(el.getClientRects && el.getClientRects().length);
  }

  // 只认账户按钮的精确文字（避免把 "LOGIN TO WATCH" 之类误当成已登出）
  function detectLoginState() {
    try {
      const bodyText = ((document.body && document.body.textContent) || "").toUpperCase();
      let quick = /MY ACCOUNT|LOG ?IN|SIGN ?IN|登录|登入|登錄/.test(bodyText);
      if (!quick && document.querySelector) {
        try {
          quick = !!document.querySelector(
            'a[href*="/auth/login"], a[href*="/my-account"], ' +
            '[data-testid*="Login"], [data-testid*="Account"], ' +
            '[aria-label*="login" i], [aria-label*="account" i]'
          );
        } catch (e) {}
      }
      if (!quick) return null;
      const scan = (nodes) => {
        let sawLogin = false;
        for (const el of nodes) {
          if (!isVisibleEl(el)) continue;
          const raw = (el.textContent || "").toUpperCase();
          const n = raw.replace(/[\s▾▼▴▲⌄^]/g, "");
          const href = el.getAttribute ? (el.getAttribute("href") || "") : "";
          if (href && /\/auth\/login(?:\/|\?|$)/i.test(href)) sawLogin = true;
          // 已登录时右上角账户入口指向 /my-account/（登录后的跳转目标）
          if (href && /\/my-account(?:\/|\?|$)/i.test(href)) return true;
          if (!n || n.length > 40) continue;
          if (n === "MYACCOUNT" || n === "我的账户" || n === "我的帳戶" || n === "我的账号" || n === "我的帳號") return true;
          if (n === "LOGIN" || n === "SIGNIN" || n === "登录" || n === "登入" || n === "登錄") sawLogin = true;
        }
        return sawLogin ? false : null;
      };
      // 账户/登录按钮不一定是 a/button，可能是带 data-testid 的 div；
      // 所以除了常规可点击元素，也把账号/登录特征元素一起扫描
      const nodes = [];
      try {
        for (const el of document.querySelectorAll("a, button, [role='button']")) nodes.push(el);
      } catch (e) {}
      for (const sel of [
        '[data-testid*="Account"], [data-testid*="Login"]',
        '[aria-label*="account" i], [aria-label*="login" i]',
        'header [class*="account" i], header [class*="login" i], nav [class*="account" i], nav [class*="login" i]',
      ]) {
        try {
          for (const el of document.querySelectorAll(sel)) nodes.push(el);
        } catch (e) {}
      }
      return scan(nodes);
    } catch (e) {}
    return null;
  }

  function showLogoutToast(text) {
    if (!loginToast) return;
    if (document.getElementById("rphk-logout-toast")) return;
    const box = document.createElement("div");
    box.id = "rphk-logout-toast";
    box.className = "rphk-ignore";
    box.setAttribute("role", "status");
    box.style.cssText = [
      "position:fixed!important", "left:16px!important", "bottom:16px!important",
      "z-index:2147483647!important", "max-width:330px!important",
      "padding:10px 12px!important", "border-radius:8px!important",
      "background:#1f2937!important", "color:#fff!important",
      "font:13px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif!important",
      "box-shadow:0 6px 24px rgba(0,0,0,.35)!important",
      "display:flex!important", "align-items:center!important", "gap:10px!important",
    ].join(";") + ";";
    const msg = document.createElement("span");
    msg.textContent = text || "⚠️ Racing Post 登录状态好像掉了，请检查右上角";
    const x = document.createElement("button");
    x.type = "button";
    x.textContent = "✕";
    x.setAttribute("aria-label", "关闭提示");
    x.style.cssText = "all:unset!important;cursor:pointer!important;color:#9ca3af!important;font-size:14px!important;line-height:1!important;padding:2px 4px!important;";
    x.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); box.remove(); });
    box.appendChild(msg);
    box.appendChild(x);
    (document.body || document.documentElement).appendChild(box);
    setTimeout(() => { if (box.isConnected) box.remove(); }, 5000);
  }

  function checkLoginState() {
    if (!loginToast || !loginStateReady) return;
    const ts = Date.now();
    if (ts - lastLoginCheck < 3000) return;
    lastLoginCheck = ts;
    const state = detectLoginState();
    if (state === null) return;
    const prev = storedLoginState;
    if (state === false) {
      if (prev === "1") {
        // 掉线：优先用掉线文案
        showLogoutToast();
        loginPromptedThisPage = true;
      } else if (loginAlways && !loginPromptedThisPage) {
        // 子选项：打开页面时未登录也提示
        showLogoutToast("⚠️ 当前未登录 Racing Post，请检查右上角");
        loginPromptedThisPage = true;
      }
    }
    const want = state ? "1" : "0";
    if (prev !== want) {
      storedLoginState = want;
      try { chrome.storage.local.set({ [LOGIN_KEY]: want }); } catch (e) {}
    }
  }

  // ---- 去广告：只隐藏广告位（不拦请求）。搜索框用的是站内脚本，不会受影响 ----
  // 2026-12：去掉仅靠 class/id 子串猜测的推广词规则（promo/sponsor/affiliate/offer/sponsored），
  // 减少误伤；data-testid 规则和明确的广告容器 / iframe 地址保留。博彩推广主要交给 hideOfferAncestor。
  const AD_CSS = `
ins.adsbygoogle, .adsbygoogle,
iframe[id^="google_ads_iframe"], iframe[name^="google_ads_iframe"],
iframe[src*="googlesyndication.com"], iframe[src*="doubleclick.net"], iframe[src*="googleadservices.com"],
iframe[src*="2mdn.net"], iframe[src*="adnxs.com"], iframe[src*="amazon-adsystem.com"],
iframe[src*="taboola.com"], iframe[src*="outbrain.com"], iframe[src*="criteo"], iframe[src*="moatads.com"],
iframe[src*="adsrvr.org"], iframe[src*="pubmatic.com"], iframe[src*="openx.net"],
iframe[src*="rubiconproject.com"], iframe[src*="casalemedia.com"], iframe[src*="adsafeprotected.com"],
iframe[src*="doubleverify.com"], iframe[src*="serving-sys.com"], iframe[src*="adroll.com"],
iframe[src*="sharethrough.com"],
[id^="div-gpt-ad"], [id*="google_ads_"], [data-google-query-id],
[data-ad-slot], [data-ad-client], [data-testid="ad"], [data-testid*="ad-slot"], [data-testid*="advert"],
[class^="ad-"], [class*=" ad-"], [class~="ad"], [id^="ad-"], [id~="ad"],
[class*="advert"], [id*="advert"],
[class*="gpt-ad"], [class*="dfp-ad"], [id*="dfp-ad"],
[data-testid*="promo" i],
[data-testid*="sponsor" i],
[data-testid*="affiliate" i],
[data-testid*="offer" i], [data-testid*="banner" i],
img[src*="offer" i], img[alt*="offer" i], img[src*="promo" i], img[alt*="promo" i],
img[src*="sponsor" i], img[alt*="sponsor" i], img[src*="advert" i], img[alt*="advert" i],
img[src*="coral" i], img[alt*="coral" i], img[src*="spreadex" i], img[alt*="spreadex" i],
img[src*="bet365" i], img[alt*="bet365" i], img[src*="betfair" i], img[alt*="betfair" i],
img[src*="ladbrokes" i], img[alt*="ladbrokes" i], img[src*="williamhill" i], img[alt*="william hill" i],
img[src*="paddypower" i], img[alt*="paddy power" i], img[src*="betfred" i], img[alt*="betfred" i],
img[src*="boylesports" i], img[alt*="boyle" i], img[src*="unibet" i], img[alt*="unibet" i],
img[src*="betmgm" i], img[alt*="betmgm" i], img[src*="kwiff" i], img[alt*="kwiff" i],
img[src*="grosvenor" i], img[alt*="grosvenor" i], img[src*="starsports" i], img[alt*="star sports" i],
img[src*="betvictor" i], img[alt*="betvictor" i], img[src*="skybet" i], img[alt*="skybet" i],
img[src*="betway" i], img[alt*="betway" i], img[src*="toeally" i], img[alt*="toeally" i],
img[src*="welcome" i], img[alt*="welcome" i], img[src*="free-bet" i], img[alt*="free bet" i],
img[src*="freebet" i],
img[srcset*="offer" i], img[srcset*="promo" i], img[srcset*="sponsor" i], img[srcset*="toeally" i],
img[srcset*="coral" i], img[srcset*="spreadex" i], img[srcset*="bet365" i], img[srcset*="betfair" i],
iframe[src*="googletagservices"], iframe[src*="googletagmanager"], iframe[src*="adservice"], iframe[src*="partnerpixels"],
iframe[src*="flashtalking"], iframe[src*="adstudio"], iframe[src*="adform"],
[class*="sponge-cell-ad" i], [id*="sponge-cell-ad" i], [class*="sponge-ad" i],
[data-testid="Container__SuccessBoxes"], [data-testid*="SuccessBox"],
[data-testid*="sponsored" i],
a[href*="coral.co.uk" i], a[href*="spreadex.com" i], a[href*="bet365.com" i], a[href*="betfair.com" i],
a[href*="ladbrokes.com" i], a[href*="williamhill.com" i], a[href*="paddypower.com" i], a[href*="betfred.com" i],
a[href*="boylesports.com" i], a[href*="unibet.com" i], a[href*="betmgm.com" i], a[href*="kwiff.com" i],
a[href*="grosvenor" i], a[href*="starsports" i], a[href*="betvictor" i], a[href*="skybet.com" i],
a[href*="betway.com" i], a[href*="toeally" i], a[href*="tote.co.uk" i],
.ab-modal, .ab-modal-centric, .ab-modal-background, .ab-modal-overlay,
.ab-modal-container, .ab-in-app-message,
[aria-label="Modal Message"][aria-modal="true"],
[data-ads], [data-ad] {
  display: none !important;
}`;

  const AD_SELECTOR = AD_CSS.slice(0, AD_CSS.indexOf("{"));
  // 已移除的 class/id 子串规则。只用于 ?rphk_audit 诊断，不再参与隐藏。
  const REMOVED_AD_RULES = [
    '[class*="promo" i]', '[id*="promo" i]',
    '[class*="sponsor" i]', '[id*="sponsor" i]',
    '[class*="affiliate" i]', '[id*="affiliate" i]',
    '[class*="offer" i]', '[id*="offer" i]',
    '[class*="sponsored" i]',
  ];

  function adAuditRequested() {
    try {
      return /[?&]rphk_audit(?:=1)?(?:&|$)/.test(location.search) ||
        /(?:^|[#&])rphk_audit(?:=1)?(?:&|$)/.test(location.hash);
    } catch (e) { return false; }
  }
  function adAuditRow(el, source, rule) {
    let cls = "";
    try { cls = typeof el.className === "string" ? el.className : (el.className && el.className.baseVal) || ""; } catch (e) {}
    let text = "";
    try { text = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50); } catch (e) {}
    return {
      source,
      rule,
      tag: el.tagName ? el.tagName.toLowerCase() : "",
      id: el.id || "",
      class: cls,
      testid: el.getAttribute ? (el.getAttribute("data-testid") || "") : "",
      visible: isVisibleEl(el),
      text,
    };
  }
  // 只读诊断：在 console 列出「当前 AD_SELECTOR 命中」和「已移除 class/id 规则本该命中」的元素。
  // 不修改页面。触发：网址加 ?rphk_audit=1，或在 console 执行 location.hash = "rphk_audit"。
  function runAdAudit() {
    const current = [];
    let currentCount = 0;
    try {
      const list = document.querySelectorAll(AD_SELECTOR);
      currentCount = list.length;
      for (const el of list) {
        if (current.length >= 200) break;
        current.push(adAuditRow(el, "current", "AD_SELECTOR"));
      }
    } catch (e) {}
    const removed = [];
    const removedCounts = {};
    for (const rule of REMOVED_AD_RULES) {
      let count = 0;
      try {
        const list = document.querySelectorAll(rule);
        count = list.length;
        for (const el of list) {
          if (removed.length >= 300) break;
          removed.push(adAuditRow(el, "removed", rule));
        }
      } catch (e) {}
      removedCounts[rule] = count;
    }
    const data = { page: pathNow(), cleanupOn: hideAds, removedRules: removedCounts, removed, currentCount, current };
    try {
      console.groupCollapsed("%c[RP-HK ad audit]", "font-weight:bold");
      console.log("cleanup on:", hideAds, "page:", pathNow());
      console.log("removed class/id rules (would match):", removedCounts);
      console.table(removed);
      console.log("current AD_SELECTOR matches:", currentCount);
      console.table(current);
      console.log("JSON:", JSON.stringify(data));
      console.groupEnd();
    } catch (e) {}
    return data;
  }
  let adAuditTimer = null;
  function scheduleAdAudit(delay) {
    if (!adAuditRequested()) return;
    clearTimeout(adAuditTimer);
    adAuditTimer = setTimeout(runAdAudit, delay || 2500);
  }

  // ---- 综合诊断（?rphk_diag=1 或 location.hash = "rphk_diag"）----
  function diagRequested() {
    try {
      return /[?&]rphk_diag(?:=1)?(?:&|$)/.test(location.search) ||
        /(?:^|[#&])rphk_diag(?:=1)?(?:&|$)/.test(location.hash);
    } catch (e) { return false; }
  }
  function collectUntranslatedNameLinks() {
    const out = [];
    const seen = new Set();
    const selectors = [
      'a[data-testid*="Horse"], a[data-testid*="Jockey"], a[data-testid*="Trainer"]',
      'a[href*="/profile/horse/"], a[href*="/profile/jockey/"], a[href*="/profile/trainer/"]',
    ];
    for (const sel of selectors) {
      let list = [];
      try { list = document.querySelectorAll(sel); } catch (e) {}
      for (const el of list) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (!isVisibleEl(el)) continue;
        const text = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!text || /[\u3400-\u9fff]/.test(text) || !/[A-Za-z]/.test(text)) continue;
        const tid = el.getAttribute ? (el.getAttribute("data-testid") || "") : "";
        const href = el.getAttribute ? (el.getAttribute("href") || "") : "";
        let type = "name";
        if (/horse/i.test(tid) || /\/profile\/horse\//.test(href)) type = "horse";
        else if (/jockey/i.test(tid) || /\/profile\/jockey\//.test(href)) type = "jockey";
        else if (/trainer/i.test(tid) || /\/profile\/trainer\//.test(href)) type = "trainer";
        out.push({ type, text: text.slice(0, 80), href });
        if (out.length >= 100) return out;
      }
    }
    return out;
  }
  function runDiagnostics() {
    const types = {};
    for (const e of entries) types[e.type] = (types[e.type] || 0) + 1;
    const data = {
      page: pathNow(),
      settings: { translate: translateOn, lang, tz8, cleanup: hideAds, loginToast, loginAlways },
      dict: { fullLoaded, entries: entries.length, types, raceEntries: raceEntries.length },
      missedJT: [...missed],
      untranslatedNameLinks: collectUntranslatedNameLinks(),
      candidates: diagCandidates.slice(0, 300),
    };
    try {
      chrome.storage.local.set({ rphkDiagCandidates: data.candidates, rphkDiagPage: pathNow() });
    } catch (e) {}
    try {
      console.groupCollapsed("%c[RP-HK diag]", "font-weight:bold");
      console.log("settings:", data.settings);
      console.log("dict:", data.dict);
      console.log("missed J:/T: names:", data.missedJT);
      console.table(data.candidates);
      console.table(data.untranslatedNameLinks);
      console.log("JSON:", JSON.stringify(data));
      console.groupEnd();
    } catch (e) {}
    return data;
  }
  let diagTimer = null;
  function scheduleDiag(delay) {
    if (!diagRequested()) return;
    clearTimeout(diagTimer);
    diagTimer = setTimeout(runDiagnostics, delay || 2500);
  }

  const adHidden = new Map(); // 元素 -> [原 display, 原 display priority]

  // Braze 的开屏广告会留一个 aria-label="Close Message" 的关闭按钮。
  // 除了用 CSS 隐藏，出现时自动点一次关闭，避免只遮住但页面仍被锁住。
  const BRAZE_CLOSE_SEL = 'button.ab-close-button[aria-label="Close Message"], [aria-label="Close Message"][role="button"]';
  function closeBrazeModal(root) {
    if (!hideAds) return;
    const scope = root && root.querySelectorAll ? root : document;
    const buttons = [];
    try {
      if (scope !== document && scope.matches && scope.matches(BRAZE_CLOSE_SEL)) buttons.push(scope);
      for (const el of scope.querySelectorAll(BRAZE_CLOSE_SEL)) buttons.push(el);
    } catch (e) { return; }
    for (const btn of buttons) {
      try {
        if (btn.__rphkBrazeClosed) continue;
        btn.__rphkBrazeClosed = true;
        btn.click();
      } catch (e) {}
    }
  }

  // CSS 有可能被站点 CSP 忽略，所以同一套选择器再用 JS 直接设 display:none
  function hideAdNodes(root) {
    if (!hideAds) return;
    closeBrazeModal(root);
    const scope = root && root.querySelectorAll ? root : document;
    const list = [];
    try {
      if (scope !== document && scope.matches && scope.matches(AD_SELECTOR)) list.push(scope);
      for (const el of scope.querySelectorAll(AD_SELECTOR)) list.push(el);
    } catch (e) { return; }
    for (const el of list) {
      if (adHidden.has(el)) continue;
      adHidden.set(el, [el.style.getPropertyValue("display"), el.style.getPropertyPriority("display")]);
      el.style.setProperty("display", "none", "important");
    }
  }

  function restoreHiddenAds() {
    for (const [el, prev] of adHidden) {
      try {
        if (prev[0]) el.style.setProperty("display", prev[0], prev[1] || "");
        else el.style.removeProperty("display");
      } catch (e) {}
    }
    adHidden.clear();
  }

  let adSheet = null; // 用 Constructable Stylesheet（document.adoptedStyleSheets）代替注入 <style>
  function applyAds() {
    const canAdopt = typeof CSSStyleSheet !== "undefined" && document && "adoptedStyleSheets" in document;
    if (hideAds) {
      if (canAdopt) {
        try {
          if (!adSheet) {
            adSheet = new CSSStyleSheet();
            adSheet.replaceSync(AD_CSS);
          }
          if (!document.adoptedStyleSheets.includes(adSheet)) {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, adSheet];
          }
          const old = document.getElementById("rphk-hide-ads");
          if (old) old.remove();
        } catch (e) { adSheet = null; }
      }
      if (!canAdopt || !adSheet) {
        let st = document.getElementById("rphk-hide-ads");
        if (!st) {
          st = document.createElement("style");
          st.id = "rphk-hide-ads";
          st.textContent = AD_CSS;
          (document.head || document.documentElement).appendChild(st);
        }
      }
    } else {
      if (adSheet) {
        try {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter((s) => s !== adSheet);
        } catch (e) {}
        adSheet = null;
      }
      const st = document.getElementById("rphk-hide-ads");
      if (st) st.remove();
    }
    if (hideAds) hideAdNodes(document);
    else restoreHiddenAds();
  }

  // ---- 段落换行：Racing Post 把赛事条件全塞同一行，给每条条件加换行 ----
  const FORMAT_CSS = `
[data-testid="Container__RaceConditionsContent"] > span,
[data-testid="Container__RaceConditionsContent"] > div > span {
  display: block !important;
  margin-bottom: 2px;
}
`;
  function applyFormat() {
    // 3 = 默认功能：赛事条件自动换行，不设开关
    let st = document.getElementById("rphk-format");
    if (!st) {
      st = document.createElement("style");
      st.id = "rphk-format";
      st.textContent = FORMAT_CSS;
      (document.head || document.documentElement).appendChild(st);
    }
  }

  function start() {
    if (observer) return;
    lastPath = pathNow();
    missed.clear();
    resetDiag();
    try {
      chrome.storage.local.set({ missedNames: [], rphkDiagCandidates: [], rphkDiagPage: pathNow() });
    } catch (e) {}
    if (translateOn || hideAds) scanRoot(document.body);
    if (translateOn || hideAds || loginToast) {
      observer = new MutationObserver((muts) => {
        pendingMuts.push(...muts);
        clearTimeout(timer);
        timer = setTimeout(flushMutations, 180);
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    applyAds();
    applyFormat();
    checkLoginState();
    scheduleAdAudit();
    scheduleDiag();
  }

  function stop() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    clearTimeout(timer);
    timer = null;
    clearTimeout(missedTimer);
    missedTimer = null;
    clearTimeout(adAuditTimer);
    adAuditTimer = null;
    clearTimeout(diagTimer);
    diagTimer = null;
    clearTimeout(diagWriteTimer);
    diagWriteTimer = null;
    restoreAll();
  }

  // ---- 按需加载完整词典：术语包（dict_terms.js，~3KB）始终加载；
  //      4MB 的 dict_full.json 只在赛马相关页面 fetch ----
  let fullLoaded = !!window.__RP_DICT__;
  let fullLoading = false;
  let fullWaiters = [];
  function pathNow() {
    try { return (location && location.pathname) || ""; } catch (e) { return ""; }
  }
  function needsFullDict(p) {
    if (p == null) p = pathNow();
    return p === "" || p === "/" || /^\/(?:racecards|results|profile|statistics)(?:\/|$)/i.test(p);
  }
  function ensureFullDict(cb, force) {
    if (fullLoaded) { if (cb) cb(); return; }
    if (fullLoading) { if (cb) fullWaiters.push(cb); return; }
    if (!force && !needsFullDict()) { if (cb) cb(); return; }
    fullLoading = true;
    const done = () => {
      fullLoading = false;
      const waiters = fullWaiters;
      fullWaiters = [];
      if (cb) { try { cb(); } catch (e) {} }
      for (const f of waiters) { try { f(); } catch (e) {} }
    };
    try {
      const url = (chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL("dict_full.json") : "";
      if (!url || typeof fetch !== "function") { done(); return; }
      fetch(url)
        .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then((data) => { buildIndex(data); fullLoaded = true; })
        .catch(() => {})
        .then(done);
    } catch (e) { done(); }
  }
  // ---- 中文搜索建议：输入中文时，用反向词典把中文名对应到英文名 ----
  const SEARCH_TYPE_LABEL = { horse: "马", jockey: "骑师", trainer: "练马师" };
  let searchPanel = null;
  let searchPanelInput = null;
  let searchRows = [];
  let searchComposing = false;
  let searchListenersAdded = false;

  function isSiteSearchInput(el) {
    if (!el || el.tagName !== "INPUT") return false;
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "search") return true;
    const label = (el.getAttribute("placeholder") || "") + " " + (el.getAttribute("aria-label") || "");
    if (/search|horses?|jockeys?|trainers?|搜索|马匹|骑师|练马师/i.test(label)) return true;
    const form = el.closest && el.closest("form");
    if (form && /search/i.test((form.getAttribute("role") || "") + " " + (form.className || "") + " " + (form.id || ""))) return true;
    return false;
  }

  function getChineseSearchIndex() {
    if (searchIndex) return searchIndex;
    const seen = new Set();
    searchIndex = [];
    for (const e of entries) {
      if (!SEARCH_TYPE_LABEL[e.type]) continue;
      const key = e.type + "|" + String(e.en).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      searchIndex.push(e);
    }
    return searchIndex;
  }

  function findChineseSearch(q) {
    const needle = String(q || "").trim().toLowerCase();
    if (!needle) return [];
    const out = [];
    for (const e of getChineseSearchIndex()) {
      let score = 99;
      for (const name of [e.cn, e.hk]) {
        if (!name) continue;
        const s = String(name).toLowerCase();
        if (s === needle) score = Math.min(score, 0);
        else if (s.startsWith(needle)) score = Math.min(score, 1);
        else if (s.includes(needle)) score = Math.min(score, 2);
      }
      if (score < 99) {
        out.push({
          en: e.en,
          type: e.type,
          zh: lang === "zh-HK" ? (e.hk || e.cn) : (e.cn || e.hk),
          score,
        });
      }
    }
    out.sort((a, b) => a.score - b.score || a.zh.length - b.zh.length || a.en.localeCompare(b.en));
    return out.slice(0, 12);
  }

  function hideChineseSearch() {
    if (searchPanel && searchPanel.parentNode) searchPanel.parentNode.removeChild(searchPanel);
    searchPanel = null;
    searchPanelInput = null;
    searchRows = [];
  }

  function placeChineseSearch(input) {
    if (!searchPanel || !input || !input.getBoundingClientRect) return;
    try {
      const r = input.getBoundingClientRect();
      const vw = window.innerWidth || 1200;
      const width = Math.min(Math.max(r.width, 340), Math.max(200, vw - 16));
      const left = Math.max(8, Math.min(r.left, vw - width - 8));
      searchPanel.style.left = left + "px";
      searchPanel.style.top = Math.max(8, r.bottom + 6) + "px";
      searchPanel.style.width = width + "px";
    } catch (e) {}
  }

  function showChineseSearch(input, rows) {
    if (!document.body) return;
    hideChineseSearch();
    const panel = document.createElement("div");
    panel.id = "rphk-cn-search";
    panel.className = "rphk-ignore";
    panel.setAttribute("role", "listbox");
    panel.style.cssText = [
      "position:fixed", "z-index:2147483647", "max-height:360px", "overflow:auto",
      "background:#fff", "color:#111", "border:1px solid #d5d5d5", "border-radius:8px",
      "box-shadow:0 8px 28px rgba(0,0,0,.22)", "box-sizing:border-box", "display:block",
      "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",
      "text-align:left",
    ].join(";");
    const title = document.createElement("div");
    title.textContent = "中文搜索 · 选择要搜索的马 / 骑师 / 练马师";
    title.style.cssText = "padding:7px 12px;border-bottom:1px solid #eee;color:#666;font-size:11px;line-height:1.4;";
    panel.appendChild(title);
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.textContent = "没有匹配的中文名";
      empty.style.cssText = "padding:10px 12px;color:#777;font-size:12px;";
      panel.appendChild(empty);
    } else {
      for (const row of rows) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "option");
        btn.style.cssText = [
          "display:flex", "align-items:baseline", "gap:8px", "width:100%",
          "padding:8px 12px", "border:0", "border-bottom:1px solid #f2f2f2",
          "background:#fff", "color:#111", "cursor:pointer", "text-align:left",
          "font:13px/1.35 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",
        ].join(";");
        const zh = document.createElement("span");
        zh.textContent = row.zh;
        zh.style.cssText = "font-weight:600;color:#111;";
        const meta = document.createElement("span");
        meta.textContent = SEARCH_TYPE_LABEL[row.type] + " · " + row.en;
        meta.style.cssText = "color:#777;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        btn.appendChild(zh);
        btn.appendChild(meta);
        btn.addEventListener("mousedown", (e) => e.preventDefault());
        btn.addEventListener("mouseenter", () => { btn.style.background = "#f4f6f8"; });
        btn.addEventListener("mouseleave", () => { btn.style.background = "#fff"; });
        btn.addEventListener("click", () => chooseChineseSearch(input, row.en));
        panel.appendChild(btn);
      }
    }
    document.body.appendChild(panel);
    searchPanel = panel;
    searchPanelInput = input;
    searchRows = rows;
    placeChineseSearch(input);
  }

  function handleChineseSearchInput(input) {
    const q = String(input.value || "").trim();
    if (!/[\u3400-\u9fff\uf900-\ufaff]/.test(q)) {
      hideChineseSearch();
      return;
    }
    if (!fullLoaded) hideChineseSearch();
    ensureFullDict(() => {
      if (!document.body || !document.body.contains(input)) return;
      if (String(input.value || "").trim() !== q) return;
      showChineseSearch(input, findChineseSearch(q));
    }, true);
  }

  function chooseChineseSearch(input, en) {
    hideChineseSearch();
    try {
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      if (desc && desc.set) desc.set.call(input, en);
      else input.value = en;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.focus();
    } catch (e) {
      return;
    }
    setTimeout(() => {
      try {
        const form = input.form || (input.closest && input.closest("form"));
        if (form && typeof form.requestSubmit === "function") {
          form.requestSubmit();
          return;
        }
        const ev = new KeyboardEvent("keydown", {
          key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true,
        });
        input.dispatchEvent(ev);
      } catch (e) {}
    }, 120);
  }

  function initChineseSearch() {
    if (searchListenersAdded || !document.addEventListener) return;
    searchListenersAdded = true;
    document.addEventListener("compositionstart", (e) => {
      if (isSiteSearchInput(e.target)) searchComposing = true;
    }, true);
    document.addEventListener("compositionend", (e) => {
      if (!isSiteSearchInput(e.target)) return;
      searchComposing = false;
      handleChineseSearchInput(e.target);
    }, true);
    document.addEventListener("input", (e) => {
      if (!isSiteSearchInput(e.target) || searchComposing) return;
      handleChineseSearchInput(e.target);
    }, true);
    document.addEventListener("keydown", (e) => {
      if (!isSiteSearchInput(e.target)) return;
      if (e.key === "Escape") {
        hideChineseSearch();
        return;
      }
      if (e.key === "Enter" && searchPanel && searchPanelInput === e.target && searchRows.length) {
        e.preventDefault();
        e.stopPropagation();
        chooseChineseSearch(e.target, searchRows[0].en);
      }
    }, true);
    document.addEventListener("mousedown", (e) => {
      if (searchPanel && !searchPanel.contains(e.target) && e.target !== searchPanelInput) hideChineseSearch();
    }, true);
    if (!window.addEventListener) return;
    window.addEventListener("scroll", () => {
      if (searchPanel && searchPanelInput) placeChineseSearch(searchPanelInput);
    }, true);
    window.addEventListener("resize", () => {
      if (searchPanel && searchPanelInput) placeChineseSearch(searchPanelInput);
    });
  }

  let lastPath = pathNow();
  function maybeLoadFullForPath() {
    const p = pathNow();
    if (p === lastPath) return;
    lastPath = p;
    // 新的页面（含 SPA 路由）→ 子选项允许再提示一次“未登录”
    loginPromptedThisPage = false;
    lastLoginCheck = 0;
    resetDiag();
    try { chrome.storage.local.set({ rphkDiagCandidates: [], rphkDiagPage: p }); } catch (e) {}
    if (!fullLoaded && !fullLoading && translateOn && needsFullDict(p)) {
      ensureFullDict(() => { if (translateOn && fullLoaded) rerender(); });
    }
  }

  function rerender() {
    stop();
    if (translateOn) ensureFullDict(start);
    else start();
  }

  chrome.storage.sync.get({ translate: true, lang: "zh-CN", tz8: true, hideAds: true, loginToast: true, loginAlways: false }, (v) => {
    translateOn = v.translate !== false;
    lang = v.lang === "zh-HK" ? "zh-HK" : "zh-CN";
    tz8 = v.tz8 !== false;
    hideAds = v.hideAds !== false;
    loginToast = v.loginToast !== false;
    loginAlways = v.loginAlways === true;
    loadLoginState(() => {
      if (translateOn) ensureFullDict(start);
      else start();
    });
  });

  // 只读诊断的另一种触发方式：在 console 里 location.hash = "rphk_audit"
  try {
    if (window.addEventListener) {
      window.addEventListener("hashchange", () => {
        scheduleAdAudit(800);
        scheduleDiag(800);
      });
    }
  } catch (e) {}

  initChineseSearch();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    let dirty = false;
    if (changes.translate) {
      translateOn = changes.translate.newValue !== false;
      dirty = true;
    }
    if (changes.lang) {
      lang = changes.lang.newValue === "zh-HK" ? "zh-HK" : "zh-CN";
      dirty = true;
    }
    if (changes.tz8) {
      tz8 = changes.tz8.newValue !== false;
      dirty = true;
    }
    if (changes.hideAds) {
      hideAds = changes.hideAds.newValue !== false;
      dirty = true;
    }
    if (changes.loginToast) {
      loginToast = changes.loginToast.newValue !== false;
      dirty = true;
      if (!loginToast) {
        // 关闭提示时清掉记录，重新打开时不会因为期间掉线补弹
        storedLoginState = null;
        try { chrome.storage.local.remove(LOGIN_KEY); } catch (e) {}
        try { sessionStorage.removeItem(LOGIN_KEY); } catch (e) {}
      } else {
        loginPromptedThisPage = false;
        lastLoginCheck = 0;
      }
    }
    if (changes.loginAlways) {
      loginAlways = changes.loginAlways.newValue === true;
      loginPromptedThisPage = false;
      lastLoginCheck = 0;
      dirty = true;
    }
    if (dirty) rerender();
  });
})();
