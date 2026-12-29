// Original Three.js model of a gas-based DRI shaft. Colours on the bed come from solved fields.
import * as T from "./vendor/three.module.min.js";
import { ramp, css, fmt, el, s } from "./charts.js";

export const FIELDS = {
  ts_c: { label: "Solids temperature", unit: "°C", ramp: "heat" },
  tg_c: { label: "Gas temperature", unit: "°C", ramp: "heat" },
  met_pct: { label: "Metallization", unit: "%", ramp: "metal" },
  carbon_pct: { label: "Carbon", unit: "wt %", ramp: "blue" },
};
const lerpAt = (zs, vs, z) => { let i = 0; while (i < zs.length - 2 && zs[i + 1] < z) i++; const f = Math.max(0, Math.min(1, (z - zs[i]) / (zs[i + 1] - zs[i]))); return vs[i] + (vs[i + 1] - vs[i]) * f; };

export function createScene(host) {
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const wrap = el("div", { class: "scene", tabindex: 0, role: "img", "aria-label": "Three-dimensional shaft furnace. Drag or use arrow keys to rotate, wheel or plus and minus to zoom" });
  const lead = s("svg", { style: "position:absolute;inset:0;width:100%;height:100%;pointer-events:none" });
  wrap.append(renderer.domElement, lead); host.append(wrap);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 400);
  scene.add(new T.HemisphereLight(0xe8f2f5, 0x55606a, 2.1));
  const sun = new T.DirectionalLight(0xffffff, 2.4); sun.position.set(14, 26, 22); scene.add(sun);
  const back = new T.DirectionalLight(0xbfd8e4, 1.0); back.position.set(-20, 8, -12); scene.add(back);
  const root = new T.Group(); scene.add(root);
  let data = null, field = "ts_c", cut = true, labels = [], movers = [], bedPaint = null, H = 20, R = 3.2;
  const view = { az: -.62, el: .14, d: 46, y: 0 }, home = { ...view };
  const steel = new T.MeshStandardMaterial({ color: 0x8fa0a7, metalness: .35, roughness: .55, side: T.DoubleSide });
  const pipe = new T.MeshStandardMaterial({ color: 0x6f838b, metalness: .4, roughness: .5 });
  const dark = new T.MeshStandardMaterial({ color: 0x44545b, metalness: .3, roughness: .7 });
  const hot = new T.MeshStandardMaterial({ color: 0xc9612c, metalness: .2, roughness: .6 });
  const cool = new T.MeshStandardMaterial({ color: 0x3f7f9b, metalness: .2, roughness: .6 });
  const layerCols = [0xc9a27a, 0xe4d5b4, 0xf1efe6, 0x7d8e96, 0xb9b9a8, 0xd8c8c0];

  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const rod = (a, b, r, m, seg = 14) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), o = new T.Mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), seg), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); root.add(o); return o; };
  function duct(pts, r, m) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, "catmullrom", .12); const o = new T.Mesh(new T.TubeGeometry(c, 60, r, 14), m); root.add(o); return c; }
  // closed profile revolved over the visible angle, with section faces on both cut planes
  const A0 = 0, SPAN = () => cut ? Math.PI * 1.5 : Math.PI * 2;
  function ring(profile, mat) {
    const g = new T.LatheGeometry([...profile, profile[0]].map(p => new T.Vector2(p[0], p[1])), 72, A0, SPAN()); root.add(new T.Mesh(g, mat));
    if (!cut) return;
    const sh = new T.Shape(profile.map(p => new T.Vector2(p[0], p[1])));
    for (const a of [A0, A0 + SPAN()]) { const f = new T.Mesh(new T.ShapeGeometry(sh), mat); f.rotation.y = a - Math.PI / 2; root.add(f); }
  }
  function build() {
    root.traverse(o => { o.geometry?.dispose(); }); root.clear(); labels = []; movers = [];
    if (!data) return;
    const d = data.resolved_case.design, hr = d.reduction_height_m, ht = d.transition_height_m, hc = d.cooling_height_m; R = d.diameter_m / 2; const rb = d.bottom_diameter_m / 2; H = hr + ht + hc;
    const Y = z => H / 2 - z, yb = Y(hr), yc = Y(hr + ht), yd = Y(H), yt = Y(0), k = data.kpi, lo = data.resolved_case.lower, cdri = lo.mode === "CDRI";
    // lining, drawn with true thicknesses times 1.5 so the layers can be read
    const X = 1.5; let off = 0;
    d.lining_reduction.forEach((q, i) => { const t = q.thickness_mm / 1000 * X, a = R + off, b = a + t, last = i === d.lining_reduction.length - 1; const m = last ? steel : new T.MeshStandardMaterial({ color: layerCols[i % 6], roughness: .95, side: T.DoubleSide });
      ring([[a, yt + 1.7], [b, yt + 1.7], [b, yc], [rb + off + t, yd], [rb + off, yd], [a, yc]], m); off += t; });
    const Ro = R + off;
    ring([[R * .42, yt + 3.0], [R * .42 + .12, yt + 3.1], [Ro, yt + 1.7], [Ro - .14, yt + 1.7]], steel);
    // bed body and pellets on the section
    const core = Math.sqrt(data.profiles.radial?.core?.share || 0), rad = z => z <= hr + ht ? R : R + (rb - R) * (z - hr - ht) / hc;
    const n = 90, prof = [new T.Vector2(.001, yt + .42)]; for (let i = 0; i <= n; i++) { const z = i / n * H; prof.push(new T.Vector2((z <= hr + ht ? R : R + (rb - R) * (z - hr - ht) / hc) - .015, Y(z))); } prof.push(new T.Vector2(.001, yd));
    const vm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }), bg = new T.LatheGeometry(prof, 60, A0, SPAN()), parts = [bg]; root.add(new T.Mesh(bg, vm));
    if (cut) for (const a of [A0, A0 + SPAN()]) { const g = new T.BufferGeometry(), v = [], ix = []; for (let i = 0; i <= n; i++) { const z = i / n * H, r = z <= hr + ht ? R : R + (rb - R) * (z - hr - ht) / hc; const q = r * core; for (const x of [0, q - .012, q + .012, r - .015]) v.push(x * Math.sin(a), Y(z), x * Math.cos(a)); if (i < n) for (let k = 0; k < 3; k++) { const b = 4 * i + k; ix.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } } g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); parts.push(g); root.add(new T.Mesh(g, vm)); }
    const pel = [], ps = Math.max(.095, R * .036); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (cut) for (const a of [A0, A0 + SPAN()]) for (let z = 0; z < H; z += ps * 1.75) { const r = z <= hr + ht ? R : R + (rb - R) * (z - hr - ht) / hc; for (let x = ps; x < r - ps * .6; x += ps * 1.9) { const xx = x + (rnd() - .5) * ps * .7, nn = (a === A0 ? 1 : -1) * ps * .22; pel.push([xx * Math.sin(a) - nn * Math.cos(a) * 1, Y(z) + (rnd() - .5) * ps * .5, xx * Math.cos(a) + nn * Math.sin(a), z]); } }
    for (let i = 0; i < 420; i++) { const r = Math.sqrt(rnd()) * (R - .2), a = rnd() * SPAN(); pel.push([r * Math.sin(a), yt + .42 * (1 - r / R) + .05, r * Math.cos(a), 0]); }
    const im = new T.InstancedMesh(new T.IcosahedronGeometry(ps, 1), new T.MeshStandardMaterial({ roughness: .85 }), pel.length), mx = new T.Matrix4(); pel.forEach((p, i) => im.setMatrixAt(i, mx.makeTranslation(p[0], p[1], p[2]))); root.add(im);
    bedPaint = () => { const p = data.profiles, A = p.radial?.ring?.[field] || p[field], B = p.radial?.core?.[field] || A, f = A.concat(B), lo_ = Math.min(...f), hi = Math.max(...f), c = new T.Color(), at = (z, r = 1e9) => { const q = ramp(FIELDS[field].ramp, (lerpAt(p.z_m, r < rad(z) * core ? B : A, z) - lo_) / (hi - lo_ || 1)); return c.setRGB(q[0] / 255, q[1] / 255, q[2] / 255, T.SRGBColorSpace); };
      for (const g of parts) { const pos = g.attributes.position, cl = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) at(Math.max(0, H / 2 - pos.getY(i)), Math.hypot(pos.getX(i), pos.getZ(i))).toArray(cl, i * 3); g.setAttribute("color", new T.BufferAttribute(cl, 3)); }
      pel.forEach((q, i) => im.setColorAt(i, at(q[3], Math.hypot(q[0], q[2])).offsetHSL(0, 0, ((i * 7919) % 13 - 6) * .008))); im.instanceColor.needsUpdate = true; };
    bedPaint();
    // bustle main and ports
    const br = Ro + .55; const torus = mesh(new T.TorusGeometry(br, .38, 16, 90), hot, 0, yb + .75, 0); torus.rotation.x = Math.PI / 2;
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI + .06; if (cut && a % (2 * Math.PI) > SPAN()) continue; const sx = Math.sin(a), cz = Math.cos(a); rod([br * sx, yb + .6, br * cz], [(R + .02) * sx, yb, (R + .02) * cz], .11, hot, 8); }
    const inlet = duct([[-Ro - 7, yb + .75, -2], [-Ro - 3.4, yb + .75, -1.6], [-br, yb + .75, 0]], .46, hot);
    // top gas ducts
    const topc = [1, -1].map(q => duct([[q * R * .55, yt + 2.3, -R * .5], [q * R * .85, yt + 5.2, -R * .9], [q * (R + 1.5), yt + 6.2, -R - 1.2], [Ro + 5.5, yt + 5.6, -R - 2]], .42, pipe));
    // charging: bin, seal leg, distributor legs
    mesh(new T.CylinderGeometry(1.7, 1.7, 1.7, 36), steel, 0, yt + 9.6, 0); mesh(new T.CylinderGeometry(1.7, .35, 1.5, 36), steel, 0, yt + 8.0, 0); rod([0, yt + 7.3, 0], [0, yt + 4.2, 0], .33, pipe); mesh(new T.CylinderGeometry(.62, .62, .5, 24), dark, 0, yt + 6.4, 0); mesh(new T.CylinderGeometry(.62, .62, .5, 24), dark, 0, yt + 5.0, 0); mesh(new T.CylinderGeometry(.5, R * .42 + .1, 1.0, 36), steel, 0, yt + 3.7, 0);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI + .2; rod([.25 * Math.sin(a), yt + 3.1, .25 * Math.cos(a)], [R * .62 * Math.sin(a), yt + .55, R * .62 * Math.cos(a)], .14, pipe, 8); }
    // cooling circuit
    let cin = null, cout = null;
    if (cdri) { const q = mesh(new T.TorusGeometry(Ro + .1, .24, 14, 80), cool, 0, yc - .55, 0); q.rotation.x = Math.PI / 2; cout = duct([[Ro + .1, yc - .55, 0], [Ro + 2.6, yc - .55, .4], [Ro + 6.2, yc + .4, .6]], .27, cool); mesh(new T.ConeGeometry(rb * .42, rb * .8, 32), cool, 0, yd + 1.3, 0); cin = duct([[-Ro - 5.6, yd + 1.1, 1.2], [-rb - 2, yd + 1.1, .5], [-rb * .2, yd + 1.1, 0]], .22, cool); }
    // discharge
    mesh(new T.CylinderGeometry(rb + off, .5, 1.4, 40), steel, 0, yd - .7, 0); rod([0, yd - 1.4, 0], [0, yd - 3.6, 0], .4, pipe); mesh(new T.CylinderGeometry(.66, .66, .5, 24), dark, 0, yd - 2.4, 0); mesh(new T.BoxGeometry(8, .22, 1.1), dark, 3.2, yd - 4.0, 0);
    const pc = ramp(cdri ? "metal" : "heat", cdri ? .7 : .55), pm = new T.InstancedMesh(new T.IcosahedronGeometry(.13, 1), new T.MeshStandardMaterial({ color: (pc[0] << 16) | (pc[1] << 8) | pc[2], roughness: .8 }), 150); for (let i = 0; i < 150; i++) pm.setMatrixAt(i, mx.makeTranslation(-.4 + rnd() * 7.4, yd - 3.82 + rnd() * .12, (rnd() - .5) * .8)); root.add(pm);
    // structure
    const so = Ro + 1.9; for (const [x, z] of [[-1, -1], [1, -1], [1, 1]]) rod([x * so * .78, yd - 4.6, z * so * .78], [x * so * .78, yt + 3.2, z * so * .78], .13, dark, 8);
    for (const y of [yc - .1, yb + 1.9, yt + 1.9]) { const g = new T.RingGeometry(Ro + .1, Ro + 1.5, 60, 1, Math.PI * .02, Math.PI * 1.46); const m = mesh(g, new T.MeshStandardMaterial({ color: 0x5f727a, side: T.DoubleSide, roughness: .8 }), 0, y, 0); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI * .5 * (cut ? 1 : 0); }
    mesh(new T.BoxGeometry(Ro * 5.5, .2, Ro * 4.4), new T.MeshStandardMaterial({ color: 0x9aa8ad, roughness: 1 }), 0, yd - 4.8, 0);
    // flow markers
    const arrow = (color, size = .24) => new T.Mesh(new T.ConeGeometry(size, size * 2.6, 10), new T.MeshBasicMaterial({ color }));
    const follow = (curve, color, count, sp = .16) => { for (let i = 0; i < count; i++) { const o = arrow(color, .2); root.add(o); movers.push({ o, t: i / count, f: t => { o.position.copy(curve.getPointAt(t)); o.position.z += .62; o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), curve.getTangentAt(t)); }, sp }); } };
    follow(inlet, 0xff9a55, 5); topc.forEach(c => follow(c, 0xdfe9ec, 5)); if (cin) follow(cin, 0x8ad4ee, 4); if (cout) follow(cout, 0x8ad4ee, 4);
    for (let i = 0; i < 9; i++) { const o = arrow(0xffc48f, .17), a = Math.PI * (1.6 + .15 * (i % 3)), r = R * (.35 + .25 * (i % 3)); root.add(o); movers.push({ o, t: i / 9, sp: .1, f: t => { o.position.set(r * Math.sin(a) , Y(hr * (1 - t)), r * Math.cos(a)); o.visible = cut; } }); }
    for (let i = 0; i < 4; i++) { const o = arrow(0x2e3a40, .2); o.rotation.x = Math.PI; root.add(o); movers.push({ o, t: i / 4, sp: .12, f: t => o.position.set(.62, yt + 8.6 - 4.6 * t, .5) }); }
    const cs = data.resolved_case, tgs = data.streams.gases.find(g => g.name === "Top gas");
    const L = (side, p, name, val) => labels.push({ side, p: new T.Vector3(...p), node: null, name, val });
    L(0, [-1.7, yt + 9.6, 0], "Oxide charge", `${fmt(cs.burden.wet_tph, 0)} t/h wet`); L(1, [R + 1.5, yt + 6.1, -R - 1], "Top gas", `${fmt(tgs.wet_knm3h, 0)} kNm³/h, ${fmt(k.top_c, 0)} °C`); L(0, [-R * .6, yt + .4, R * .3], "Stockline", `${fmt(data.profiles.ts_c[0], 0)} °C solids`);
    L(1, [R * .75, Y(hr * .55), 0], "Reduction zone", `${fmt(hr, 1)} m, ${fmt(k.residence_h.reduction, 1)} h`); L(0, [-br, yb + .75, 0], "Bustle gas", `${fmt(cs.gas.flow_knm3h, 0)} kNm³/h, ${fmt(cs.gas.temperature_c, 0)} °C`); L(1, [R * .8, Y(hr + ht / 2), 0], "Transition zone", `${fmt(k.met_bustle_pct, 1)} % metallized above`);
    if (cdri) { L(1, [Ro + 2.6, yc - .55, .4], "Cooling gas offtake", `${fmt(data.streams.gases.find(g => g.name === "Cooling gas offtake")?.temp_c, 0)} °C`); L(0, [-rb - 2, yd + 1.1, .5], "Cooling gas supply", `${fmt(lo.cooling_knm3h, 0)} kNm³/h`); } else L(0, [-rb, yd + 1.6, 0], "Hot discharge cone", "no cooling gas");
    L(1, [3, yd - 3.8, .3], `${lo.mode} discharge`, `${fmt(k.dri_tph, 1)} t/h, ${fmt(k.met_pct, 1)} %, ${fmt(k.dri_c, 0)} °C`); L(0, [-Ro, Y(hr * .3), 0], "Shell", `${fmt(Math.max(...data.wall.zones.map(z => z.shell_max_c)), 0)} °C max`);
    wrap.querySelectorAll(".callout").forEach(n => n.remove()); for (const q of labels) { q.node = el("div", { class: "callout" }, `${q.name} `, el("b", {}, q.val)); q.line = s("line", { stroke: css("--ink"), "stroke-width": 1, opacity: .6 }); q.dot = s("circle", { r: 3, fill: css("--ink") }); wrap.append(q.node); }
    lead.replaceChildren(...labels.flatMap(q => [q.line, q.dot]));
    home.d = view.d = (H + 17) * 1.86; movers.forEach(q => q.f(q.t));
  }
  function place() {
    const w = wrap.clientWidth, h = wrap.clientHeight, small = w < 480;
    for (const side of [0, 1]) { const list = labels.filter(q => q.side === side).map(q => { const v = q.p.clone().project(cam); return { q, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; }).sort((a, b) => a.y - b.y); let last = -99;
      for (const o of list) { const hidden = small && ["Stockline", "Shell", "Transition zone", "Cooling gas offtake", "Cooling gas supply"].includes(o.q.name); o.q.node.hidden = hidden; o.q.line.setAttribute("visibility", hidden ? "hidden" : "visible"); o.q.dot.setAttribute("visibility", hidden ? "hidden" : "visible"); if (hidden) continue; const nw = o.q.node.offsetWidth, y = Math.max(16, last + 27, Math.min(h - 16, o.y)); last = y; const x = side ? w - nw / 2 - 8 : nw / 2 + 8; o.q.node.style.left = x + "px"; o.q.node.style.top = y + "px"; const e = side ? x - nw / 2 : x + nw / 2; for (const [k, v] of Object.entries({ x1: e, y1: y, x2: o.x, y2: o.y })) o.q.line.setAttribute(k, v); o.q.dot.setAttribute("cx", o.x); o.q.dot.setAttribute("cy", o.y); } }
  }
  function draw() {
    const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const dd = view.d * Math.max(1, .95 / cam.aspect); cam.position.set(dd * Math.cos(view.el) * Math.sin(view.az), dd * Math.sin(view.el) + view.y + 1.6, dd * Math.cos(view.el) * Math.cos(view.az)); cam.lookAt(0, view.y + 2.2, 0); renderer.render(scene, cam); place();
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)"); let seen = false, raf = 0, prev = 0;
  const loop = t => { raf = 0; const dt = Math.min(.1, (t - prev) / 1000); prev = t; for (const q of movers) { q.t = (q.t + q.sp * dt) % 1; q.f(q.t); } draw(); run(); };
  const run = () => { if (!raf && seen && !document.hidden && !calm.matches && wrap.isConnected && !api.frozen) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) { draw(); run(); } }).observe(wrap); document.addEventListener("visibilitychange", run); new ResizeObserver(() => draw()).observe(wrap);
  let grab = null; const turn = (a, b) => { view.az += a; view.el = Math.max(-.25, Math.min(1.25, view.el + b)); draw(); }, zoom = f => { view.d = Math.max(home.d * .35, Math.min(home.d * 1.6, view.d * f)); draw(); };
  wrap.addEventListener("pointerdown", e => { grab = [e.clientX, e.clientY]; wrap.setPointerCapture(e.pointerId); }); wrap.addEventListener("pointermove", e => { if (!grab) return; turn(-(e.clientX - grab[0]) * .007, (e.clientY - grab[1]) * .005); grab = [e.clientX, e.clientY]; }); wrap.addEventListener("pointerup", () => { grab = null; }); wrap.addEventListener("pointercancel", () => { grab = null; });
  wrap.addEventListener("wheel", e => { if (!e.ctrlKey && document.activeElement !== wrap) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : .93); }, { passive: false });
  wrap.addEventListener("keydown", e => { const k = { ArrowLeft: () => turn(-.12, 0), ArrowRight: () => turn(.12, 0), ArrowUp: () => turn(0, .08), ArrowDown: () => turn(0, -.08), "+": () => zoom(.9), "=": () => zoom(.9), "-": () => zoom(1.1) }[e.key]; if (k) { e.preventDefault(); k(); } });
  const api = { node: wrap, frozen: false, update(r) { data = r; const keep = { ...view }; build(); if (api.once) Object.assign(view, { az: keep.az, el: keep.el, d: keep.d }); api.once = true; draw(); run(); }, field(f) { field = f; bedPaint?.(); draw(); }, cut(v) { cut = v; if (data) build(); draw(); }, reset() { Object.assign(view, home, { d: (H + 17) * 1.86 }); draw(); }, zoom, turn, attach(h) { h.append(wrap); draw(); run(); }, draw, repaint() { if (data) build(); draw(); } };
  return api;
}

