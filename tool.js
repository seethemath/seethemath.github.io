// 线性代数讲义的配套工具：消元验算器。页面里每个 <div class="tool" data-tool="elim|rank|inverse|det" data-examples="[...]"> 变成一个可以用的工具。
// 记号和配色照讲义（daxue/xiandai/符号与术语.md、figures.tex）：交换 r_i↔r_j，倍乘 kr_i，倍加 r_i+kr_j（改动的是写在前面的 r_i）；
// 橙底是当前主元，红字浅红底是这一步要消成 0 的数，绿底是主元。全部用分数精确计算，不用小数。
// 改了计算部分以后运行：uv run --with sympy python common/tools/check_tool_js.py
"use strict";
const LA = (() => {
  // ---------- 分数：分子 n、分母 d 都是 BigInt，d > 0，已约分 ----------
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  const Q = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
  const ZERO = Q(0n), ONE = Q(1n);
  const add = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d), mul = (a, b) => Q(a.n * b.n, a.d * b.d);
  const neg = a => Q(-a.n, a.d), div = (a, b) => Q(a.n * b.d, a.d * b.n);
  const isZero = a => a.n === 0n, eq = (a, b) => a.n === b.n && a.d === b.d;
  const isOne = a => a.n === 1n && a.d === 1n, isMinusOne = a => a.n === -1n && a.d === 1n;
  // 读一个数：整数、分数 a/b、小数。读不出来返回 null
  const parseQ = s => {
    s = s.replace(/[−－﹣]/g, "-").replace(/／/g, "/").replace(/．/g, ".");
    let m = /^([+-]?\d+)(?:\/(\d+))?$/.exec(s);
    if (m) return m[2] !== undefined && BigInt(m[2]) === 0n ? null : Q(BigInt(m[1]), m[2] !== undefined ? BigInt(m[2]) : 1n);
    m = /^([+-]?)(\d*)\.(\d+)$/.exec(s);
    if (m) { const v = Q(BigInt((m[2] || "0") + m[3]), 10n ** BigInt(m[3].length)); return m[1] === "-" ? neg(v) : v; }
    return null;
  };

  // ---------- 读矩阵：一行一行，数之间用空格、逗号或 & 隔开 ----------
  const MAXR = 8, MAXC = 9;
  const parseMatrix = (text, minCols) => {
    const lines = text.split(/\n|\\\\|;|；/).map(l => l.trim()).filter(l => l);
    if (!lines.length) return { msg: "还没有填数。每行填一行，数之间用空格隔开。" };
    const M = [];
    for (let i = 0; i < lines.length; i++) {
      const row = [];
      for (const t of lines[i].split(/[\s,，、&|｜]+/).filter(t => t)) {
        const v = parseQ(t);
        if (!v) return { msg: `第 ${i + 1} 行的“${t}”不是数。只能填整数、分数（如 -3/2）或小数。` };
        row.push(v);
      }
      if (i && row.length !== M[0].length) return { msg: `第 ${i + 1} 行有 ${row.length} 个数，第 1 行有 ${M[0].length} 个。每行的个数要一样。` };
      M.push(row);
    }
    if (M[0].length < minCols) return { msg: minCols === 2 ? "每行至少要有两个数：未知数的系数和等号右边的常数。" : "每行至少要有一个数。" };
    if (M.length > MAXR || M[0].length > MAXC) return { msg: `矩阵太大了，这里最多算 ${MAXR} 行 ${MAXC} 列。` };
    return { M };
  };

  // ---------- 消元：先化成行阶梯形，再从最后一个主元往上化成行最简形，顺序和讲义第 1 章一样 ----------
  // kind 是工具的种类：
  //   elim     增广矩阵，最后一列是常数；常数列里有主元就停（无解）
  //   rank     矩阵，化到行最简形
  //   inverse  方阵，自动在右边并排一个单位矩阵；左半边出现全为 0 的行就停（不可逆）
  //   det      方阵，只往下消，化成上三角形；换一次行变一次号；出现全为 0 的行就停（行列式为 0）
  // 返回 frames：每一格是 { M, ops, piv, elim, bad, zero, sign, pivs }。ops 是从上一格变到这一格用的行变换；
  // piv、elim 标出下一步要用的主元和要消掉的数；zero 是全为 0 的那一行；sign 是行列式前面的正负号；pivs 是到这一格为止已经确定的主元。
  // nc 是竖线左边的列数；echelon、rref 是行阶梯形、行最简形在 frames 里的序号，没有化到就是 −1。
  // 变换写成 {t:"swap",i,j}、{t:"scale",i,k}、{t:"add",i,j,k}（r_i + k r_j），行号从 0 数。
  const eliminate = (M0, kind) => {
    const square = kind === "inverse" || kind === "det", m = M0.length;
    const M = M0.map((r, i) => kind === "inverse" ? [...r, ...r.map((_, j) => (i === j ? ONE : ZERO))] : r.slice());
    const n = M[0].length, nc = kind === "elim" ? n - 1 : M0[0].length, last = kind === "elim" ? n : nc;
    const frames = [], pivots = [];
    let ops = [], sign = 1;
    const push = (mark = {}) => { frames.push({ M: M.map(r => r.slice()), ops, sign, pivs: pivots.map(p => p.slice()), piv: null, elim: [], bad: null, zero: -1, ...mark }); ops = []; };
    const addRow = (i, j, k) => { for (let c = 0; c < n; c++) M[i][c] = add(M[i][c], mul(k, M[j][c])); ops.push({ t: "add", i, j, k }); };
    const done = (echelon, rref, singular = false) => ({ frames, pivots, echelon, rref, singular, kind, nc, m, n });
    const zeroRow = () => (square ? M.findIndex(r => r.slice(0, nc).every(isZero)) : -1);
    let row = 0;
    for (let col = 0; col < last && row < m; col++) {
      if (zeroRow() >= 0) break;
      // 挑主元：这一行已经是 ±1 就用它；否则下面有 1（或 −1）就换上来；再否则用这一行；这一行是 0 就换第一个不是 0 的
      const cand = [];
      for (let i = row; i < m; i++) if (!isZero(M[i][col])) cand.push(i);
      if (!cand.length) continue;
      const here = M[row][col];
      let pr = isOne(here) || isMinusOne(here) ? row : cand.find(i => isOne(M[i][col]));
      if (pr === undefined) pr = cand.find(i => isMinusOne(M[i][col]));
      if (pr === undefined) pr = cand[0];
      if (pr !== row) {
        push({ piv: [pr, col] });
        [M[row], M[pr]] = [M[pr], M[row]];
        ops.push({ t: "swap", i: row, j: pr });
        sign = -sign;
      }
      const below = [];
      for (let i = row + 1; i < m; i++) if (!isZero(M[i][col])) below.push(i);
      if (below.length) {
        push({ piv: [row, col], elim: below.map(i => [i, col]) });
        for (const i of below) addRow(i, row, neg(div(M[i][col], M[row][col])));
      }
      pivots.push([row, col]);
      row++;
    }
    if (zeroRow() >= 0) { push({ zero: zeroRow() }); return done(-1, -1, true); }
    const echelon = frames.length;                       // 下一格画出来的就是行阶梯形
    if (kind === "det") { push(); return done(echelon, -1); }
    const bad = kind === "elim" ? pivots.find(p => p[1] === nc) : null;
    if (bad) {                                            // 常数列里有主元：方程 0 = d，无解，不必再往下化
      push({ bad });
      return done(echelon, -1);
    }
    for (let t = pivots.length - 1; t >= 0; t--) {
      const [r, c] = pivots[t];
      if (!isOne(M[r][c])) {
        push({ piv: [r, c] });
        const k = div(ONE, M[r][c]);
        for (let j = 0; j < n; j++) M[r][j] = mul(k, M[r][j]);
        ops.push({ t: "scale", i: r, k });
      }
      const above = [];
      for (let i = 0; i < r; i++) if (!isZero(M[i][c])) above.push(i);
      if (above.length) {
        push({ piv: [r, c], elim: above.map(i => [i, c]) });
        for (const i of above.reverse()) addRow(i, r, neg(M[i][c]));  // 从近到远，和讲义写的顺序一样
      }
    }
    push();
    return done(echelon, frames.length - 1);
  };

  // ---------- 从行最简形读出结论 ----------
  // 方程组：kind 是 "none"、"unique"、"many"；通解 x = eta + k1 xi1 + …，free 是自由变量的列号
  const solve = res => {
    const { pivots, nc } = res, R = res.frames[res.frames.length - 1].M;
    const rA = pivots.filter(p => p[1] < nc).length, rAb = pivots.length;
    if (rAb > rA) return { kind: "none", rA, rAb, row: res.frames[res.frames.length - 1].bad[0] };
    const pc = pivots.map(p => p[1]), free = [];
    for (let j = 0; j < nc; j++) if (!pc.includes(j)) free.push(j);
    const eta = Array(nc).fill(ZERO);
    pivots.forEach(([r, c]) => { eta[c] = R[r][nc]; });
    const xis = free.map(f => { const v = Array(nc).fill(ZERO); v[f] = ONE; pivots.forEach(([r, c]) => { v[c] = neg(R[r][f]); }); return v; });
    return { kind: free.length ? "many" : "unique", rA, rAb, eta, xis, free, pc };
  };
  // 矩阵：秩、主元所在的列、其余各列怎样用主元列表示（行最简形里那一列的数就是系数）
  const columns = res => {
    const { pivots, n } = res, R = res.frames[res.frames.length - 1].M, pc = pivots.map(p => p[1]), rest = [];
    for (let j = 0; j < n; j++) if (!pc.includes(j)) rest.push({ j, coef: pivots.map(([r]) => R[r][j]) });
    return { rank: pivots.length, pc, rest };
  };
  // 逆矩阵：右半边。不可逆返回 null。den 是各个数的公分母，whole 是提出 1/den 以后的整数矩阵
  const inverse = res => {
    if (res.singular) return null;
    const inv = res.frames[res.frames.length - 1].M.map(r => r.slice(res.nc));
    const den = inv.flat().reduce((l, v) => l / gcd(l, v.d) * v.d, 1n);
    return { inv, den: Q(den), whole: inv.map(r => r.map(v => mul(v, Q(den)))) };
  };
  // 行列式：对角线上的数相乘，换过几次行就变几次号
  const det = res => {
    const f = res.frames[res.frames.length - 1], swaps = res.frames.flatMap(g => g.ops).filter(o => o.t === "swap").length;
    if (res.singular) return { value: ZERO, diag: [], swaps };
    const diag = f.M.map((r, i) => r[i]);
    return { value: diag.reduce(mul, Q(BigInt(f.sign))), diag, swaps };
  };
  return { Q, ZERO, ONE, add, mul, neg, div, isZero, eq, isOne, isMinusOne, parseQ, parseMatrix, eliminate, solve, columns, inverse, det };
})();

