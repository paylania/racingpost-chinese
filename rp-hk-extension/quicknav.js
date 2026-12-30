// 右上角直播跳转条：sky / rtv / itv 三个链接
// 不动原来的汉化逻辑（dict.js / content.js），只独立注入一个小浮动条。
(() => {
  const LINKS = [
    { label: "sky", url: "https://freestreams-live1k.pk/sky-sports-racing/", tip: "Sky Sports Racing" },
    { label: "rtv", url: "https://freestreams-live1k.pk/racinguk/", tip: "Racing TV" },
    { label: "itv", url: "https://freestreams-live1k.pk/itv4/", tip: "ITV4" }
  ];

  if (document.getElementById("cs-quicknav")) return;

  const bar = document.createElement("div");
  bar.id = "cs-quicknav";
  bar.setAttribute("aria-label", "直播跳转");
  bar.style.cssText = [
    "position:fixed", "top:10px", "right:10px", "z-index:2147483647",
    "display:flex", "gap:6px", "padding:4px", "border-radius:10px",
    "background:rgba(10,15,25,.82)", "box-shadow:0 2px 10px rgba(0,0,0,.35)",
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",
    "line-height:1", "user-select:none"
  ].join(";");

  const here = location.pathname.replace(/\/+$/, "");
  for (const item of LINKS) {
    const a = document.createElement("a");
    a.href = item.url;
    a.textContent = item.label;
    a.title = item.tip;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.cssText = [
      "display:inline-block", "padding:5px 12px", "border-radius:7px",
      "color:#fff", "background:rgba(255,255,255,.08)",
      "border:1px solid rgba(255,255,255,.18)",
      "text-decoration:none", "font-size:13px", "font-weight:600",
      "letter-spacing:.3px"
    ].join(";");
    if (here === new URL(item.url).pathname.replace(/\/+$/, "")) {
      a.style.background = "#e11d48";
      a.style.borderColor = "transparent";
    }
    a.addEventListener("mouseenter", () => { a.style.background = "rgba(255,255,255,.22)"; });
    a.addEventListener("mouseleave", () => {
      a.style.background = (here === new URL(item.url).pathname.replace(/\/+$/, "")) ? "#e11d48" : "rgba(255,255,255,.08)";
    });
    bar.appendChild(a);
  }

  const mount = () => (document.body || document.documentElement).appendChild(bar);
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();
