// 首页四门课的主图，每张都能拖。画法和讲义封面一样：白色细线，只有一条橙线是主角；橙线从白点出发，走到橙点（规则见 docs/写作/通用规范.md 的“配色”）。
// 版面在 build.py 的 pic_band()：<section class="band" data-pic="课"> 里有一张 <svg class="pic">、一段读数 <p class="out">，控件各不相同。
// 算数的部分都在 LX 里，不碰页面；common/tools/check_home_js.py 用 numpy 另算一遍来核对。改了这个文件以后跑一遍。
const LX = {
  W: [0.9698284, -0.2437885], K: 21.597605,   // 起点（单位圆上）和最扁时的条件数，和最优化讲义第 2 章之字形的例子是同一组数
  // 山谷 f = x² + k y²，从 W 出发（y 按 √k 缩小，起点总在同一圈等高线上），返回走过的点。method：gd 梯度下降、cg 共轭梯度法、newton 牛顿法
  walk(k, method) {
    let q = [LX.W[0], LX.W[1] / Math.sqrt(k)]; const f = q => q[0] * q[0] + k * q[1] * q[1], end = 1e-6 * f(q), p = [q];
    const down = q => { const g = [q[0], k * q[1]], t = (g[0] * g[0] + g[1] * g[1]) / (g[0] * g[0] + k * g[1] * g[1]); return [q[0] - t * g[0], q[1] - t * g[1]]; };  // 沿负梯度走到这个方向的最低点
    if (method === "newton") return [q, [0, 0]];
    if (method === "cg") { q = down(q); return f(q) > end ? [p[0], q, [0, 0]] : [p[0], q]; }   // 两个变量：第二步沿共轭方向，正好到谷底
    while (f(q) > end && p.length < 200) { q = down(q); p.push(q); }                           // 误差降到起点的百万分之一为止
    return p;
  },
  // 两列是 a、b 的二阶矩阵：行列式、最大的奇异值（最长的方向拉到几倍）、被拉得最长的那个方向（单位向量）
  stretch(a, b) {
    const p = a[0] * a[0] + a[1] * a[1], q = a[0] * b[0] + a[1] * b[1], r = b[0] * b[0] + b[1] * b[1], lam = (p + r) / 2 + Math.hypot((p - r) / 2, q);
    let v = Math.abs(q) > 1e-9 ? [lam - r, q] : (p >= r ? [1, 0] : [0, 1]); const n = Math.hypot(v[0], v[1]);
    return { det: a[0] * b[1] - a[1] * b[0], top: Math.sqrt(lam), dir: [v[0] / n, v[1] / n] };
  },
  // L 层的满二叉查找树：一共几个数；最底层第 j 片叶子（从 0 数）按大小排第几
  tree: (L, j) => ({ n: 2 ** L - 1, rank: 2 * j + 1 }),
  // 洛伦兹的天气模型，四阶龙格-库塔法，步长 H，一共算 STEPS 步。两条路的起点只差 10 的 -k 次方（只差在 x 上）；
  // 返回第一条路走过的点 a、第二条路分开以后的点 b、在第几步分开（相距超过 FAR）、分开以前 x 起伏了几次（|x| 每到一次顶算一次）
  H: .005, FAR: 2, STEPS: 4700, START: null,
  lorenz(k) {
    const f = p => [10 * (p[1] - p[0]), p[0] * (28 - p[2]) - p[1], p[0] * p[1] - 8 / 3 * p[2]], h = LX.H;
    const ad = (p, d, s) => [p[0] + s * d[0], p[1] + s * d[1], p[2] + s * d[2]];
    const step = p => { const k1 = f(p), k2 = f(ad(p, k1, h / 2)), k3 = f(ad(p, k2, h / 2)), k4 = f(ad(p, k3, h)); return p.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); };
    if (!LX.START) { let s = [1, 1, 20]; for (let i = 0; i < 8500; i++) s = step(s); LX.START = s; }   // 先走一段，落到模型平常活动的范围里；这个起点每准十倍，一样的起伏都稳稳多出几次
    let a = LX.START, b = [a[0] + +("1e-" + k), a[1], a[2]], A = [a], B = [], sep = 0, bumps = 0;
    for (let i = 1; i <= LX.STEPS; i++) {
      a = step(a); b = step(b); A.push(a);
      if (!sep && i > 1 && Math.abs(A[i - 1][0]) > Math.abs(A[i - 2][0]) && Math.abs(A[i - 1][0]) > Math.abs(a[0])) bumps++;
      if (!sep && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > LX.FAR) sep = i;
      if (sep) B.push(b);
    }
    return { a: A, b: B, sep, bumps };
  },
};