/** Readable 2D section with the solved field, used beside charts and when WebGL is missing. */
export function section(r, field, w = 420, h = 640) {
  const d = r.resolved_case.design, p = r.profiles, f = p.radial?.ring?.[field] || p[field], fc = p.radial?.core?.[field], all = f.concat(fc || []), lo = Math.min(...all), hi = Math.max(...all), core = Math.sqrt(p.radial?.core?.share || 0), H = d.reduction_height_m + d.transition_height_m + d.cooling_height_m, meta = FIELDS[field];
  const th = d.lining_reduction.reduce((a, q) => a + q.thickness_mm, 0) / 1000, k = Math.min((h - 120) / H, (w - 210) / (d.diameter_m + 2 * th)), cx = w / 2, y0 = 70, Y = z => y0 + z * k, Rz = z => (z <= H - d.cooling_height_m ? d.diameter_m : d.diameter_m + (d.bottom_diameter_m - d.diameter_m) * (z - H + d.cooling_height_m) / d.cooling_height_m) / 2 * k;
  const g = s("svg", { viewBox: `0 0 ${w} ${h}`, width: "100%", role: "img", "aria-label": `Shaft section coloured by ${meta.label}`, style: "font:500 12px var(--num)" }), id = "fld" + Math.random().toString(36).slice(2, 7), gr = s("linearGradient", { id, x1: 0, x2: 0, y1: 0, y2: 1 });
  p.z_m.forEach((z, i) => gr.append(s("stop", { offset: z / H, "stop-color": `rgb(${ramp(meta.ramp, (f[i] - lo) / (hi - lo || 1)).join()})` }))); const gc = s("linearGradient", { id: id + "c", x1: 0, x2: 0, y1: 0, y2: 1 }); if (fc) p.z_m.forEach((z, i) => gc.append(s("stop", { offset: z / H, "stop-color": `rgb(${ramp(meta.ramp, (fc[i] - lo) / (hi - lo || 1)).join()})` }))); g.append(s("defs", {}, gr, gc));
  const out = (e) => `M${cx - Rz(0) - e} ${Y(0)}V${Y(H - d.cooling_height_m)}L${cx - Rz(H) - e} ${Y(H)}H${cx + Rz(H) + e}L${cx + Rz(0) + e} ${Y(H - d.cooling_height_m)}V${Y(0)}Z`;
  let e = th * k; const cols = ["#c9a27a", "#e4d5b4", "#f1efe6", "#7d8e96", "#b9b9a8", "#d8c8c0"]; const lay = d.lining_reduction; for (let i = lay.length - 1; i >= 0; i--) { g.append(s("path", { d: out(e), fill: i === lay.length - 1 ? "#7d8e96" : cols[i % 6] })); e -= lay[i].thickness_mm / 1000 * k; }
  g.append(s("path", { d: out(0), fill: `url(#${id})` }));
  if (fc) g.append(s("path", { d: `M${cx - core * Rz(0)} ${Y(0)}V${Y(H - d.cooling_height_m)}L${cx - core * Rz(H)} ${Y(H)}H${cx + core * Rz(H)}L${cx + core * Rz(0)} ${Y(H - d.cooling_height_m)}V${Y(0)}Z`, fill: `url(#${id}c)` }));
  const ink = "var(--ink)", soft = "var(--soft)", txt = (x, y, t, a = "start", c = ink) => g.append(s("text", { x, y, "text-anchor": a, fill: c }, t)), arrow = (x1, y1, x2, y2, c) => { const a = Math.atan2(y2 - y1, x2 - x1); g.append(s("line", { x1, y1, x2, y2, stroke: c, "stroke-width": 3 }), s("path", { d: `M${x2} ${y2}L${x2 - 9 * Math.cos(a - .5)} ${y2 - 9 * Math.sin(a - .5)}L${x2 - 9 * Math.cos(a + .5)} ${y2 - 9 * Math.sin(a + .5)}Z`, fill: c })); };
  const zb = d.reduction_height_m, zt = zb + d.transition_height_m, oute = Rz(0) + th * k, cd = r.resolved_case.lower.mode === "CDRI";
  arrow(cx, 20, cx, Y(0) - 6, ink); txt(cx + 8, 24, "Oxide"); arrow(cx + oute * .55, Y(0) - 8, cx + oute * .55 + 26, 24, soft); txt(cx + oute * .55 + 30, 40, `Top gas ${fmt(r.kpi.top_c, 0)} °C`, "start", soft);
  for (const q of [-1, 1]) arrow(cx + q * (oute + 40), Y(zb), cx + q * (oute + 2), Y(zb), "#d2602a"); txt(4, Y(zb) - 8, "Bustle gas"); txt(4, Y(zb) + 16, `${fmt(r.resolved_case.gas.temperature_c, 0)} °C`);
  if (cd) { arrow(cx + oute + 2, Y(zt) + 10, cx + oute + 40, Y(zt) + 10, "#3f7f9b"); txt(w - 4, Y(zt) + 30, "Cooling gas out", "end"); arrow(cx - Rz(H) - th * k - 34, Y(H) - 14, cx - Rz(H) - 2, Y(H) - 14, "#3f7f9b"); txt(4, Y(H) - 22, "Cooling gas in"); }
  arrow(cx, Y(H) + 4, cx, Y(H) + 30, ink); txt(cx + 10, Y(H) + 24, `${r.resolved_case.lower.mode} ${fmt(r.kpi.dri_c, 0)} °C`);
  const dx = w - 8; for (const [a, b, n] of [[0, zb, "Reduction"], [zb, zt, "Transition"], [zt, H, "Cooling cone"]]) { g.append(s("path", { d: `M${dx - 6} ${Y(a) + 1}H${dx}V${Y(b) - 1}H${dx - 6}`, fill: "none", stroke: soft })); txt(dx - 9, (Y(a) + Y(b)) / 2 + (n === "Cooling cone" ? 20 : 0), n, "end", soft); txt(dx - 9, (Y(a) + Y(b)) / 2 + 14 + (n === "Cooling cone" ? 20 : 0), `${fmt(b - a, 1)} m`, "end", soft); }
  g.append(s("line", { x1: cx - Rz(0), x2: cx + Rz(0), y1: Y(1), y2: Y(1), stroke: "#fff", "stroke-width": 1 })); g.append(s("text", { x: cx, y: Y(1) - 5, "text-anchor": "middle", fill: "#fff" }, `${fmt(d.diameter_m, 2)} m inner diameter`));
  return g;
}
