// 在线阅读的记录：读到哪一章哪一页、哪几章读完了、哪几天读过。只存在读者自己浏览器的 localStorage 里，不上传。
// 首页、阅读目录页（/read/<书>/）和每一章的页面都用它。记录的样子：
//   { at: { sec: "3", page: 5, label: "第三章 一步步改进" }, done: { "3": "2026-12-25" }, days: ["2026-12-25"] }
// at 是“接着读”要回到的地方：平时是最后翻到的那一页，一章读完盖了章，就指向下一章的开头。
(function () {
  var key = function (b) { return "lixiang-read-" + b; };
  var load = function (b) { try { return JSON.parse(localStorage.getItem(key(b))) || {}; } catch (e) { return {}; } };
  var save = function (b, r) { try { localStorage.setItem(key(b), JSON.stringify(r)); } catch (e) {} };
  var today = function () { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  var count = function (r) { return Object.keys(r.done || {}).length; };
  var each = function (sel, f, root) { Array.prototype.forEach.call((root || document).querySelectorAll(sel), f); };

  // “在线阅读”按钮：读过的话改成“接着读”，直接回到上次那一页
  each("[data-resume]", function (a) {
    var at = load(a.dataset.resume).at;
    if (!at) return;
    a.href = a.dataset.base + at.sec + "/" + (at.page > 1 ? "#p" + at.page : "");
    a.querySelector("b").textContent = "接着读";
    a.querySelector("small").textContent = at.label + (at.page > 1 ? " · 第 " + at.page + " 页" : "");
  });

  // 阅读目录页：社员牌上的章、目录里读完的和读到的那一章
  var pai = document.querySelector(".pai");
  if (pai) {
    var book = pai.dataset.book, rec = load(book), done = rec.done || {}, n = 0, total = 0;
    each(".zhang", function (z) {
      total++;
      if (!(z.dataset.sec in done)) return;
      n++; z.classList.add("on"); z.title = done[z.dataset.sec] + " 读完";
    }, pai);
    each(".rtoc a[data-sec]", function (a) {
      if (a.dataset.sec in done) a.classList.add("done");
      if (rec.at && rec.at.sec === a.dataset.sec) a.classList.add("here");
    });
    var days = (rec.days || []).length;
    pai.querySelector(".say").textContent = (n === 0 ? "读完一章，拉到章末，就盖一个章。"
      : n < total ? "盖了 " + n + " 个章，还差 " + (total - n) + " 个。" : "盖满了。你就是运筹社的第九个人了。")
      + (days > 1 ? "一共读了 " + days + " 天。" : "");
    var clear = pai.querySelector("button");
    clear.hidden = !rec.at && n === 0;
    clear.onclick = function () {
      if (!confirm("清除这台设备上的阅读记录？盖过的章也会一起清掉。")) return;
      try { localStorage.removeItem(key(book)); } catch (e) {}
      location.reload();
    };
  }

  // 一章的页面：记下读到第几页；拉到章末，盖这一章的章
  var main = document.querySelector(".reader");
  if (!main) return;
  var b = main.dataset.book, sec = main.dataset.sec, pages = main.querySelectorAll(".pg");
  var pos = document.querySelector("#rpos"), line = document.querySelector(".rbar i"), jump = document.querySelector(".rjump");
  var r = load(b), last = r.at && r.at.sec === sec ? r.at.page : 1;
  // 上次读到这一章的中间、这次又从头打开：先不改记录，给一个“跳过去”的提示，等读者自己翻动了再记
  var moved = !!location.hash || last === 1, cur = 0;
  if (!moved && last <= pages.length) {
    jump.textContent = "上次读到第 " + last + " 页，点这里跳过去";
    jump.href = "#p" + last; jump.hidden = false;
    jump.onclick = function () { jump.hidden = true; };
    setTimeout(function () { jump.hidden = true; }, 12000);
  }
  var mark = function () {
    var at = innerHeight * 0.4, k = 0;
    for (var i = 0; i < pages.length; i++) if (pages[i].getBoundingClientRect().top <= at) k = i;
    if (k + 1 === cur) return;
    cur = k + 1;
    pos.textContent = cur + " / " + pages.length;
    line.style.width = 100 * cur / pages.length + "%";
    if (!moved) return;
    var rec = load(b), t = today();
    rec.at = { sec: sec, page: cur, label: main.dataset.label };
    // 这一章盖过章、又翻到了最后一页：下次“接着读”从下一章开始
    if (cur === pages.length && (rec.done || {})[sec] && main.dataset.next) rec.at = { sec: main.dataset.next, page: 1, label: main.dataset.nextLabel };
    if ((rec.days || []).indexOf(t) < 0) rec.days = (rec.days || []).concat(t);
    save(b, rec);
  };
  addEventListener("scroll", function () { moved = true; mark(); }, { passive: true });
  addEventListener("load", mark); mark();

  var seal = document.querySelector(".seal");
  if (!seal) return;
  var total2 = +seal.dataset.total, say = seal.querySelector("p");
  var tell = function (rec, fresh) {
    var n = count(rec);
    say.textContent = (fresh ? "社员牌上盖了第 " + n + " 个章" : "这一章的章已经盖过了")
      + (n < total2 ? "，还差 " + (total2 - n) + " 个。" : "，全盖满了。你就是运筹社的第九个人了。");
  };
  if ((r.done || {})[sec]) { seal.classList.add("on", "old"); tell(r, false); return; }
  var stamp = function () {
    var rec = load(b);
    rec.done = rec.done || {}; rec.done[sec] = today();
    if (main.dataset.next) rec.at = { sec: main.dataset.next, page: 1, label: main.dataset.nextLabel };
    save(b, rec); seal.classList.add("on"); tell(rec, true);
  };
  if (!("IntersectionObserver" in window)) {  // 老浏览器：自己看章有没有进到屏幕里
    var seen = function () {
      if (seal.getBoundingClientRect().top > innerHeight * 0.8) return;
      removeEventListener("scroll", seen); stamp();
    };
    addEventListener("scroll", seen, { passive: true }); seen();
    return;
  }
  new IntersectionObserver(function (es, ob) {
    if (!es[0].isIntersecting) return;
    ob.disconnect(); stamp();
  }, { threshold: 0.6 }).observe(seal);
})();
