const cb = document.getElementById("translate");
const langSel = document.getElementById("lang");
const tz8cb = document.getElementById("tz8");
const hideAdsCb = document.getElementById("hideAds");
const loginToastCb = document.getElementById("loginToast");
const loginAlwaysCb = document.getElementById("loginAlways");

function syncLangEnabled() {
  langSel.disabled = !cb.checked;
}
function syncLoginSub() {
  loginAlwaysCb.disabled = !loginToastCb.checked;
  loginAlwaysCb.parentElement.classList.toggle("disabled", !loginToastCb.checked);
}

chrome.storage.sync.get({ translate: true, lang: "zh-CN", tz8: true, hideAds: true, loginToast: true, loginAlways: false }, (v) => {
  cb.checked = v.translate !== false;
  langSel.value = v.lang === "zh-HK" ? "zh-HK" : "zh-CN";
  tz8cb.checked = v.tz8 !== false;
  hideAdsCb.checked = v.hideAds !== false;
  loginToastCb.checked = v.loginToast !== false;
  loginAlwaysCb.checked = v.loginAlways === true;
  syncLangEnabled();
  syncLoginSub();
});

cb.addEventListener("change", () => {
  chrome.storage.sync.set({ translate: cb.checked });
  syncLangEnabled();
});

hideAdsCb.addEventListener("change", () => {
  chrome.storage.sync.set({ hideAds: hideAdsCb.checked });
});

tz8cb.addEventListener("change", () => {
  chrome.storage.sync.set({ tz8: tz8cb.checked });
});

loginToastCb.addEventListener("change", () => {
  chrome.storage.sync.set({ loginToast: loginToastCb.checked });
  syncLoginSub();
});

loginAlwaysCb.addEventListener("change", () => {
  chrome.storage.sync.set({ loginAlways: loginAlwaysCb.checked });
});

langSel.addEventListener("change", () => {
  chrome.storage.sync.set({ lang: langSel.value });
});

// 诊断：本页 J:/T: 漏翻名单 + 结构化的候选（text/testid/class/父链/reason）
const copyBtn = document.getElementById("copyMissed");
const copyDiagBtn = document.getElementById("copyDiag");
let missedList = [];
let diagCandidates = [];
let diagPage = "";
chrome.storage.local.get({ missedNames: [], rphkDiagCandidates: [], rphkDiagPage: "" }, (v) => {
  missedList = Array.isArray(v.missedNames) ? v.missedNames : [];
  diagCandidates = Array.isArray(v.rphkDiagCandidates) ? v.rphkDiagCandidates : [];
  diagPage = typeof v.rphkDiagPage === "string" ? v.rphkDiagPage : "";
  copyBtn.style.display = missedList.length ? "inline-block" : "none";
  copyDiagBtn.style.display = (diagPage || diagCandidates.length || missedList.length) ? "inline-block" : "none";
});
copyBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(missedList.join("\n")).then(() => {
    copyBtn.textContent = "已复制";
  });
});
copyDiagBtn.addEventListener("click", () => {
  const payload = { page: diagPage, missedNames: missedList, candidates: diagCandidates };
  navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => {
    copyDiagBtn.textContent = "已复制诊断 JSON";
    setTimeout(() => { copyDiagBtn.textContent = "复制诊断 JSON"; }, 1500);
  });
});
