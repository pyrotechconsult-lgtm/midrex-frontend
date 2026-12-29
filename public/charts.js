// Small SVG chart set. Every chart has a hover readout and a table view.
const NS = "http://www.w3.org/2000/svg";
export const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const GAS = { H2: "--s1", CO: "--s2", H2O: "--s3", CO2: "--s4", CH4: "--s5", N2: "--s6" };
export const GASN = { H2: "H₂", CO: "CO", H2O: "H₂O", CO2: "CO₂", CH4: "CH₄", N2: "N₂", O2: "O₂" };
export const PHASE = { Fe2O3: "--s8", Fe3O4: "--s7", FeO: "--s6", Fe: "--s5", Fe3C: "--s4" };
export const PHASEN = { Fe2O3: "Fe₂O₃", Fe3O4: "Fe₃O₄", FeO: "FeO", Fe: "Fe", Fe3C: "Fe₃C" };

export function fmt(v, d) {
  if (v === null || v === undefined || Number.isNaN(v)) return "n/a";
  if (d === undefined) { const a = Math.abs(v); d = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : a === 0 ? 0 : 5; }
  if (v !== 0 && Math.abs(v) < 1e-4) return v.toExponential(1);
  const z = Number(v.toFixed(d)); return (z === 0 ? 0 : z).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "class") e.className = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
export function s(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  for (const c of kids.flat()) if (c !== null && c !== undefined) e.append(c);
  return e;
}
export function ticks(lo, hi, n = 5) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const st = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p, out = [];
  for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
  return out;
}
export function domain(vals, { zero = false, pad = 0.06, min } = {}) {
  let lo = Infinity, hi = -Infinity;
  for (const v of vals) if (v !== null && Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!Number.isFinite(lo)) return [0, 1];
  if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (min && hi - lo < min) { const c = (lo + hi) / 2; lo = c - min / 2; hi = c + min / 2; }
  if (hi === lo) { const e = Math.abs(hi) * 0.02 || 1; lo -= e; hi += e; }
  const d = (hi - lo) * pad;
  return [zero && lo === 0 ? 0 : lo - d, zero && hi === 0 ? 0 : hi + d];
}
const tip = () => document.getElementById("tip");
export function showTip(ev, title, rows) {
  const t = tip(); t.replaceChildren(el("b", {}, title), ...rows.map(([a, b]) => el("div", {}, el("span", {}, a), el("span", {}, b))));
  t.hidden = false;
  const r = t.getBoundingClientRect();
  t.style.left = Math.max(4, Math.min(innerWidth - r.width - 8, ev.clientX + 14)) + "px";
  t.style.top = Math.max(4, Math.min(innerHeight - r.height - 8, ev.clientY + 14)) + "px";
}
export const hideTip = () => { tip().hidden = true; };

const watch = new ResizeObserver(es => { for (const e of es) { const f = e.target._draw; if (f && Math.abs(e.contentRect.width - (e.target._w || 0)) > 2) f(); } });
function mount(host, draw) {
  const box = el("div", { class: "plot" }); host.append(box);
  box._draw = () => { const w = box.clientWidth; if (w < 40) return; box._w = w; box.replaceChildren(draw(w)); };
  watch.observe(box); box._draw();
  return box;
}
export function redrawAll() { document.querySelectorAll(".plot").forEach(b => b._draw?.()); }

