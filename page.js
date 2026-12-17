for (const b of document.querySelectorAll("button")) b.onclick = async () => {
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