// ---------- 画到页面上 ----------
(() => {
  if (typeof document === "undefined") return;
  const { isZero, isOne, isMinusOne, neg } = LA;
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const abs = a => (a.n < 0n ? neg(a) : a);
  // 一个数：整数直接写，分数上下叠着写，负号写在前面
  const num = a => (a.n < 0n ? "−" : "") + (a.d === 1n ? `${abs(a).n}` : `<span class="fr"><b>${abs(a).n}</b><b>${a.d}</b></span>`);
  const sub = (s, i) => `<i>${s}</i><sub>${i}</sub>`;
  const r = i => sub("r", i + 1);
  // 倍数写在字母前面：1 不写，−1 只写负号
  const times = (k, what) => (isOne(k) ? "" : isMinusOne(k) ? "−" : num(k)) + what;
  const opText = o => o.t === "swap" ? `${r(o.i)}↔${r(o.j)}`
    : o.t === "scale" ? times(o.k, r(o.i))
    : `${r(o.i)}${o.k.n < 0n ? "−" : "+"}${times(abs(o.k), r(o.j))}`;
  const has = (list, i, j) => list.some(p => p[0] === i && p[1] === j);
  const INV_CAP = "左边是 <i>E</i>，右边是 <i>A</i><sup>−1</sup>";
  const matrix = (f, res, cap) => {
    const rows = f.M.map((row, i) => "<tr>" + row.map((v, j) => {
      const cls = [res.nc < res.n && j === res.nc ? "cst" : "",
        (f.bad && f.bad[0] === i && f.bad[1] === j) || (f.zero === i && j < res.nc) ? "elim" : f.piv && f.piv[0] === i && f.piv[1] === j ? "piv"
          : has(f.elim, i, j) ? "elim" : has(f.pivs, i, j) || (cap === INV_CAP && j >= res.nc) ? "fin" : ""].filter(c => c).join(" ");
      return `<td${cls ? ` class="${cls}"` : ""}><span>${num(v)}</span></td>`;
    }).join("") + "</tr>").join("");
    return `${f.sign < 0 && res.kind === "det" ? '<span class="sgn">−</span>' : ""}<figure><table class="mx${res.kind === "det" ? " det" : ""}">${rows}</table>${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
  };
  const steps = res => res.frames.map((f, k) => {
    const cap = res.kind === "inverse" ? (k === res.rref ? INV_CAP : "") : res.kind === "det" ? (k === res.echelon ? "上三角形" : "")
      : k === res.rref ? (k === res.echelon ? "行阶梯形，也是行最简形" : "行最简形") : k === res.echelon ? "行阶梯形" : "";
    const arrow = k ? `<span class="arr${res.kind === "det" ? " eq" : ""}"><span>${opText(f.ops[0])}</span><i></i><span>${f.ops.slice(1).map(opText).join("<br>")}</span></span>` : "";
    return `<span class="unit">${arrow}${matrix(f, res, cap)}</span>`;
  }).join("");
  const x = j => sub("x", j + 1), al = j => `<i>α</i><sub>${j + 1}</sub>`;
  const nb = h => `<span class="eqn">${h}</span>`;  // 一个式子不在中间断行
  const vec = v => nb(`(${v.map(num).join(", ")})<sup>T</sup>`);
  const list = (cols, name) => cols.map(name).join("、");
  const tag = (cls, text) => `<b class="tag ${cls}">${text}</b>`;
  // 线性组合：系数是 0 的不写，1 不写
  const combo = (coef, names) => {
    const parts = [];
    coef.forEach((c, i) => { if (!isZero(c)) parts.push((c.n < 0n ? (parts.length ? " − " : "−") : parts.length ? " + " : "") + times(abs(c), names[i])); });
    return parts.join("") || "0";
  };

  const systemText = (res, M0) => {
    const s = LA.solve(res), n = res.nc, homog = M0.every(row => isZero(row[n]));
    const ranks = `${nb(`<i>r</i>(<i>A</i>) = ${s.rA}`)}，${nb(`<i>r</i>(<i>A</i> | <b class="v">b</b>) = ${s.rAb}`)}`;
    if (s.kind === "none") {
      const d = res.frames[res.frames.length - 1].M[s.row][n];
      return `<p>${tag("bad", "无解")}第 ${s.row + 1} 行成了 0 = ${num(d)}，方程组矛盾。${ranks}，两个秩不相等。</p>`;
    }
    if (s.kind === "unique") {
      const ans = s.eta.every(isZero) ? `只有零解 <b class="v">x</b> = <b class="v">0</b>。`
        : `${s.eta.map((v, j) => nb(`${x(j)} = ${num(v)}`)).join("，")}，即 <b class="v">x</b> = ${vec(s.eta)}。`;
      return `<p>${tag("ok", "唯一解")}每个未知数所在的列都有主元。${ranks}，等于未知数的个数 ${n}。</p><p class="ans">${ans}</p>`;
    }
    const ks = s.free.length === 1 ? ["<i>k</i>"] : s.free.map((_, t) => sub("k", t + 1));
    const general = (homog ? "" : vec(s.eta) + " + ") + s.xis.map((v, t) => nb(ks[t] + vec(v))).join(" + ");
    const where = s.pc.length ? `主元在第 ${s.pc.map(c => c + 1).join("、")} 列，主元变量是 ${list(s.pc, x)}；`
      + `第 ${s.free.map(c => c + 1).join("、")} 列没有主元，自由变量是 ${list(s.free, x)}。` : `系数全是 0，没有主元，${n} 个未知数都是自由变量。`;
    return `<p>${tag("ok", "无穷多解")}${where}${ranks}，小于未知数的个数 ${n}。</p>`
      + `<p class="ans">通解 <b class="v">x</b> = ${general}（${ks.join("、")} 任意）。</p>`
      + `<p class="how">${homog ? "基础解系" : "第一个向量是特解：自由变量都取 0。后面"}的 ${s.free.length} 个向量这样得到：${homog ? "" : "把常数列换成 0，"}`
      + `自由变量轮流取 1、其余取 0，再由行最简形算出主元变量。</p>`;
  };
  const matrixText = res => {
    const c = LA.columns(res), names = c.pc.map(al);
    if (!c.rank) return `<p>${tag("ok", "秩为 0")}这是零矩阵，${nb("<i>r</i>(<i>A</i>) = 0")}。</p>`;
    let out = `<p>${tag("ok", `秩为 ${c.rank}`)}行阶梯形有 ${c.rank} 个主元，${nb(`<i>r</i>(<i>A</i>) = ${c.rank}`)}。主元在第 ${c.pc.map(j => j + 1).join("、")} 列。</p>`;
    out += `<p class="ans">把各列记作 ${al(0)}${res.n > 1 ? `, …, ${al(res.n - 1)}` : ""}：${names.join("、")} 是列向量组的一个极大线性无关组`;
    out += c.rest.length ? `；${c.rest.map(o => nb(`${al(o.j)} = ${combo(o.coef, names)}`)).join("，")}。</p><p class="how">其余各列的系数，就是行最简形里那一列的数。</p>`
      : "，各列线性无关。</p>";
    return out;
  };

  const plain = M => `<table class="mx">${M.map(row => `<tr>${row.map(v => `<td><span>${num(v)}</span></td>`).join("")}</tr>`).join("")}</table>`;
  const inverseText = res => {
    const v = LA.inverse(res);
    if (!v) {
      const z = res.frames[res.frames.length - 1].zero;
      return `<p>${tag("bad", "不可逆")}左半边第 ${z + 1} 行全是 0，说明 ${nb(`<i>r</i>(<i>A</i>) &lt; ${res.nc}`)}，<i>A</i> 没有逆矩阵，到此停止。</p>`;
    }
    const factor = isOne(v.den) ? "" : num(LA.div(LA.ONE, v.den));
    return `<p>${tag("ok", "可逆")}左半边化成了 <i>E</i>，右半边就是 <i>A</i><sup>−1</sup>。</p>`
      + `<div class="ans row"><span><i>A</i><sup>−1</sup> = ${factor}</span>${plain(v.whole)}</div>`
      + `<p class="how">${factor ? "各个数的公分母提到了矩阵外面。" : ""}验算：<i>A</i> 乘以 <i>A</i><sup>−1</sup> 应当得 <i>E</i>。</p>`;
  };
  const detText = res => {
    const d = LA.det(res), A = "|<i>A</i>|", turn = d.swaps ? `换过 ${d.swaps} 次行，变号 ${d.swaps} 次${d.swaps % 2 ? "，前面留一个负号" : "，正负抵消"}。` : "";
    if (res.singular) {
      return `<p>${tag("ok", "行列式为 0")}第 ${res.frames[res.frames.length - 1].zero + 1} 行全是 0，所以 ${nb(`${A} = 0`)}，<i>A</i> 不可逆。</p>`;
    }
    const prod = d.diag.map((v, i) => (i && v.n < 0n ? `(${num(v)})` : num(v))).join(" × "), odd = d.swaps % 2 === 1;
    const shown = odd ? `−${d.diag.length > 1 || d.diag[0].n < 0n ? `(${prod})` : prod}` : prod;
    return `<p>${tag("ok", "行列式不为 0")}化成了上三角形，行列式等于对角线上的数相乘。${turn}</p>`
      + `<p class="ans">${A} = ${d.diag.length > 1 || odd ? `${shown} = ` : ""}${num(d.value)}</p>`
      + `<p class="how">每一步都用等号连接：把一行的倍数加到另一行，行列式不变；交换两行，前面添一个负号。${A} ≠ 0，<i>A</i> 可逆。</p>`;
  };

  LA.ui = { num, tag, nb };  // drag.js 也用
  // 四种工具各自的文字；square 的只收方阵，max 是最多几阶
  const CN = "〇一二三四五六七八";  // 阶数写汉字，和讲义一样
  const HINT = "可以填整数、分数（如 -3/2）和小数", ROWS = "一行写一行，数之间用空格隔开";
  const KINDS = {
    elim: { label: "增广矩阵：一行是一个方程，先写各个未知数的系数，最后一个数是等号右边的常数", go: "一步步消元",
      hint: HINT + "；方程里没有的未知数，系数填 0", size: r => `${r.m} 个方程，${r.nc} 个未知数`, text: systemText },
    rank: { label: `矩阵：${ROWS}`, go: "化成行最简形", hint: HINT, size: r => `${r.m} 行 ${r.n} 列`, text: matrixText },
    inverse: { label: `方阵 A：${ROWS}。右边的单位矩阵会自动添上`, go: "求逆", hint: HINT, size: r => `${CN[r.nc]}阶方阵`, text: inverseText, square: "求逆", max: 6 },
    det: { label: `方阵 A：${ROWS}`, go: "算行列式", hint: HINT, size: r => `${CN[r.nc]}阶行列式`, text: detText, square: "算行列式", max: 8 },
  };
  const run = (el, kind) => {
    const K = KINDS[kind], out = el.querySelector(".out"), p = LA.parseMatrix(el.querySelector("textarea").value, kind === "elim" ? 2 : 1);
    const m = p.M && p.M.length, n = p.M && p.M[0].length;
    const msg = !p.M ? p.msg : K.square && m !== n ? `${K.square}要用方阵，行数和列数相等；这里是 ${m} 行 ${n} 列。`
      : K.square && n > K.max ? `矩阵太大了，这里最多算${CN[K.max]}阶。` : "";
    if (msg) { out.innerHTML = `<p class="err">${esc(msg)}</p>`; return; }
    const res = LA.eliminate(p.M, kind);
    out.innerHTML = `<p class="size">${K.size(res)}。${res.frames.length > 1 ? `共 ${res.frames.length - 1} 步：` : "不用变换："}</p><div class="steps">${steps(res)}</div>`
      + `<div class="res">${K.text(res, p.M)}</div>`;
  };
  for (const el of document.querySelectorAll(".tool")) {
    const kind = el.dataset.tool, K = KINDS[kind];
    if (!K) continue;  // 可以拖的图归 drag.js 管
    const ex = JSON.parse(el.dataset.examples || "[]");
    el.innerHTML = `<div class="ex"><span>讲义里的例题：</span>${ex.map((e, i) => `<button type="button" class="chip" data-i="${i}">${esc(e.name)}</button>`).join("")}</div>`
      + `<label>${K.label}<textarea rows="4" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea></label>`
      + `<div class="go"><button type="button" class="run">${K.go}</button><span>${K.hint}</span></div>`
      + `<div class="out" aria-live="polite"></div>`;
    const ta = el.querySelector("textarea"), chips = [...el.querySelectorAll(".chip")];
    const pick = i => { ta.value = ex[i].rows; ta.rows = Math.max(3, ex[i].rows.split("\n").length); chips.forEach((c, j) => c.classList.toggle("on", j === i)); run(el, kind); };
    chips.forEach((c, i) => { c.onclick = () => pick(i); });
    el.querySelector(".run").onclick = () => { chips.forEach(c => c.classList.remove("on")); run(el, kind); };
    if (ex.length) pick(0);
  }
})();
