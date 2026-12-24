for (const b of document.querySelectorAll(".code > button")) b.onclick = async () => {
  const text = b.parentElement.querySelector("code").textContent;
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const t = document.createElement("textarea");
    t.value = text; document.body.append(t); t.select();
    ok = document.execCommand("copy"); t.remove();
  }
  b.textContent = ok ? "已复制" : "请手动选中复制"; b.classList.toggle("ok", ok);
  setTimeout(() => { b.textContent = "复制"; b.classList.remove("ok"); }, 1800);
};
const links = [...document.querySelectorAll("nav a")];
const parts = links.map(a => document.querySelector(a.hash));
const mark = () => {
  const line = innerHeight * 0.3;
  let k = 0;
  parts.forEach((p, i) => { if (p.getBoundingClientRect().top <= line) k = i; });
  links.forEach((a, i) => a.classList.toggle("on", i === k));
};
addEventListener("scroll", mark, { passive: true }); addEventListener("load", mark); mark();
// 目录比屏幕长（桌面竖排、手机横排）时，让当前一项留在目录的可见范围里
const nav = document.querySelector("nav");
let shown = -1;
const keep = () => {
  const k = links.findIndex(a => a.classList.contains("on"));
  if (k < 0 || k === shown) return;
  shown = k;
  const a = links[k], wide = nav.scrollWidth > nav.clientWidth;
  const [pos, size, view, at] = wide ? [a.offsetLeft, a.offsetWidth, nav.clientWidth, nav.scrollLeft]
                                     : [a.offsetTop, a.offsetHeight, nav.clientHeight, nav.scrollTop];
  if (pos < at + 40 || pos + size > at + view - 40) nav[wide ? "scrollLeft" : "scrollTop"] = pos - view / 2;
};
addEventListener("scroll", keep, { passive: true }); addEventListener("load", keep); keep();
