// 线性代数讲义的配套工具：两张可以拖的图。页面里的 <div class="tool" data-tool="transform|rowcol" data-examples="[...]"> 变成一张图。
//   transform  矩阵是一个变换：拖两个箭头（矩阵的两列），看方格和照片 F 怎样变形，面积变成几倍，什么时候翻面、压扁
//   rowcol     按行看与按列看：同一个方程组，左边是两条直线，右边是两列凑常数列；左边的橙点 (x, y) 就是右边橙色路线里两列的个数
// 要先载入 tool.js：分数运算、读数、消元用它的 LA。画法和配色照讲义第 1、3、4 章的图：蓝色箭头是矩阵的两列，浅蓝色是变换后的格子，
// 橙色是照片或正在操作的东西，绿色是解，红色是压扁。
"use strict";
(() => {
  if (typeof document === "undefined") return;
  const { Q, ZERO, ONE, add, mul, neg, isZero, eq, parseQ } = LA, { num, tag, nb } = LA.ui;
  const f = q => Number(q.n) / Number(q.d);
  const snapTo = (v, per) => Q(BigInt(Math.round(v * per)), BigInt(per));  // 吸附到 1/per 的倍数
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- 一个坐标平面：横竖都从 −R 到 R，一格 U 个单位。画在 .art 里，每次重画；可以拖的点放在上面，一直留着 ----------
  const plane = (R, U, label) => {
    const S = R * U + 24, el = document.createElement("div");
    el.className = "plane";
    el.innerHTML = `<svg viewBox="${-S} ${-S} ${2 * S} ${2 * S}" role="group" aria-label="${label}"><g class="art"></g><g class="tops"></g></svg>`;
    const svg = el.firstChild, art = svg.children[0], tops = svg.children[1];
    const p = (x, y) => `${(x * U).toFixed(2)} ${(-y * U).toFixed(2)}`;
    let base = "";
    for (let k = -Math.floor(R); k <= R; k++) base += `M${p(k, -R)}L${p(k, R)}M${p(-R, k)}L${p(R, k)}`;
    const P = {
      el, R, U,
      draw: body => { art.innerHTML = `<path class="gridln" d="${base}"/>${body}`; },
      axes: `<path class="axis" d="M${p(-R, 0)}L${p(R, 0)}M${p(0, -R)}L${p(0, R)}"/>`,
      line: (x1, y1, x2, y2, cls) => `<path class="${cls}" d="M${p(x1, y1)}L${p(x2, y2)}"/>`,
      poly: (pts, cls) => `<path class="${cls}" d="M${pts.map(q => p(...q)).join("L")}Z"/>`,
      dot: (x, y, cls, r = 4) => `<circle class="${cls}" cx="${x * U}" cy="${-y * U}" r="${r}"/>`,
      // 过点 q、方向是 d 的直线，裁到方框里；不经过方框就是空的
      through: (q, d, cls) => {
        let lo = -1e9, hi = 1e9;
        for (const i of [0, 1]) {
          if (Math.abs(d[i]) < 1e-9) { if (Math.abs(q[i]) > R + 1e-9) return ""; continue; }
          const a = (-R - q[i]) / d[i], b = (R - q[i]) / d[i];
          lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
        }
        return lo < hi ? P.line(q[0] + lo * d[0], q[1] + lo * d[1], q[0] + hi * d[0], q[1] + hi * d[1], cls) : "";
      },
      // 从 a 到 b 的箭头；太短就不画箭头尖
      arrow: (a, b, cls) => {
        const dx = (b[0] - a[0]) * U, dy = (a[1] - b[1]) * U, l = Math.hypot(dx, dy);
        if (l < 1) return "";
        const ux = dx / l, uy = dy / l, h = Math.min(11, l * .6), ex = b[0] * U, ey = -b[1] * U, cx = ex - h * ux, cy = ey - h * uy;
        return `<path class="shaft ${cls}" d="M${p(...a)}L${cx.toFixed(2)} ${cy.toFixed(2)}"/>`
          + `<path class="tipp ${cls}" d="M${ex} ${ey}L${cx - .42 * h * uy} ${cy + .42 * h * ux}L${cx + .42 * h * uy} ${cy - .42 * h * ux}Z"/>`;
      },
      // 写在箭头尖外侧的字，不出方框
      text: (x, y, html, cls = "") => {
        const l = Math.hypot(x, y) || 1, lim = R * U + 12, cl = v => Math.max(-lim, Math.min(lim, v));
        const tx = x || y ? x / l : -.7, ty = x || y ? y / l : -.7;
        return `<text class="lab ${cls}" x="${cl(x * U + 21 * tx).toFixed(1)}" y="${cl(-y * U - 19 * ty + 5).toFixed(1)}">${html}</text>`;
      },
      // 可以拖的点。get() 给出现在的位置，set(x, y) 是拖到的位置（还没有吸附），step 是方向键一次走多少
      handle: (cls, name, step, get, set) => {
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", `knob ${cls}`); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
        g.innerHTML = `<circle class="hit" r="21"/><circle class="dot" r="${cls === "pt" ? 7 : 10}"/>`;
        tops.append(g);
        const move = e => {
          const m = svg.getScreenCTM(); if (!m) return;
          const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
          set(Math.max(-R, Math.min(R, q.x / U)), Math.max(-R, Math.min(R, -q.y / U)));
        };
        let on = false;
        g.addEventListener("pointerdown", e => { on = true; g.classList.add("on"); try { g.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); g.focus({ preventScroll: true }); });
        g.addEventListener("pointermove", e => { if (on) move(e); });
        for (const t of ["pointerup", "pointercancel"]) g.addEventListener(t, () => { on = false; g.classList.remove("on"); });
        g.addEventListener("touchstart", e => e.preventDefault(), { passive: false });  // 按住点时页面不跟着滚动
        g.addEventListener("keydown", e => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
          if (!d) return;
          e.preventDefault();
          const [x, y] = get();
          set(Math.max(-R, Math.min(R, x + d[0] * step)), Math.max(-R, Math.min(R, y + d[1] * step)));
        });
        return (x, y, say) => { g.setAttribute("transform", `translate(${x * U} ${-y * U})`); g.setAttribute("aria-label", `${name}，现在在 ${say}，可以拖动，也可以按方向键`); };
      },
    };
    return P;
  };
  // 图里的字母：矩阵和数用斜体，向量用粗斜体，数字放在右下角
  const sym = (s, i, bold) => `<tspan font-style="italic"${bold ? ' font-weight="700"' : ""}>${s}</tspan>${i ? `<tspan dy="4" font-size="10">${i}</tspan>` : ""}`;
  const chipsHTML = (what, ex) => `<div class="ex"><span>${what}</span>${ex.map(e => `<button type="button" class="chip">${esc(e.name)}</button>`).join("")}</div>`;
  const chipsOn = (el, ex, pick) => {
    const chips = [...el.querySelectorAll(".chip")], off = () => chips.forEach(c => c.classList.remove("on"));
    chips.forEach((c, i) => { c.onclick = () => { off(); c.classList.add("on"); pick(ex[i]); }; });
    return { off, first: () => chips.length && chips[0].click() };
  };
  const read = rows => rows.split("\n").map(r => r.split(" ").map(parseQ));

  // ---------- 矩阵是一个变换 ----------
  // 照片 F：和 figures.tex 的 \xiandaiF 一样，画在单位正方形里
  const PHOTO = [[0, 0], [.3, 0], [.3, .4], [.7, .4], [.7, .6], [.3, .6], [.3, .8], [.9, .8], [.9, 1], [0, 1]];
  const transform = (el, ex) => {
    const R = 4, P = plane(R, 40, "变换以后的平面");
    let M = [[ONE, ZERO], [ZERO, ONE]], cur = [1, 0, 0, 1], raf = 0;  // M 是准确的分数；cur 是正在画的 [a, b, c, d]，按行
    el.innerHTML = chipsHTML("讲义里的变换：", ex) + '<div class="fig two"><div class="side"></div></div>';
    const fig = el.querySelector(".fig"), side = el.querySelector(".side");
    fig.prepend(P.el);
    side.innerHTML = '<p class="how">拖动两个箭头的尖，或者直接改矩阵里的数（−4 到 4）。</p>'
      + '<div class="matin"><span class="lhs"><i>A</i> =</span><div class="cells">'
      + ["第 1 行第 1 列", "第 1 行第 2 列", "第 2 行第 1 列", "第 2 行第 2 列"].map(t => `<input type="text" inputmode="text" autocomplete="off" aria-label="${t}">`).join("")
      + '</div></div><p class="how">第 1 列是 <b class="v">e</b><sub>1</sub> 去的地方，第 2 列是 <b class="v">e</b><sub>2</sub> 去的地方。</p><div class="res" aria-live="polite"></div>';
    const inputs = [...side.querySelectorAll("input")], res = side.querySelector(".res");
    const knobs = [0, 1].map(j => P.handle("col", `第 ${j + 1} 列`, .5, () => [f(M[0][j]), f(M[1][j])], (x, y) => {
      const a = snapTo(x, 2), b = snapTo(y, 2);
      if (eq(a, M[0][j]) && eq(b, M[1][j])) return;
      M = M.map(r => r.slice()); M[0][j] = a; M[1][j] = b; chips.off(); show(false);
    }));

    const paint = () => {
      const [a, b, c, d] = cur, det = a * d - b * c, at = (x, y) => [a * x + b * y, c * x + d * y];
      const flat = Math.abs(det) < 1e-6, back = det < 0;
      let s = P.axes;
      if (flat) {
        const v = Math.hypot(a, c) >= Math.hypot(b, d) ? [a, c] : [b, d];
        if (Math.hypot(...v) > 1e-6) s += P.through([0, 0], v, "crush");
      } else {
        // 一组格线的方向是一列，相邻两条差另一列；条数只画到铺满方框为止
        const far = R * 1.5;
        for (const [dir, gap] of [[[a, c], [b, d]], [[b, d], [a, c]]]) {
          const n = Math.min(60, Math.ceil(far * Math.hypot(...dir) / Math.abs(det)));
          for (let k = -n; k <= n; k++) s += P.through([k * gap[0], k * gap[1]], dir, "tgrid");
        }
      }
      s += P.poly([[0, 0], [1, 0], [1, 1], [0, 1]], "unit0");
      s += P.poly([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], `cell1${back ? " back" : ""}`) + P.poly(PHOTO.map(q => at(...q)), `photo${back ? " back" : ""}`);
      s += P.arrow([0, 0], [a, c], "blue") + P.arrow([0, 0], [b, d], "blue");
      if (flat && Math.hypot(...cur) < 1e-6) s += P.dot(0, 0, "crushdot", 6);
      const n1 = sym("A") + sym("e", 1, true), n2 = sym("A") + sym("e", 2, true), both = Math.hypot(a - b, c - d) < 1e-6;
      s += both ? P.text(a, c, `${n1}<tspan dy="-4">，</tspan>${n2}`) : P.text(a, c, n1) + P.text(b, d, n2);
      P.draw(s);
      knobs[0](a, c, `(${plainText(M[0][0])}, ${plainText(M[1][0])})`); knobs[1](b, d, `(${plainText(M[0][1])}, ${plainText(M[1][1])})`);
    };
    // 输入框里写的数：能写成有限小数就写小数，否则写分数
    const plainText = q => { let t = q.d; while (t % 2n === 0n) t /= 2n; while (t % 5n === 0n) t /= 5n; return t === 1n ? `${f(q)}` : `${q.n}/${q.d}`; };
    const words = () => {
      const [[a, b], [c, d]] = M, det = add(mul(a, d), neg(mul(b, c))), size = det.n < 0n ? neg(det) : det;
      const par = v => (v.n < 0n ? `(${num(v)})` : num(v));
      const calc = `<p class="ans">${nb(`|<i>A</i>| = ${num(a)} × ${par(d)} − ${par(b)} × ${par(c)}`)}${nb(` = ${num(det)}`)}</p>`;
      if (isZero(det)) {
        const none = [a, b, c, d].every(isZero);
        return calc + `<p>${tag("bad", "不可逆")}${none ? "两列都是零向量，整个平面压成了原点" : "两列在同一条直线上，整个平面压到了这条直线（红色）上"}，面积成了 0，${nb(`<i>r</i>(<i>A</i>) = ${none ? 0 : 1}`)}。`
          + "不同的点落到了同一个点上，没法撤销。</p>";
      }
      const same = eq(size, ONE) ? "面积不变" : `面积变成原来的 ${num(size)} 倍`;
      const isE = isZero(b) && isZero(c) && eq(a, ONE) && eq(d, ONE);
      return calc + `<p>${tag("ok", "可逆")}${isE ? "这是单位矩阵 <i>E</i>，什么都不动。" : det.n < 0n ? `${same}，并且翻了面：行列式是负的，看到的是照片的背面（灰色）。` : `${same}。每个小方格都变成同样大小的平行四边形。`}</p>`;
    };
    const show = move => {
      const goal = [f(M[0][0]), f(M[0][1]), f(M[1][0]), f(M[1][1])];
      inputs.forEach((n, i) => { if (document.activeElement !== n) n.value = plainText(M[i >> 1][i & 1]); n.classList.remove("wrong"); });
      res.innerHTML = words();
      cancelAnimationFrame(raf);
      if (!move || still) { cur = goal; paint(); return; }
      const from = cur.slice(), t0 = performance.now();
      const tick = t => {
        const s = Math.min(1, Math.max(0, (t - t0) / 600)), e = s * s * (3 - 2 * s);
        cur = s < 1 ? from.map((v, i) => v + (goal[i] - v) * e) : goal;
        paint();
        if (s < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    inputs.forEach((n, i) => {
      const take = () => {
        const v = parseQ(n.value.trim());
        if (!v || Math.abs(f(v)) > R) { n.classList.add("wrong"); return; }
        if (eq(v, M[i >> 1][i & 1])) { n.classList.remove("wrong"); return; }
        M = M.map(r => r.slice()); M[i >> 1][i & 1] = v; chips.off(); show(true);
      };
      n.oninput = take;
      n.onblur = () => { n.value = plainText(M[i >> 1][i & 1]); n.classList.remove("wrong"); };  // 没填对就退回原来的数
    });
    const chips = chipsOn(el, ex, e => { M = read(e.rows); show(true); });
    chips.first();
  };

  // ---------- 按行看与按列看 ----------
  const rowcol = (el, ex) => {
    const R = 6, L = plane(R, 24, "按行看：两条直线"), C = plane(R, 24, "按列看：两列凑常数列");
    let A = [[ONE, ONE], [ONE, neg(ONE)]], b = [ONE, ONE], p = [ONE, ONE];
    el.innerHTML = chipsHTML("讲义里的方程组：", ex) + '<div class="fig pair"><div><p class="cap">按行看：每个方程是一条直线</p></div><div><p class="cap">按列看：用两列凑出 <b class="v">b</b></p></div></div>'
      + '<p class="how">拖直线图里的橙点，它的坐标 (<i>x</i>, <i>y</i>) 就是箭头图里橙色路线中两列各走几个；拖箭头图里 <b class="v">a</b><sub>1</sub>、<b class="v">a</b><sub>2</sub>、<b class="v">b</b> 的尖，换一个方程组。</p><div class="res" aria-live="polite"></div>';
    const [left, right] = el.querySelectorAll(".fig > div"), res = el.querySelector(".res");
    left.append(L.el); right.append(C.el);
    const value = i => add(mul(A[i][0], p[0]), mul(A[i][1], p[1]));
    const solved = () => { const r = LA.eliminate([[...A[0], b[0]], [...A[1], b[1]]], "elim"); return LA.solve(r); };
    const change = () => { chips.off(); show(); };
    const col = j => C.handle("col", `第 ${j + 1} 列`, 1, () => [f(A[0][j]), f(A[1][j])], (x, y) => {
      const u = snapTo(x, 1), v = snapTo(y, 1);
      if (eq(u, A[0][j]) && eq(v, A[1][j])) return;
      A = A.map(r => r.slice()); A[0][j] = u; A[1][j] = v; change();
    });
    const kb = C.handle("rhs", "常数列 b", 1, () => b.map(f), (x, y) => {
      const u = snapTo(x, 1), v = snapTo(y, 1);
      if (eq(u, b[0]) && eq(v, b[1])) return;
      b = [u, v]; change();
    });
    const ka = [col(0), col(1)];
    const kp = L.handle("pt", "橙点", .5, () => p.map(f), (x, y) => {
      const s = solved(), near = s.kind === "unique" && Math.hypot(f(s.eta[0]) - x, f(s.eta[1]) - y) < .3;  // 靠近解就吸过去，解是分数也能落准
      const q = near ? s.eta : [snapTo(x, 2), snapTo(y, 2)];
      if (eq(q[0], p[0]) && eq(q[1], p[1])) return;
      p = q; show();
    });

    // 方程的左边 u·x + v·y，0 不写，1 不写
    const lhs = (u, v, x = "<i>x</i>", y = "<i>y</i>") => {
      const one = (k, s) => (eq(k, ONE) ? s : `${num(k)}${s}`);
      if (isZero(u) && isZero(v)) return "0";
      if (isZero(u)) return v.n < 0n ? `−${one(neg(v), y)}` : one(v, y);
      return (u.n < 0n ? `−${one(neg(u), x)}` : one(u, x)) + (isZero(v) ? "" : v.n < 0n ? ` − ${one(neg(v), y)}` : ` + ${one(v, y)}`);
    };
    const verdict = s => {
      const zero = A.map(r => r.every(isZero)), cols0 = A.every(r => r.every(isZero));
      if (s.kind === "unique") {
        const out = s.eta.some(v => Math.abs(f(v)) > R);
        return `<p>${tag("ok", "唯一解")}按行看，两条直线交于一点；按列看，两列不在同一条直线上，凑出 <b class="v">b</b> 的办法只有一种。${nb(`<i>x</i> = ${num(s.eta[0])}`)}，${nb(`<i>y</i> = ${num(s.eta[1])}`)}${out ? "，交点在图的外面" : ""}。</p>`;
      }
      if (s.kind === "none") {
        return `<p>${tag("bad", "无解")}${zero.some(z => z) ? "按行看，有一个方程的系数全是 0、右端不是 0，不可能成立" : "按行看，两条直线平行，没有公共点"}；`
          + `按列看，${cols0 ? "两列都是零向量，只能凑出原点" : "两列在同一条直线上（浅蓝色），只能凑出这条直线上的向量"}，凑不出 <b class="v">b</b>。</p>`;
      }
      return `<p>${tag("ok", "无穷多解")}${cols0 ? "按行看，两个方程都是 0 = 0，每个点都是解；按列看，都是零向量，怎样取都行" : `按行看，${zero.some(z => z) ? "有一个方程是 0 = 0，只剩一条直线" : "两条直线重合"}，线上每个点都是解；按列看，两列和 <b class="v">b</b> 在同一条直线上，凑法有无穷多种`}。</p>`;
    };
    const show = () => {
      const s = solved(), F = A.map(r => r.map(f)), B = b.map(f), [x, y] = p.map(f), hit = eq(value(0), b[0]) && eq(value(1), b[1]);
      // 左：直线 u x + v y = w 过点 w(u, v)/(u²+v²)，方向是 (−v, u)
      let t = L.axes;
      F.forEach(([u, v], i) => { const q = u * u + v * v; if (q) t += L.through([B[i] * u / q, B[i] * v / q], [-v, u], `ln${i + 1}`); });
      if (s.kind === "many") F.some(([u, v], i) => { const q = u * u + v * v; if (q) t += L.through([B[i] * u / q, B[i] * v / q], [-v, u], "allsol"); return q; });
      if (s.kind === "unique") t += L.dot(f(s.eta[0]), f(s.eta[1]), "sol", 5);
      L.draw(t);
      kp(x, y, `(${x}, ${y})`); L.el.classList.toggle("hit", hit);
      // 右：两列、以两列为边的格子、橙色路线（先走 x 个 a1，再走 y 个 a2）
      const a1 = [F[0][0], F[1][0]], a2 = [F[0][1], F[1][1]], det = a1[0] * a2[1] - a2[0] * a1[1], mid = [x * a1[0], x * a1[1]], end = [mid[0] + y * a2[0], mid[1] + y * a2[1]];
      let c = "";
      if (det) for (const [dir, gap] of [[a1, a2], [a2, a1]]) {
        const n = Math.min(60, Math.ceil(R * 1.5 * Math.hypot(...dir) / Math.abs(det)));
        for (let k = -n; k <= n; k++) c += C.through([k * gap[0], k * gap[1]], dir, "tgrid");
      } else { const v = Math.hypot(...a1) ? a1 : a2; if (Math.hypot(...v)) c += C.through([0, 0], v, "span"); }
      c += C.axes + C.line(0, 0, ...mid, "route") + C.line(...mid, ...end, "route") + C.dot(...end, "routeend", 6);
      c += C.arrow([0, 0], a1, "blue") + C.arrow([0, 0], a2, "blue");
      const both = a1[0] === a2[0] && a1[1] === a2[1], comma = '<tspan dy="-4">，</tspan>';  // 两列重合时标签写在一起
      c += both ? C.text(...a1, sym("a", 1, true) + comma + sym("a", 2, true)) : C.text(...a1, sym("a", 1, true)) + C.text(...a2, sym("a", 2, true));
      c += C.dot(...B, "rhsdot", 3.2) + C.text(...B, sym("b", 0, true), "rhs");
      C.draw(c);
      ka[0](...a1, `(${a1})`); ka[1](...a2, `(${a2})`); kb(...B, `(${B})`); C.el.classList.toggle("hit", hit);
      const line = i => `<span class="l${i + 1}">${nb(`${lhs(A[i][0], A[i][1])} = ${num(b[i])}`)}</span><span>橙点代入，左边得 ${num(value(i))}${eq(value(i), b[i]) ? "，<b class=\"yes\">成立</b>" : "，不成立"}</span>`;
      res.innerHTML = `<div class="eqs">${line(0)}${line(1)}</div>${verdict(s)}`
        + (hit ? `<p class="ans">${nb(`(<i>x</i>, <i>y</i>) = (${num(p[0])}, ${num(p[1])})`)} 是解：橙点在两条直线上，橙色路线正好走到 <b class="v">b</b>。</p>`
          : s.kind !== "none" && s.eta.every(v => Math.abs(f(v)) <= R) ? '<div class="go"><button type="button" class="chip put">把橙点放到解上</button></div>' : "");
      const put = res.querySelector(".put");
      if (put) put.onclick = () => { p = s.eta; show(); };
    };
    const chips = chipsOn(el, ex, e => { const m = read(e.rows); A = m.map(r => r.slice(0, 2)); b = m.map(r => r[2]); p = [ONE, ONE]; show(); });
    chips.first();
  };

  const MAKE = { transform, rowcol };
  for (const el of document.querySelectorAll(".tool")) if (MAKE[el.dataset.tool]) MAKE[el.dataset.tool](el, JSON.parse(el.dataset.examples || "[]"));
})();