export function panel(parent, title, cls = "w6", note) {
  const tools = el("span"), head = el("header", {}, el("h3", {}, title), tools), body = el("div", { class: "body" });
  parent.append(el("section", { class: `panel ${cls}` }, head, body, note ? el("p", { class: "note" }, note) : null));
  body._tools = tools; body._title = title;
  return body;
}
function legend(body, series) {
  if (series.length < 2) return;
  body.append(el("div", { class: "legend" }, series.map(q => { const v = s("svg", { width: 22, height: 10, "aria-hidden": "true" }); v.append(q.block ? s("rect", { width: 12, height: 10, x: 5, rx: 2, fill: q.color }) : s("line", { x1: 0, x2: 22, y1: 5, y2: 5, stroke: q.color, "stroke-width": 2.5, "stroke-dasharray": q.dash || null })); return el("span", {}, v, q.name); })));
}
export function table(head, rows, cls = {}) {
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, head.map((h, i) => el("th", { scope: "col", class: cls[i] }, h)))),
    el("tbody", {}, rows.map(r => el("tr", { class: r.sum ? "sum" : null }, (r.cells || r).map((c, i) => el("td", { class: cls[i] }, c instanceof Node ? c : typeof c === "number" ? fmt(c) : c ?? "n/a")))))));
}
export function toggle(body, make) {
  let tab = null;
  const b = el("button", { type: "button", "aria-pressed": "false", "aria-label": `Show ${body._title} as a table` }, "Table");
  b.onclick = () => { if (tab) { tab.remove(); tab = null; } else { tab = make(); body.append(tab); } [...body.children].forEach(c => { if (c !== tab) c.hidden = !!tab; }); b.setAttribute("aria-pressed", String(!!tab)); b.textContent = tab ? "Chart" : "Table"; if (!tab) body.querySelectorAll(".plot").forEach(p => p._draw?.()); };
  body._tools.append(b);
}
const col = c => c?.startsWith("--") ? css(c) : c;

