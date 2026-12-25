// 分享图：社员牌、读完一章的小卡、入社证书、招新小测的结果。全在读者自己的浏览器里用 canvas 画，不上传。
// 用法：lxShare(kind, info)，kind 是 "pai"、"zhang"、"zheng"、"ce"；画好以后弹出窗口，可以长按保存、下载或者调系统的分享。
// 页面里 <script id="lx-data"> 的数据（书名、各章的章和一句话、八个人、回到网站根目录的前缀）由 build.py 写好。
(function () {
  var D = JSON.parse(document.getElementById("lx-data").textContent);
  var W = 1080, H = 1440, NAVY = "#16324A", PAPER = "#FBF8F2", SEAL = "#C4452D", ORANGE = "#E69F00", SOFT = "#5F6B76", TEAL = "#4A9390";
  var SANS = '"Source Han Sans SC","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  var KAI = '"Lixiang Book","Kaiti SC","STKaiti","KaiTi",serif', SONG = '"Lixiang Sub","Songti SC","STSong","SimSun",serif';

  var image = function (src) {
    return new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = D.root + src; });
  };
  var fonts = function () {  // 等章和书名用的字体装好再画，否则 canvas 会用系统字体
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var all = D.name + D.sub + D.slogan + (D.secs || []).map(function (s) { return s.seal + s.line; }).join("") + (D.cast || D.faces || []).map(function (c) { return c.name + (c.quote || ""); }).join("") + "入社证书“”";
    return Promise.all([document.fonts.load('40px "Lixiang Book"', all), document.fonts.load('40px "Lixiang Sub"', all)]).catch(function () {});
  };
  var box = function (c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  var write = function (c, s, x, y, font, color, align) { c.font = font; c.fillStyle = color; c.textAlign = align || "left"; c.textBaseline = "alphabetic"; c.fillText(s, x, y); };
  var wrap = function (c, s, x, y, width, lead, font, color, align) {  // 一个字一个字地折行，返回最后一行下面的 y
    c.font = font; var line = "";
    for (var i = 0; i < s.length; i++) {
      if (c.measureText(line + s[i]).width > width && line) { write(c, line, x, y, font, color, align); line = ""; y += lead; }
      line += s[i];
    }
    write(c, line, x, y, font, color, align); return y + lead;
  };
  var rand = function (seed) { return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; };
  var hash = function (s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; };

  // 一枚章：方的，两个字竖排。盖过的是朱红，边上有点毛、印泥有深有浅，略歪一点；没盖的是灰色虚线框
  var seal = function (c, cx, cy, size, text, on) {
    var pad = Math.ceil(size * 0.3), n = size + 2 * pad, off = document.createElement("canvas"), k = off.getContext("2d");
    off.width = off.height = n;
    var rnd = rand(hash(text)), color = on ? SEAL : "#C9CFD5", lw = size * (on ? 0.055 : 0.022);
    k.translate(n / 2, n / 2); if (on) k.rotate((rnd() - 0.5) * 0.24);
    k.strokeStyle = color; k.lineWidth = lw; if (!on) k.setLineDash([size * 0.07, size * 0.06]);
    box(k, -size / 2 + lw, -size / 2 + lw, size - 2 * lw, size - 2 * lw, size * 0.12); k.stroke();
    if (on) { k.fillStyle = "rgba(196,69,45,.05)"; k.fill(); }
    k.font = "400 " + size * 0.37 + "px " + KAI; k.fillStyle = color; k.textAlign = "center"; k.textBaseline = "middle";
    k.fillText(text[0], 0, -size * 0.19); k.fillText(text[1], 0, size * 0.2);
    if (on) {  // 印泥没沾匀的小白点
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = "destination-out";
      for (var i = 0; i < size * 1.6; i++) { k.globalAlpha = 0.25 + rnd() * 0.6; k.beginPath(); k.arc(rnd() * n, rnd() * n, rnd() * size * 0.016 + 0.4, 0, 7); k.fill(); }
    }
    c.drawImage(off, cx - n / 2, cy - n / 2);
  };

  // 底下一条：书名、网址，带不带二维码
  var foot = function (c, qr, url, line) {
    c.fillStyle = "rgba(22,50,74,.12)"; c.fillRect(80, 1262, W - 160, 2);
    write(c, D.name, 84, 1352, "400 66px " + KAI, NAVY);
    write(c, D.sub, 84 + c.measureText(D.name).width + 22, 1348, "400 32px " + SONG, SOFT);
    write(c, line, 86, 1400, "400 26px " + SANS, SOFT);
    if (qr) { c.drawImage(qr, 856, 1284, 136, 136); } else write(c, url, W - 84, 1400, "500 28px " + SANS, NAVY, "right");
  };
  var done = function (rec) { return D.secs.filter(function (s) { return (rec.done || {})[s.key]; }); };
  var dot = function (d) { return (d || "").replace(/-/g, "."); };
  var face = function (c, im, cx, cy, r) {
    if (!im) return;
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip(); c.drawImage(im, cx - r, cy - r, 2 * r, 2 * r); c.restore();
    c.strokeStyle = "#fff"; c.lineWidth = r * 0.07; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke();
  };

  var draw = {
    // 社员牌：挂绳、塑料扣、深蓝牌头“运筹社”、橙线，下面是昵称、搭档和十二枚章
    pai: function (c, o, pics) {
      c.fillStyle = "#EAF3F1"; c.fillRect(0, 0, W, H);
      [[300, "#3E7E7B"], [780, TEAL]].forEach(function (s) {  // 两根织带
        c.strokeStyle = s[1]; c.lineWidth = 34; c.beginPath(); c.moveTo(s[0] < 540 ? 190 : 890, -20); c.lineTo(540, 132); c.stroke();
        c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 3; c.setLineDash([10, 9]); c.beginPath(); c.moveTo(s[0] < 540 ? 190 : 890, -20); c.lineTo(540, 132); c.stroke(); c.setLineDash([]);
      });
      c.fillStyle = "#2F6F6C"; box(c, 500, 112, 80, 46, 9); c.fill();
      c.strokeStyle = "#8C99A5"; c.lineWidth = 9; c.beginPath(); c.ellipse(540, 180, 15, 26, 0, 0, 7); c.stroke();
      c.shadowColor = "rgba(22,50,74,.22)"; c.shadowBlur = 40; c.shadowOffsetY = 16;
      var g = c.createLinearGradient(0, 200, 0, 1200); g.addColorStop(0, "#FFFDF5"); g.addColorStop(1, "#F5ECD6");
      c.fillStyle = g; box(c, 140, 196, 800, 1010, 30); c.fill(); c.shadowColor = "transparent";
      c.save(); box(c, 140, 196, 800, 1010, 30); c.clip();
      c.fillStyle = NAVY; c.fillRect(140, 196, 800, 150); c.fillStyle = ORANGE; c.fillRect(140, 346, 800, 9); c.restore();
      c.fillStyle = "#EAF3F1"; box(c, 480, 214, 120, 22, 11); c.fill();
      c.font = "500 70px " + SANS; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "alphabetic";
      "运筹社".split("").forEach(function (ch, i) { c.fillText(ch, 540 + (i - 1) * 96, 318); });
      var x = 200;
      if (pics.pal) { face(c, pics.pal, 262, 452, 62); x = 356; }
      write(c, "社员", x, 424, "400 30px " + SANS, SOFT);
      write(c, o.name || "运筹社的新社员", x, 494, "600 " + (o.name ? 62 : 46) + "px " + SANS, NAVY);
      var got = done(o.rec);
      D.secs.forEach(function (s, i) {
        var cx = 251 + (i % 4) * 193, cy = 632 + Math.floor(i / 4) * 184, on = got.indexOf(s) >= 0;
        seal(c, cx, cy, 124, s.seal, on);
        write(c, s.label, cx, cy + 94, "400 23px " + SANS, on ? NAVY : "#A9B1B9", "center");
      });
      write(c, got.length === D.secs.length ? "十二枚章全部盖满，是运筹社的第九个人了" : got.length ? "读《" + D.name + "》，盖了 " + got.length + " 枚章，还差 " + (D.secs.length - got.length) + " 枚" : "刚领到社员牌，一枚章还没盖",
        540, 1170, "500 30px " + SANS, NAVY, "center");
      foot(c, pics.qr, D.site, "读完一章盖一个章 · 全书免费在线阅读");
    },
    // 读完一章的小卡：这一章的章、章名、遇到的事和书里的一句话
    zhang: function (c, o, pics) {
      var s = o.sec;
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      c.strokeStyle = "rgba(22,50,74,.16)"; c.lineWidth = 3; box(c, 46, 46, W - 92, 1184, 34); c.stroke();
      write(c, "运筹社 · 读一章，盖一个章", 540, 150, "400 30px " + SANS, SOFT, "center");
      seal(c, 540, 440, 400, s.seal, true);
      write(c, s.label, 540, 760, "400 40px " + SANS, SOFT, "center");
      if (s.title) write(c, s.title, 540, 850, "600 76px " + SANS, NAVY, "center");
      var y = 940;
      if (s.thing) { write(c, "这一章遇到的事：" + s.thing, 540, y, "400 32px " + SANS, SOFT, "center"); y += 96; }
      if (s.line) y = wrap(c, "“" + s.line + "”", 540, y, 860, 66, "400 50px " + SONG, NAVY, "center");
      write(c, (o.name ? o.name + " " : "") + "读完了这一章" + (o.date ? " · " + dot(o.date) : ""), 540, 1172, "400 30px " + SANS, SOFT, "center");
      foot(c, pics.qr, D.site, "全书免费在线阅读");
    },
    // 入社证书：十二枚章盖满以后领
    zheng: function (c, o, pics) {
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      c.strokeStyle = NAVY; c.lineWidth = 6; c.strokeRect(50, 50, W - 100, 1184);
      c.strokeStyle = "rgba(22,50,74,.35)"; c.lineWidth = 2; c.strokeRect(68, 68, W - 136, 1148);
      write(c, "运 筹 社", 540, 196, "500 40px " + SANS, NAVY, "center");
      c.fillStyle = ORANGE; c.fillRect(470, 222, 140, 6);
      write(c, "入社证书", 540, 400, "400 150px " + KAI, NAVY, "center");
      write(c, "颁给", 540, 506, "400 34px " + SANS, SOFT, "center");
      write(c, o.name || "这位读者", 540, 606, "600 76px " + SANS, NAVY, "center");
      ["读完了《" + D.name + "：" + D.sub + "》", "十二枚章全部盖满", "从今天起，你就是运筹社的第九个人了"].forEach(function (s, i) {
        write(c, s, 540, 706 + i * 60, "400 38px " + SANS, "#333", "center");
      });
      D.secs.forEach(function (s, i) { seal(c, 177 + (i % 6) * 145, 936 + Math.floor(i / 6) * 132, 100, s.seal, true); });
      write(c, dot(o.date), 540, 1190, "400 30px " + SANS, SOFT, "center");
      foot(c, pics.qr, D.site, "全书免费在线阅读");
    },
    // 招新小测的结果
    ce: function (c, o, pics) {
      var p = o.who;
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      c.fillStyle = NAVY; c.fillRect(0, 0, W, 520);
      write(c, "运筹社招新小测", 540, 120, "500 34px " + SANS, "rgba(255,255,255,.8)", "center");
      write(c, (o.name ? o.name : "我") + "最像运筹社的", 540, 196, "400 44px " + SANS, "#fff", "center");
      if (pics.who) { c.shadowColor = "rgba(22,50,74,.3)"; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = "#fff"; c.beginPath(); c.arc(540, 520, 232, 0, 7); c.fill(); c.shadowColor = "transparent"; face(c, pics.who, 540, 520, 220); }
      write(c, p.name, 540, 900, "400 132px " + KAI, NAVY, "center");
      write(c, p.title, 540, 972, "500 40px " + SANS, "#B07A00", "center");
      write(c, "“" + p.quote + "”", 540, 1068, "400 50px " + SONG, NAVY, "center");
      wrap(c, p.about, 540, 1146, 820, 50, "400 31px " + SANS, SOFT, "center");
      foot(c, pics.qr, D.site + "/rushe", "八道小题，测测你最像谁");
    }
  };

  var dialog, state;
  var paint = function () {
    var o = state, c = document.createElement("canvas"); c.width = W; c.height = H;
    var img = dialog.querySelector("img"), tip = dialog.querySelector("p");
    tip.textContent = "正在画图……"; img.hidden = true;
    var want = { qr: o.qr ? image(D.qr) : Promise.resolve(null), pal: o.pal ? image("img/" + o.pal + ".png") : Promise.resolve(null),
                 who: o.who ? image("img/" + o.who.key + "-da.png") : Promise.resolve(null) };
    Promise.all([fonts(), want.qr, want.pal, want.who]).then(function (r) {
      draw[o.kind](c.getContext("2d"), o, { qr: r[1], pal: r[2], who: r[3] });
      var url = c.toDataURL("image/jpeg", 0.92);
      img.src = url; img.hidden = false;
      dialog.querySelector("a").href = url;
      tip.textContent = "长按图片可以保存或转发";
      var send = dialog.querySelector(".sys");
      send.hidden = true;
      if (navigator.canShare && c.toBlob) c.toBlob(function (b) {
        var file = new File([b], o.file + ".jpg", { type: "image/jpeg" });
        if (!navigator.canShare({ files: [file] })) return;
        send.hidden = false;
        send.onclick = function () { navigator.share({ files: [file], title: o.title }).catch(function () {}); };
      }, "image/jpeg", 0.92);
    });
  };
  window.lxShare = function (kind, info) {
    if (!dialog) {
      dialog = document.createElement("dialog"); dialog.className = "tu";
      dialog.innerHTML = '<img alt="分享图" hidden><p></p><div><a class="bao" download>保存图片</a><button type="button" class="sys" hidden>分享</button>'
        + '<label><input type="checkbox" checked>带二维码</label><button type="button" class="guan">关闭</button></div>';
      document.body.appendChild(dialog);
      dialog.querySelector(".guan").onclick = function () { dialog.close(); };
      dialog.onclick = function (e) { if (e.target === dialog) dialog.close(); };
      dialog.querySelector("input").onchange = function () { state.qr = this.checked; paint(); };
    }
    state = info; state.kind = kind; state.qr = dialog.querySelector("input").checked;
    state.title = { pai: "我的运筹社社员牌", zhang: "读完了一章", zheng: "运筹社入社证书", ce: "运筹社招新小测" }[kind];
    state.file = "运筹社-" + { pai: "社员牌", zhang: "读完一章", zheng: "入社证书", ce: "招新小测" }[kind];
    dialog.querySelector("a").download = state.file + ".jpg";
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    paint();
  };
})();