{
  const NS = "http://www.w3.org/2000/svg";
  const el = (parent, tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; parent.append(e); return e; };
  const set = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };
  const here = (svg, ev) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };  // 指针在图里的坐标
  const pts = p => p.map(c => c[0].toFixed(1) + "," + c[1].toFixed(1)).join(" ");
  const num = x => (Math.round(x * 10) / 10).toFixed(1).replace("-", "−");
  const PIC = {
    // 最优化：滑块把山谷从圆拉到扁，三个按钮换走法
    youhua(band, svg, out) {
      const cx = 285, cy = 162, slider = band.querySelector("input"), picks = [...band.querySelectorAll(".pick button")];
      const say = { gd: ["梯度下降", "每一步都朝最陡的方向走。山谷越扁，越要来回折。"], cg: ["共轭梯度法", "第二步不破坏第一步的成果：两个变量，最多两步。"],
        newton: ["牛顿法", "先把山谷“看”成圆的再走，不管多扁，一步到底。"] };
      const rings = [1.3, 1.05, .8, .6, .4, .2].map(m => [m, el(svg, "ellipse", { class: "wl fillw" })]);
      const road = el(svg, "polyline", { class: "gold" }), from = el(svg, "circle", { class: "wdot", r: 4.5 }), goal = el(svg, "circle", { class: "gdot", r: 6.5 });   // 白点出发，橙点是走到的地方
      let method = "gd";
      const draw = () => {
        const s = slider.value / 100, k = LX.K ** s, a = 100 + 150 * s, b = a / Math.sqrt(k), tilt = -24 * s, r = tilt * Math.PI / 180;
        for (const [m, e] of rings) set(e, { rx: a * m, ry: b * m, transform: `translate(${cx} ${cy}) rotate(${tilt})` });
        const p = LX.walk(k, method).map(q => [cx + a * (q[0] * Math.cos(r) - q[1] * Math.sin(r)), cy + a * (q[0] * Math.sin(r) + q[1] * Math.cos(r))]);
        road.setAttribute("points", pts(p)); set(from, { cx: p[0][0], cy: p[0][1] }); set(goal, { cx: p[p.length - 1][0], cy: p[p.length - 1][1] });
        out.innerHTML = `${say[method][0]}走了 <b>${p.length - 1}</b> 步<small>${say[method][1]}</small>`;
      };
      picks.forEach(b => b.onclick = () => { method = b.value; picks.forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); });
      slider.oninput = draw; draw();
    },
    // 线性代数：拖两个箭头的尖，就是改矩阵的两列
    xiandai(band, svg, out) {
      const O = [285, 150], U = 42, first = band.dataset.m.split(";").map(r => r.trim().split(/\s+/).map(Number));   // 讲义第 3 章章首的矩阵，一行一行写
      const M = {}, reset = () => { M.a = [first[0][0], first[1][0]]; M.b = [first[0][1], first[1][1]]; };
      const to = (x, y) => [O[0] + U * x, O[1] - U * y], img = (x, y) => to(M.a[0] * x + M.b[0] * y, M.a[1] * x + M.b[1] * y);
      const grid = el(svg, "path", { class: "wl dim" }); el(svg, "circle", { class: "wl dash", cx: O[0], cy: O[1], r: U });
      const oval = el(svg, "polyline", { class: "wl strong" }), axis = el(svg, "line", { class: "gold" }), tip = el(svg, "circle", { class: "gdot", r: 5 });
      el(svg, "path", { class: "wl strong", d: "M438 256q-8 21 0 42M556 256q8 21 0 42" }); el(svg, "text", { class: "lab end", x: 418, y: 283 }, "矩阵");
      const cells = [[468, 272], [526, 272], [468, 294], [526, 294]].map(([x, y]) => el(svg, "text", { class: "lab mono", x, y }));
      const arrow = (key, name) => ({ key, line: el(svg, "path", { class: "wl arrow" }), tag: el(svg, "text", { class: "lab" }, name),
        grip: el(svg, "circle", { class: "grip", r: 12, tabindex: 0, role: "slider", "aria-label": `矩阵的${name}，拖动或按方向键来改` }) });
      const arrows = [arrow("a", "第一列"), arrow("b", "第二列")];
      const draw = () => {
        let d = ""; const seg = (p, q) => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
        for (let i = -6; i <= 6; i++) d += seg(img(i, -7), img(i, 7)) + seg(img(-7, i), img(7, i));
        grid.setAttribute("d", d); oval.setAttribute("points", pts([...Array(73)].map((_, i) => img(Math.cos(i * Math.PI / 36), Math.sin(i * Math.PI / 36)))));
        const s = LX.stretch(M.a, M.b), t = img(...s.dir), u = img(-s.dir[0], -s.dir[1]);
        set(axis, { x1: t[0], y1: t[1], x2: u[0], y2: u[1] }); set(tip, { cx: t[0], cy: t[1] });
        for (const o of arrows) {
          const v = M[o.key], [x, y] = to(...v), n = Math.hypot(v[0], v[1]) || 1, ux = v[0] / n, uy = -v[1] / n;
          o.line.setAttribute("d", `M${O[0]} ${O[1]}L${x} ${y}M${x - 9 * ux + 5 * uy} ${y - 9 * uy - 5 * ux}L${x} ${y}L${x - 9 * ux - 5 * uy} ${y - 9 * uy + 5 * ux}`);
          set(o.grip, { cx: x, cy: y, "aria-valuetext": `${num(v[0])}，${num(v[1])}` }); set(o.tag, { x: x + 34 * ux, y: y + 26 * uy + 4 });
        }
        [M.a[0], M.b[0], M.a[1], M.b[1]].forEach((v, i) => cells[i].textContent = num(v));
        out.innerHTML = Math.abs(s.det) < .05 ? `面积变成 <b>0</b><small>两列在一条直线上，整个平面被压成一条线。</small>`
          : `面积变成 <b>${num(Math.abs(s.det))}</b> 倍<small>最长的方向拉到 ${num(s.top)} 倍${s.det < 0 ? "；图形翻了面" : ""}。</small>`;
      };
      const move = (o, x, y) => { M[o.key] = [Math.max(-3.2, Math.min(3.2, Math.round(x * 10) / 10)), Math.max(-2.6, Math.min(2.6, Math.round(y * 10) / 10))]; draw(); };
      for (const o of arrows) {
        o.grip.onpointerdown = e => { o.grip.setPointerCapture(e.pointerId); o.grip.classList.add("on"); };
        o.grip.onpointerup = o.grip.onpointercancel = () => o.grip.classList.remove("on");
        o.grip.onpointermove = e => { if (o.grip.hasPointerCapture(e.pointerId)) { const [x, y] = here(svg, e); move(o, (x - O[0]) / U, (O[1] - y) / U); } };
        o.grip.onkeydown = e => { const d = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d) { e.preventDefault(); move(o, M[o.key][0] + d[0], M[o.key][1] + d[1]); } };
      }
      el(svg, "circle", { class: "wdot", r: 4, cx: O[0], cy: O[1] });   // 和封面一样：白点在中心，橙点在最长方向的一头
      band.querySelector(".again").onclick = () => { reset(); draw(); };
      reset(); draw();
    },
    // 数据结构：滑块加数据，在图上移动换一个要找的数。树画在一个“穹顶”上，和封面一样；底下一条线是把同样的数排成一排
    jiegou(band, svg, out) {
      const slider = band.querySelector("input"), X0 = 40, X1 = 530, Y = 298;
      const back = el(svg, "path", { class: "wl dim" }), front = el(svg, "path", { class: "wl" }), dots = el(svg, "g");
      el(svg, "line", { class: "wl", x1: X0, y1: Y, x2: X1, y2: Y }); const row = el(svg, "line", { class: "wl thick", x1: X0, y1: Y, y2: Y }), mark = el(svg, "circle", { class: "gdot", r: 4, cy: Y });   // 要找的数，和树上的橙点是同一个
      const road = el(svg, "polyline", { class: "gold" }), leaf = el(svg, "circle", { class: "gdot", r: 5 }), root = el(svg, "circle", { class: "wdot", r: 4 });
      let L, where = .19;                              // where：要找的叶子在最底层的位置，0 到 1
      const pos = (k, j) => { const u = L > 1 ? k / (L - 1) : 0, th = 2 * Math.PI * (j + .5) / 2 ** k + .35, r = 232 * u ** .85; return [280 + r * Math.cos(th), 26 + 172 * u ** 1.8 + .27 * r * Math.sin(th), Math.sin(th)]; };
      const draw = () => {
        L = +slider.value; let b = "", f = ""; dots.replaceChildren();
        for (let k = 0; k < L; k++) for (let j = 0; j < 2 ** k; j++) {
          const p = pos(k, j);
          if (k && 2 ** k <= 64) el(dots, "circle", { class: "wdot", cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: k < 4 ? 2.6 : 1.5, opacity: p[2] < 0 ? .45 : .9 });
          if (k < L - 1) for (const c of [2 * j, 2 * j + 1]) { const q = pos(k + 1, c), s = `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; q[2] < 0 ? b += s : f += s; }
        }
        back.setAttribute("d", b); front.setAttribute("d", f);
        const j = Math.min(2 ** (L - 1) - 1, Math.floor(where * 2 ** (L - 1))), p = []; for (let k = L - 1, i = j; k >= 0; k--, i >>= 1) p.unshift(pos(k, i));
        road.setAttribute("points", pts(p)); set(leaf, { cx: p[L - 1][0], cy: p[L - 1][1] }); set(root, { cx: p[0][0], cy: p[0][1] });
        const t = LX.tree(L, j), x = X0 + (X1 - X0) * t.rank / t.n; row.setAttribute("x2", x); mark.setAttribute("cx", x);
        out.innerHTML = `<b>${t.n}</b> 个数，顺着树只比 <b>${L}</b> 次<small>排成一排（底下的线）从头找，要比 ${t.rank} 次。</small>`;
      };
      const pick = e => { const [x, y] = here(svg, e); let best = 0, far = 1e9; for (let j = 0; j < 2 ** (L - 1); j++) { const p = pos(L - 1, j), d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < far) { far = d; best = j; } } where = (best + .5) / 2 ** (L - 1); draw(); };
      svg.onpointerdown = pick; svg.onpointermove = e => { if (e.pointerType === "mouse" || e.buttons) pick(e); };
      slider.oninput = draw; draw();
    },
    // 数学建模：同一个模型算两遍，画 x 随时间的变化，从左往右。只画分开前后的一小段（分开以前 BEFORE 步、一共 SPAN 步），这样看得清一条线怎样变成两条；
    // 滑块让两个起点差得更少，读数里“一样的起伏”就更多。白点是起点（起点不在这一段里就不画），橙点是橙线的终点；白线的终点画成空心圈
    jianmo(band, svg, out) {
      const slider = band.querySelector("input"), BEFORE = 1000, SPAN = 1500, EVERY = 2, Y = v => 156 - 6.3 * v;
      const gap = ["", "十分之一", "百分之一", "千分之一", "万分之一", "十万分之一", "百万分之一", "千万分之一", "一亿分之一"];
      el(svg, "line", { class: "wl dim", x1: 26, y1: Y(0), x2: 544, y2: Y(0) }); el(svg, "text", { class: "lab end", x: 544, y: 304 }, "时间 →");
      const fork = el(svg, "line", { class: "wl dash", y1: 34, y2: 286 }), tag = el(svg, "text", { class: "lab", y: 22 }, "从这里分开");
      const one = el(svg, "polyline", { class: "wl strong" }), two = el(svg, "polyline", { class: "gold" }), both = el(svg, "polyline", { class: "wl strong" });
      const d0 = el(svg, "circle", { class: "wdot", r: 4.5 }), d1 = el(svg, "circle", { class: "wl strong", r: 4.5 }), d2 = el(svg, "circle", { class: "gdot", r: 5.5 });
      const put = (e, p) => set(e, { cx: p[0].toFixed(1), cy: p[1].toFixed(1) });
      const draw = () => {
        const k = +slider.value, r = LX.lorenz(k), lo = Math.max(0, r.sep - BEFORE), hi = lo + SPAN, X = i => 26 + 518 * (i - lo) / SPAN;
        const at = (list, from) => (i => [X(i), Y(list[i - from][0])]);
        const some = (a, b, xy) => { const p = []; for (let i = a; i < b; i += EVERY) p.push(xy(i)); p.push(xy(b)); return pts(p); };   // 每隔几步取一个点，最后一个点一定取
        both.setAttribute("points", some(lo, r.sep, at(r.a, 0))); one.setAttribute("points", some(r.sep, hi, at(r.a, 0))); two.setAttribute("points", some(r.sep, hi, at(r.b, r.sep)));
        d0.style.display = lo ? "none" : ""; put(d0, at(r.a, 0)(lo)); put(d1, at(r.a, 0)(hi)); put(d2, at(r.b, r.sep)(hi));
        set(fork, { x1: X(r.sep), x2: X(r.sep) }); tag.setAttribute("x", Math.max(62, Math.min(506, X(r.sep))));
        out.innerHTML = `前 <b>${r.bumps}</b> 次起伏一模一样<small>两个起点只差${gap[k]}，后面还是各走各的。</small>`;
      };
      slider.oninput = draw; draw();
    },
  };
  document.querySelectorAll(".band[data-pic]").forEach(band => PIC[band.dataset.pic](band, band.querySelector("svg"), band.querySelector(".out")));
}

// 招新小测和出题两张卡片：划过头像冒出一个聊天框，每次换一句（话在 figure 的 data-say 里，用 | 隔开，由 build.py 的 SAYINGS 写进来）。
// 手机上没有“划过”，改成点头像冒出来，再点别处就收起；点头像以外的地方照常进小测、去出题
document.querySelectorAll(".ask-us .faces").forEach(box => {
  const bubble = document.createElement("span"), card = box.closest(".ask-us"), touch = matchMedia("(hover:none)"); let now = null;
  bubble.className = "bubble"; bubble.setAttribute("aria-hidden", "true"); box.append(bubble);
  const hide = () => { bubble.classList.remove("on"); now = null; };
  const show = fig => {
    const says = fig.dataset.say.split("|"), n = +(fig.dataset.n || 0); fig.dataset.n = (n + 1) % says.length; now = fig; bubble.textContent = says[n];
    // 聊天框居中对着头像；会伸出卡片时往里挪，尖角仍然对着头像
    const mid = fig.offsetLeft + fig.offsetWidth / 2, w = bubble.offsetWidth, start = box.offsetLeft, left = Math.max(8 - start, Math.min(card.clientWidth - start - w - 8, mid - w / 2));
    bubble.style.left = left + "px"; bubble.style.bottom = box.clientHeight - fig.offsetTop + 10 + "px"; bubble.style.setProperty("--tip", mid - left + "px"); bubble.classList.add("on");
  };
  box.querySelectorAll("figure").forEach(fig => {
    fig.addEventListener("mouseenter", () => { if (!touch.matches) show(fig); }); fig.addEventListener("mouseleave", () => { if (!touch.matches) hide(); });
    fig.addEventListener("click", e => { if (touch.matches) { e.preventDefault(); show(fig); } });
  });
  document.addEventListener("click", e => { if (now && !now.contains(e.target)) hide(); });
});