/** opt: x, series[{name,y,color,dash}], xLabel, yLabel, depth, zones, hlines, vlines, band{lo,hi,color}, points, zero, height, yDomain, digits */
export function lines(body, opt) {
  const get = () => opt.series.map((q, i) => ({ ...q, color: col(q.color || `--s${i + 1}`) }));
  legend(body, [...get(), ...(opt.points || []).map(p => ({ ...p, color: col(p.color), block: true }))]);
  const h = opt.height || (opt.depth ? 380 : 230);
  mount(body, w => {
    const series = get(), all = series.flatMap(q => q.y).concat(opt.band ? [...opt.band.lo, ...opt.band.hi] : [], (opt.points || []).flatMap(p => p.y), (opt.hlines || []).filter(q => !q.soft).map(q => q.y));
    const val = opt.yDomain || domain(all, { zero: opt.zero, min: opt.min }), ind = opt.xDomain || (opt.depth ? [0, Math.max(...opt.x)] : domain(opt.x, { pad: 0 }));
    const endlab = !opt.depth && series.length > 1 && series.length <= 4 && !opt.noEnd;
    const L = opt.depth ? 44 : 54, R = endlab ? Math.min(118, 20 + 6.6 * Math.max(...series.map(q => q.name.length))) : 14, T = 8, B = 36, pw = w - L - R, ph = h - T - B;
    const X = opt.depth ? v => L + (v - val[0]) / (val[1] - val[0]) * pw : v => L + (v - ind[0]) / (ind[1] - ind[0]) * pw;
    const Y = opt.depth ? v => T + (v - ind[0]) / (ind[1] - ind[0]) * ph : v => T + ph - (v - val[0]) / (val[1] - val[0]) * ph;
    const g = s("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": `${body._title}. ${opt.yLabel} against ${opt.xLabel}` });
    const over = [], zl = (x, y, t) => { over.push(s("text", { x, y, "text-anchor": "end", class: "zl" }, t)); return ""; }, hair = css("--hair"), line = css("--line"), ink = css("--ink");
    (opt.zones || []).forEach((z, i) => { if (opt.depth) { if (i % 2) g.append(s("rect", { x: L, width: pw, y: Y(z.from), height: Y(z.to) - Y(z.from), fill: css("--well"), opacity: .55 })); g.append(zl(L + pw - 4, Y(z.from) + 13, z.label)); } });
    const vt = ticks(val[0], val[1], opt.depth ? Math.max(3, pw / 80 | 0) : 5), it = ticks(ind[0], ind[1], opt.depth ? 8 : Math.max(3, Math.min(9, pw / 70 | 0)));
    for (const t of vt) opt.depth ? g.append(s("line", { x1: X(t), x2: X(t), y1: T, y2: T + ph, stroke: hair }), s("text", { x: X(t), y: T + ph + 15, "text-anchor": "middle" }, fmtTick(t, vt))) : g.append(s("line", { x1: L, x2: L + pw, y1: Y(t), y2: Y(t), stroke: hair }), s("text", { x: L - 6, y: Y(t) + 4, "text-anchor": "end" }, fmtTick(t, vt)));
    for (const t of it) opt.depth ? g.append(s("text", { x: L - 6, y: Y(t) + 4, "text-anchor": "end" }, fmtTick(t, it))) : g.append(s("text", { x: X(t), y: T + ph + 15, "text-anchor": "middle" }, fmtTick(t, it)));
    g.append(s("text", { x: L + pw / 2, y: h - 4, "text-anchor": "middle" }, opt.depth ? opt.yLabel : opt.xLabel));
    g.append(s("text", { x: 0, y: 0, transform: `translate(12 ${T + ph / 2}) rotate(-90)`, "text-anchor": "middle" }, opt.depth ? opt.xLabel : opt.yLabel));
    g.append(s("path", { d: `M${L} ${T}V${T + ph}H${L + pw}`, fill: "none", stroke: line }));
    if (opt.band) { let d = ""; opt.x.forEach((x, i) => { d += `${i ? "L" : "M"}${X(x)} ${Y(opt.band.hi[i])}`; }); for (let i = opt.x.length - 1; i >= 0; i--) d += `L${X(opt.x[i])} ${Y(opt.band.lo[i])}`; g.append(s("path", { d: d + "Z", fill: col(opt.band.color), opacity: .2 })); }
    for (const q of opt.hlines || []) { if (q.y < val[0] || q.y > val[1]) continue; g.append(opt.depth ? s("line", { x1: X(q.y), x2: X(q.y), y1: T, y2: T + ph, stroke: ink, "stroke-dasharray": "3 4" }) : s("line", { x1: L, x2: L + pw, y1: Y(q.y), y2: Y(q.y), stroke: ink, "stroke-dasharray": "3 4" }), opt.depth ? s("text", { x: X(q.y) + (X(q.y) > L + pw * .7 ? -4 : 4), y: T + ph - 6, class: "dl zl", "text-anchor": X(q.y) > L + pw * .7 ? "end" : "start" }, q.label) : s("text", { x: L + 6, y: Y(q.y) - 4, class: "dl zl" }, q.label)); }
    for (const v of opt.vlines || []) if (!opt.depth && v.x >= ind[0] && v.x <= ind[1]) g.append(s("line", { x1: X(v.x), x2: X(v.x), y1: T, y2: T + ph, stroke: line, "stroke-dasharray": "2 3" }), s("text", { x: X(v.x) + 4, y: T + 11 }, v.label));
    const ends = [];
    for (const q of series) {
      let d = "", up = true;
      q.y.forEach((v, i) => { if (v === null || !Number.isFinite(v)) { up = true; return; } const a = opt.depth ? X(v) : X(opt.x[i]), b = opt.depth ? Y(opt.x[i]) : Y(v); d += (up ? "M" : q.step ? `H${a.toFixed(1)}V` : "L") + (q.step && !up ? b.toFixed(1) : `${a.toFixed(1)} ${b.toFixed(1)}`); up = false; });
      g.append(s("path", { d, fill: "none", stroke: q.color, "stroke-width": 2, "stroke-dasharray": q.dash, "stroke-linejoin": "round" }));
      if (endlab) { const last = q.y.findLast(v => v !== null && Number.isFinite(v)); if (last !== undefined) ends.push({ y: Math.max(T + 6, Math.min(T + ph, Y(last))), q }); }
    }
    ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    for (const e of ends) g.append(s("text", { x: L + pw + 5, y: e.y + 4, class: "dl" }, e.q.name));
    for (const p of opt.points || []) p.x.forEach((x, i) => g.append(s("circle", { cx: opt.depth ? X(p.y[i]) : X(x), cy: opt.depth ? Y(x) : Y(p.y[i]), r: 4.5, fill: col(p.color), stroke: css("--plot"), "stroke-width": 2 })));
    g.append(...over);
    const cur = s("line", { stroke: ink, "stroke-width": 1, visibility: "hidden" }), hit = s("rect", { x: L, y: T, width: Math.max(pw, 1), height: ph, fill: "transparent" });
    hit.addEventListener("pointermove", ev => {
      const r = g.getBoundingClientRect(), p = opt.depth ? ind[0] + (ev.clientY - r.top - T) / ph * (ind[1] - ind[0]) : ind[0] + (ev.clientX - r.left - L) / pw * (ind[1] - ind[0]);
      let k = 0; opt.x.forEach((x, i) => { if (Math.abs(x - p) < Math.abs(opt.x[k] - p)) k = i; });
      const c = opt.depth ? Y(opt.x[k]) : X(opt.x[k]);
      for (const [a, b] of Object.entries(opt.depth ? { x1: L, x2: L + pw, y1: c, y2: c } : { x1: c, x2: c, y1: T, y2: T + ph })) cur.setAttribute(a, b);
      cur.setAttribute("visibility", "visible");
      showTip(ev, `${opt.xLabel} ${fmt(opt.x[k])}`, series.map(q => [q.name, fmt(q.y[k], opt.digits)]));
    });
    hit.addEventListener("pointerleave", () => { cur.setAttribute("visibility", "hidden"); hideTip(); });
    g.append(cur, hit);
    return g;
  });
  toggle(body, () => { const st = Math.max(1, Math.ceil(opt.x.length / 120)); return table([opt.xLabel, ...opt.series.map(q => q.name)], opt.x.filter((_, i) => i % st === 0).map((x, i) => [fmt(x), ...opt.series.map(q => fmt(q.y[i * st], opt.digits))])); });
}
const fmtTick = (t, all) => { const st = all.length > 1 ? Math.abs(all[1] - all[0]) : 1; if (st < 1e-3) return t === 0 ? "0" : Number(t).toExponential(0); return Number(t).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: Math.max(0, -Math.floor(Math.log10(st) + 1e-9)) }); };

