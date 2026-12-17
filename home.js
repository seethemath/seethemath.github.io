// 首页的山谷：W 是起点（单位圆坐标），K 是条件数，都来自 opt/anim/ch02_zigzag.py 的 uv(Q0) 和 KAPPA。
// 路线现场计算，每一步都走到该方向的最低点。
const W=[0.9698284,-0.2437885], K=21.597605, svg=document.querySelector(".stage svg"), knob=document.querySelector("#flat"), out=document.querySelector("output");
const NS="http://www.w3.org/2000/svg", add=(t,c)=>{const e=document.createElementNS(NS,t);e.setAttribute("class",c);svg.append(e);return e;};
const rings=[1.75,1.35,1,.8,.6,.4,.2].map(r=>[r,add("ellipse","ring")]), walk=add("polyline","walk"), goal=add("circle","goal"), from=add("circle","from");
const steps=k=>{ // 偏离 q，H=diag(1,k)；误差降到起点的百万分之一为止
  let q=[W[0],W[1]/Math.sqrt(k)], f=q=>q[0]*q[0]+k*q[1]*q[1], end=1e-6*f(q), p=[q];
  while(f(q)>end&&p.length<200){const g=[q[0],k*q[1]],t=(g[0]*g[0]+g[1]*g[1])/(g[0]*g[0]+k*g[1]*g[1]);q=[q[0]-t*g[0],q[1]-t*g[1]];p.push(q);}
  return p;};
function draw(){
  const s=+knob.value/100, k=Math.pow(K,s), box=svg.getBoundingClientRect(), w=box.width, h=box.height;
  const small=w<600, cx=w*(small?.5:.52), cy=h*(small?.42:.45), round=Math.min(w,h)*(small?.36:.37), a=round+(w*(small?.50:.56)-round)*s, b=a/Math.sqrt(k), tilt=(-24*s);
  svg.setAttribute("viewBox",`0 0 ${w} ${h}`);
  const r=tilt*Math.PI/180, at=q=>[cx+a*(q[0]*Math.cos(r)-q[1]*Math.sin(r)),cy+a*(q[0]*Math.sin(r)+q[1]*Math.cos(r))];
  for(const [m,e] of rings){e.setAttribute("rx",a*m);e.setAttribute("ry",b*m);e.setAttribute("transform",`translate(${cx} ${cy}) rotate(${tilt})`);}
  const p=steps(k), xy=p.map(at);
  walk.setAttribute("points",xy.map(c=>c.map(v=>v.toFixed(1)).join()).join(" "));
  for(const [e,c,rr] of [[goal,[cx,cy],6],[from,xy[0],9]]){e.setAttribute("cx",c[0]);e.setAttribute("cy",c[1]);e.setAttribute("r",rr);}
  out.innerHTML=`${p.length-1}<small>步</small>`;
}
knob.addEventListener("input",draw); addEventListener("resize",draw); draw();
