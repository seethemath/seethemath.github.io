// 运筹社招新小测（/rushe/）：八道二选一的小题，看最像八个人里的谁。题目和八个人的文字在 build.py 的 QUIZ、QUIZ_CAST，
// 由页面里的 <script id="lx-data"> 带过来。全在浏览器里算，不上传；结果只在点“当我的搭档”时写进社员牌的记录（见 read.js）。
(function () {
  var D = JSON.parse(document.getElementById("lx-data").textContent), main = document.querySelector(".quiz");
  var ti = main.querySelector(".ti"), guo = main.querySelector(".guo"), opts = ti.querySelectorAll("button");
  var votes, k;
  var key = "lixiang-read-" + D.book;
  var load = function () { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } };
  var ask = function () {
    var q = D.quiz[k];
    ti.querySelector(".ji").textContent = (k + 1) + " / " + D.quiz.length;
    ti.querySelector("h2").textContent = q.q;
    opts[0].textContent = q.a; opts[1].textContent = q.b;
  };
  var result = function () {
    // 每个答案给一个字母投票，靠前的题分量略重（用来分出并列）；哪个人的四个字母得票最多就是谁
    var best = null, top = -1;
    D.cast.forEach(function (p) {
      var s = 0;
      votes.forEach(function (v, i) { if (p.type.indexOf(v) >= 0) s += 1 + (D.quiz.length - i) * 0.01; });
      if (s > top) { top = s; best = p; }
    });
    return best;
  };
  var show = function (p) {
    ti.hidden = true; guo.hidden = false;
    guo.querySelector("img").src = D.root + "img/" + p.key + "-da.png"; guo.querySelector("img").alt = p.name;
    guo.querySelector("h2").textContent = p.name;
    guo.querySelector(".hao").textContent = p.title;
    guo.querySelector(".kou").textContent = "“" + p.quote + "”";
    guo.querySelector(".shuo").textContent = p.about;
    var da = guo.querySelector(".da");
    da.textContent = "让" + p.name + "当我社员牌上的搭档"; da.disabled = false;
    da.onclick = function () {
      var r = load(); r.pal = p.key;
      try { localStorage.setItem(key, JSON.stringify(r)); } catch (e) {}
      da.textContent = p.name + "已经在你的社员牌上了"; da.disabled = true;
    };
    guo.querySelector(".fen").onclick = function () { window.lxShare("ce", { who: p, name: load().ming || "" }); };
    guo.scrollIntoView({ block: "nearest" });
  };
  var start = function () { votes = []; k = 0; guo.hidden = true; ti.hidden = false; ask(); };
  [0, 1].forEach(function (i) {
    opts[i].onclick = function () {
      var q = D.quiz[k];
      votes.push(i ? q.lb : q.la); k++;
      if (k < D.quiz.length) ask(); else show(result());
    };
  });
  guo.querySelector(".zai button").onclick = start;
  start();
})();