/** Horizontal bars, signed values allowed. items[{name,value,color,note}] */
export function bars(body, { items, unit, digits, max }) {
  const rh = 26;
  mount(body, w => {
    const L = Math.min(210, w * .42), R = 74, h = items.length * rh + 8, pw = w - L - R, d = [Math.min(0, ...items.map(q => q.value)), Math.max(0, max || 0, ...items.map(q => q.value))];
    const X = v => L + (v - d[0]) / (d[1] - d[0] || 1) * pw, g = s("svg", { width: w, height: h, role: "img", "aria-label": body._title });
    items.forEach((q, i) => {
      const y = i * rh + 4, a = X(Math.min(0, q.value)), b = X(Math.max(0, q.value));
      g.append(s("text", { x: L - 8, y: y + 14, "text-anchor": "end", class: "dl" }, q.name), s("rect", { x: a, y: y + 2, width: Math.max(1.5, b - a), height: rh - 10, rx: 2, fill: col(q.color || "--s1") }), s("text", { x: q.value < 0 ? X(0) + 5 : b + 5, y: y + 14, class: "dl" }, fmt(q.value, digits)));
      const r = s("rect", { x: 0, y, width: w, height: rh, fill: "transparent" });
      r.addEventListener("pointermove", ev => showTip(ev, q.name, [[unit, fmt(q.value, digits)], ...(q.note ? [["", q.note]] : [])])); r.addEventListener("pointerleave", hideTip); g.append(r);
    });
    g.append(s("line", { x1: X(0), x2: X(0), y1: 0, y2: h, stroke: css("--line") }));
    return g;
  });
  body.append(el("p", { class: "note" }, unit));
  toggle(body, () => table(["Item", unit], items.map(q => [q.name, fmt(q.value, digits)])));
}
/** Stacked 100 % rows. rows[{name, parts:{key:value}}], keys map key->{name,color} */
export function stacked(body, { rows, keys, unit = "%" }) {
  legend(body, Object.values(keys).map(k => ({ name: k.name, color: col(k.color), block: true })));
  mount(body, w => {
    const L = Math.min(170, w * .34), rh = 34, h = rows.length * rh + 4, pw = w - L - 6, g = s("svg", { width: w, height: h, role: "img", "aria-label": body._title });
    rows.forEach((r, i) => {
      const tot = Object.values(r.parts).reduce((a, b) => a + b, 0) || 1; let x = L;
      g.append(s("text", { x: L - 8, y: i * rh + 20, "text-anchor": "end", class: "dl" }, r.name));
      for (const [k, m] of Object.entries(keys)) {
        const v = r.parts[k] || 0, wd = v / tot * pw; if (wd < .3) continue;
        const b = s("rect", { x: x + 1, y: i * rh + 5, width: Math.max(.5, wd - 2), height: rh - 12, rx: 2, fill: col(m.color) });
        b.addEventListener("pointermove", ev => showTip(ev, r.name, [[m.name, `${fmt(v, 2)} ${unit}`]])); b.addEventListener("pointerleave", hideTip); g.append(b);
        if (wd > 34) g.append(s("text", { x: x + wd / 2, y: i * rh + 20, "text-anchor": "middle", style: "fill:#0d191e;pointer-events:none;font-weight:600" }, fmt(v, 1)));
        x += wd;
      }
    });
    return g;
  });
  toggle(body, () => table(["Stream", ...Object.values(keys).map(k => `${k.name}, ${unit}`)], rows.map(r => [r.name, ...Object.keys(keys).map(k => fmt(r.parts[k] || 0, 2))])));
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const RAMPS = { heat: ["#2a1a26", "#6e1f2c", "#b83a24", "#e8792a", "#f7bf55", "#fdf0c4"], blue: ["#cce3fd", "#9dc8f7", "#519ced", "#2370cd", "#0e3d7e"], metal: ["#6e2a1c", "#96553c", "#9b8478", "#a9b1b3", "#dfe8ea"] };
export function ramp(name, t) { const r = RAMPS[name].map(hex), p = Math.max(0, Math.min(.99999, Number.isFinite(t) ? t : 0)) * (r.length - 1), i = Math.floor(p); return mix(r[i], r[i + 1], p - i).map(Math.round); }
export const rampCss = (name, t) => `rgb(${ramp(name, t).join()})`;
export const rampGradient = name => `linear-gradient(90deg, ${RAMPS[name].join()})`;
export function rampLegend(name, lo, hi, unit) { return el("div", { class: "rampbox" }, el("span", {}, fmt(lo, 0)), el("div", { class: "ramp", style: `background:${rampGradient(name)}` }), el("span", {}, `${fmt(hi, 0)} ${unit}`)); }

/** Field over (time, depth) or a categorical grid. z[row][col]; opt.yDown puts row 0 on top. */
export function heatmap(body, { xs, ys, z, xLabel, yLabel, unit, scale = "heat", height = 260, yDown, cells, ring, digits = 1 }) {
  const flat = z.flat().filter(v => v !== null && Number.isFinite(v)), lo = Math.min(...flat), hi = Math.max(...flat);
  mount(body, w => {
    const L = 52, R = 10, T = 6, B = 36, pw = w - L - R, ph = height - T - B, g = s("svg", { width: w, height, role: "img", "aria-label": `${body._title}, ${unit}` });
    const nx = xs.length, ny = ys.length, row = j => yDown ? j : ny - 1 - j;
    if (cells) {
      const cw = pw / nx, ch = ph / ny;
      z.forEach((r, j) => r.forEach((v, i) => {
        const t = v === null ? 0 : (v - lo) / (hi - lo || 1), c = s("rect", { x: L + i * cw + 1, y: T + row(j) * ch + 1, width: cw - 2, height: ch - 2, rx: 2, fill: v === null ? css("--well") : rampCss(scale, t), stroke: ring?.[j]?.[i] ? css("--ink") : "none", "stroke-width": 2 });
        c.addEventListener("pointermove", ev => showTip(ev, `${fmt(v, digits)} ${unit}`, [[xLabel, fmt(xs[i])], [yLabel, fmt(ys[j])], ...(ring ? [["Screens", ring[j][i] ? "inside" : "outside"]] : [])])); c.addEventListener("pointerleave", hideTip);
        g.append(c); if (cw > 40) g.append(s("text", { x: L + (i + .5) * cw, y: T + (row(j) + .5) * ch + 4, "text-anchor": "middle", style: `pointer-events:none;font-weight:600;fill:${(scale === "blue" ? t > .5 : t < .55) && v !== null ? "#fff" : "#14242b"}` }, v === null ? "no solution" : fmt(v, digits)));
      }));
      xs.forEach((x, i) => g.append(s("text", { x: L + (i + .5) * cw, y: T + ph + 15, "text-anchor": "middle" }, fmt(x)))); ys.forEach((y, j) => g.append(s("text", { x: L - 6, y: T + (row(j) + .5) * ch + 4, "text-anchor": "end" }, fmt(y))));
    } else {
      const cv = document.createElement("canvas"); cv.width = nx; cv.height = 240; const cx = cv.getContext("2d"), im = cx.createImageData(nx, 240), y1 = Math.max(...ys);
      for (let q = 0; q < 240; q++) { const d = q / 239 * y1; let j = 0; while (j < ny - 2 && ys[j + 1] < d) j++; const f = Math.max(0, Math.min(1, (d - ys[j]) / (ys[j + 1] - ys[j]))); for (let i = 0; i < nx; i++) { const c = ramp(scale, (z[j][i] + (z[j + 1][i] - z[j][i]) * f - lo) / (hi - lo || 1)), o = 4 * (q * nx + i); im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; } }
      cx.putImageData(im, 0, 0);
      const im2 = s("image", { x: L, y: T, width: pw, height: ph, preserveAspectRatio: "none", href: cv.toDataURL() }); g.append(im2);
      const x0 = xs[0], x1 = xs[nx - 1]; for (const t of ticks(x0, x1, 7)) g.append(s("text", { x: L + (t - x0) / (x1 - x0) * pw, y: T + ph + 15, "text-anchor": "middle" }, fmtTick(t, ticks(x0, x1, 7)))); for (const t of ticks(0, y1, 6)) g.append(s("text", { x: L - 6, y: T + t / y1 * ph + 4, "text-anchor": "end" }, String(+t.toFixed(2))));
      im2.addEventListener("pointermove", ev => { const r = g.getBoundingClientRect(), i = Math.round((ev.clientX - r.left - L) / pw * (nx - 1)), d = (ev.clientY - r.top - T) / ph * y1; let j = 0; ys.forEach((y, q) => { if (Math.abs(y - d) < Math.abs(ys[j] - d)) j = q; }); const v = z[j]?.[Math.max(0, Math.min(nx - 1, i))]; showTip(ev, `${fmt(v, digits)} ${unit}`, [[xLabel, fmt(xs[Math.max(0, Math.min(nx - 1, i))])], [yLabel, fmt(ys[j])]]); }); im2.addEventListener("pointerleave", hideTip);
    }
    g.append(s("text", { x: L + pw / 2, y: height - 4, "text-anchor": "middle" }, xLabel), s("text", { transform: `translate(12 ${T + ph / 2}) rotate(-90)`, "text-anchor": "middle" }, yLabel));
    return g;
  });
  body.append(rampLegend(scale, lo, hi, unit));
  toggle(body, () => { const sx = Math.max(1, Math.ceil(xs.length / 14)), sy = Math.max(1, Math.ceil(ys.length / 26)); const ix = xs.map((_, i) => i).filter(i => i % sx === 0), iy = ys.map((_, i) => i).filter(i => i % sy === 0); return table([`${yLabel} by ${xLabel}`, ...ix.map(i => fmt(xs[i]))], iy.map(j => [fmt(ys[j]), ...ix.map(i => fmt(z[j][i], digits))])); });
}
/** Two-sided flow diagram: inputs on the left, outputs on the right, widths to scale. */
export function sankey(body, { left, right, unit, mid = "Shaft", height = 330 }) {
  mount(body, w => {
    const g = s("svg", { width: w, height, role: "img", "aria-label": body._title }), sl = left.reduce((a, q) => a + q.value, 0), sr = right.reduce((a, q) => a + q.value, 0), gap = 12, lab = Math.min(190, w * .27);
    const k = (height - gap * (Math.max(left.length, right.length) + 1)) / Math.max(sl, sr), cx = w / 2, bw = 26, top = (height - sl * k) / 2;
    const side = (arr, tot, dir) => { const room = q => Math.max(q.value * k, 17); let y = Math.max(4, (height - arr.reduce((a, q) => a + room(q), 0) - gap * (arr.length - 1)) / 2), m = top; const x0 = dir < 0 ? lab : w - lab, x1 = cx + dir * bw / 2;
      for (const q of arr) { const t = Math.max(1, q.value * k), xm = (x0 + x1) / 2, c = col(q.color); const p = s("path", { d: `M${x0} ${y}C${xm} ${y} ${xm} ${m} ${x1} ${m}V${m + t}C${xm} ${m + t} ${xm} ${y + t} ${x0} ${y + t}Z`, fill: c, opacity: .72 }); p.addEventListener("pointermove", ev => showTip(ev, q.name, [[unit, fmt(q.value)], ["Share", `${fmt(100 * q.value / tot, 1)} %`]])); p.addEventListener("pointerleave", hideTip);
        g.append(p, s("text", { x: x0 + dir * 6, y: y + t / 2 - 1, "text-anchor": dir < 0 ? "end" : "start", class: "dl" }, q.name), s("text", { x: x0 + dir * 6, y: y + t / 2 + 12, "text-anchor": dir < 0 ? "end" : "start" }, `${fmt(q.value, 1)} ${unit}`)); y += Math.max(t, 17) + gap; m += t; } };
    side(left, sl, -1); side(right, sr, 1);
    g.append(s("rect", { x: cx - bw / 2, y: top, width: bw, height: Math.max(sl, sr) * k, fill: css("--act") }), s("text", { x: cx, y: top - 5, "text-anchor": "middle", class: "dl" }, mid));
    return g;
  });
  toggle(body, () => table(["Stream", "Direction", unit], [...left.map(q => [q.name, "in", fmt(q.value)]), ...right.map(q => [q.name, "out", fmt(q.value)]), { sum: 1, cells: ["Total in, total out", "", `${fmt(left.reduce((a, q) => a + q.value, 0))}, ${fmt(right.reduce((a, q) => a + q.value, 0))}`] }]));
}

/** Chemical names with subscripts. */
export const pretty = n => n.replace(/([A-Za-z)])(\d)/g, (_, a, d) => a + "₀₁₂₃₄₅₆₇₈₉"[d]).replace("→", " to ");
export const span = (a, b) => `${+(+a).toFixed(4)} to ${+(+b).toFixed(4)}`;
