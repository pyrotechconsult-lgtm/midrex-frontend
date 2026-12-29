import { call, ApiError } from "./api.js";
import { el, fmt, redrawAll, span } from "./charts.js";
import { VIEWS, render, sceneRepaint } from "./views.js";

const $ = id => document.getElementById(id);
export const S = { options: null, thermo: null, draft: null, solvedKey: null, result: null, demo: false, view: "overview", live: { on: false, state: null, rows: null, fields: null, t: 0 }, bench: null, cache: {}, quality: "good" };
const clone = v => structuredClone(v);
export const caseKey = c => JSON.stringify(c);
export const pending = () => !S.result || S.demo || caseKey(S.draft) !== S.solvedKey;

// ---- status line ------------------------------------------------------------------------
export function note(text, kind = "warn", retry) {
  const n = $("notice"); n.hidden = !text; if (!text) return; n.dataset.s = kind; n.replaceChildren(text); if (retry) n.append(el("button", { type: "button", onclick: retry }, "Try again")); if (kind === "ok") setTimeout(() => { if (n.dataset.s === "ok") n.hidden = true; }, 4000);
}
const set = (id, text, s) => { const d = $(id); d.textContent = text; if (s) d.dataset.s = s; else delete d.dataset.s; };
export function status() {
  const p = pending();
  document.body.classList.toggle("stale", p && !!S.result && !S.demo && !S.live.on && !S.live.rows);
  set("st-result", S.demo ? "Saved example" : !S.result ? "Not solved" : S.live.on ? "Live run" : S.live.rows ? "Live run paused" : p ? "Pending changes" : "Solved", S.demo || p ? "warn" : "ok");
  set("st-time", `${fmt(S.live.t, 2)} h`);
  const a = S.result?.alarms?.length ?? 0, hi = S.result?.alarms?.filter(x => x.level === "high").length ?? 0;
  set("st-alarm", hi ? `${a}, ${hi} high` : String(a), hi ? "bad" : a ? "warn" : "ok");
  $("solve").classList.toggle("primary", p); $("play").textContent = S.live.on ? "Pause" : "Run live"; $("play").setAttribute("aria-pressed", String(S.live.on));
  document.querySelectorAll("[data-needs=solved]").forEach(b => { b.disabled = p && !S.live.on; });
}
export function explain(e, retry) {
  if (e.kind === "superseded") return;
  if (e.kind === "offline" || e.kind === "timeout" || e.kind === "version" || e.kind === "format") { set("st-link", e.kind === "offline" ? "Unreachable" : "Problem", "bad"); note(`${e.message}. Your inputs are kept.`, "bad", retry); }
  else note(`${e.message}. ${e.issues?.[0]?.action || ""}`, "bad");
  if (!(e instanceof ApiError)) console.error(e);
}

// ---- KPI strip --------------------------------------------------------------------------
function kpis() {
  const k = S.result?.kpi, h = $("kpis"); if (!k) { h.replaceChildren(); return; }
  const lim = S.result.limits.bed_c, last = S.live.rows ? Object.fromEntries(Object.entries(S.live.rows).map(([a, v]) => [a, v.at(-1)])) : null, v = (a, b) => last ? last[b] : k[a];
  const met = v("met_pct", "met_pct"), dp = v("dp_kpa", "dp_kpa"), bed = v("bed_max_c", "bed_max_c");
  const items = [["DRI", v("dri_tph", "dri_tph"), "t/h", 1], ["Metallization", met, "%", 2, met < 92 ? "bad" : "", k.met_core_pct === undefined ? "" : `core ${fmt(v("met_core_pct", "met_core_pct"), 0)} %`], ["Carbon", v("carbon_pct", "carbon_pct"), "wt %", 2], ["Gas utilization", v("utilization_pct", "utilization_pct"), "%", 1], ["Top gas", v("top_c", "top_c"), "°C", 0], ["Pressure drop", dp, "kPa", 0, dp > 95 ? "bad" : ""], ["Hottest solids", bed, "°C", 0, bed > lim ? "bad" : bed > lim - 15 ? "warn" : "", `screen ${fmt(lim, 0)}`], ["Net energy", k.energy_gj_t, "GJ/t", 2, "", last ? "last steady" : ""], ["Direct CO₂", k.co2_direct_kg_t, "kg/t", 0, "", last ? "last steady" : ""]];
  h.replaceChildren(...items.map(([n, x, u, d, s, t]) => el("div", { class: "kpi", "data-s": s || null }, el("span", {}, n), el("b", {}, fmt(x, d)), el("i", {}, u), t ? el("small", {}, t) : null)));
}

// ---- inputs -----------------------------------------------------------------------------
const GROUPS = [["Burden", "burden", ["wet_tph", "pellet_fe_pct", "lump_pct", "lump_fe_pct", "feo_pct", "moisture_pct", "coating_kg_t", "fines_pct", "diameter_mm", "pellet_density", "reducibility", "temperature_c"], true], ["Bustle gas", "gas", null, true], ["Cone and product", "lower", null, false], ["Gas loop", "loop", null, false], ["Bed and surroundings", "design", ["core_area_pct", "core_gas_ratio", "gas_reach", "voidage", "bulk_density", "wear_mm", "ambient_c", "wind_ms", "emissivity"], false], ["Gangue make-up", "burden", ["sio2_share", "al2o3_share", "cao_share", "mgo_share"], false], ["Site calibration factors", "site", null, false], ["Prices and factors", "economics", null, false]];
const unit = u => u === "-" ? "relative" : u.replace("degC", "°C").replaceAll("m3", "m³");
const STEP = r => r > 500 ? 1 : r > 100 ? .5 : r > 20 ? .1 : r > 2 ? .05 : .01;
export const SCENARIOS = {
  reference: ["Reference", {}], wet: ["Wet burden", { burden: { moisture_pct: 4, lump_pct: 20 } }], lowred: ["Low reducibility", { burden: { reducibility: .8 } }], fine: ["Fine pellets", { burden: { diameter_mm: 8 } }], hot: ["Hot bustle", { gas: { temperature_c: 965 }, burden: { coating_kg_t: 5 } }], lean: ["Low gas rate", { gas: { flow_x: .92 } }], h2: ["Hydrogen enriched", { gas: { flow_x: 1.056, temperature_c: 940, h2_co: 2.4, ch4_pct: 4.5 }, burden: { coating_kg_t: 3 }, loop: { h2_makeup_x: .2 } }], hdri: ["Hot discharge", { gas: { flow_x: 1.03 }, lower: { mode: "HDRI", ng_x: .5 } }] };
export function scenarioCase(id) {
  const c = clone(S.options.presets[S.draft.design.preset]?.case || S.options.default); c.design = clone(S.draft.design); c.economics = clone(S.draft.economics); c.site = clone(S.draft.site);
  for (const [g, o] of Object.entries(SCENARIOS[id][1])) for (const [k, v] of Object.entries(o)) {
    if (k === "flow_x") c.gas.flow_knm3h = +(c.gas.flow_knm3h * v).toFixed(1); else if (k === "h2_makeup_x") c.loop.h2_makeup_knm3h = +(c.gas.flow_knm3h * v).toFixed(1); else if (k === "ng_x") c.lower.transition_ng_knm3h = +(c.lower.transition_ng_knm3h * v).toFixed(2); else c[g][k] = v; }
  return c;
}
export function applyScenario(id) { S.draft = scenarioCase(id); buildInputs(); status(); }
export function buildInputs() {
  const h = $("inputs"), open = new Set([...h.querySelectorAll("details[open]")].map(d => d.dataset.n)), first = !h.children.length; h.replaceChildren(el("h2", {}, "Plant inputs"), el("p", { class: "note" }, "Edits wait until you solve. During a live run they apply at the next step."));
  const pick = el("select", { "aria-label": "Shaft size" }, Object.entries(S.options.presets).map(([k, p]) => el("option", { value: k }, p.label)), el("option", { value: "custom" }, "Custom dimensions")); pick.value = S.options.presets[S.draft.design.preset] ? S.draft.design.preset : "custom";
  pick.onchange = () => { if (pick.value === "custom") { S.draft.design.preset = "custom"; status(); location.hash = "design"; return; } const e = S.draft.economics, f = S.draft.site; S.draft = clone(S.options.presets[pick.value].case); S.draft.economics = e; S.draft.site = f; buildInputs(); solve(); };
  const sc = el("select", { "aria-label": "Scenario" }, el("option", { value: "" }, "Load a scenario"), Object.entries(SCENARIOS).map(([k, v]) => el("option", { value: k }, v[0]))); sc.onchange = () => { if (sc.value) { applyScenario(sc.value); solve(); } };
  h.append(el("div", { class: "field" }, el("label", {}, "Shaft size"), pick), el("div", { class: "field" }, el("label", {}, "Scenario"), sc));
  for (const [title, grp, only, op] of GROUPS) {
    const d = el("details", { "data-n": title, open: first ? op : open.has(title) }, el("summary", {}, title));
    if (grp === "lower") { const m = el("select", { "aria-label": "Product mode" }, [["CDRI", "Cold DRI"], ["HDRI", "Hot DRI"], ["HBI", "Hot briquetted iron"]].map(([v, t]) => el("option", { value: v }, t))); m.value = S.draft.lower.mode; m.onchange = () => { S.draft.lower.mode = m.value; status(); }; d.append(el("div", { class: "field" }, el("label", {}, "Product mode"), m)); }
    if (grp === "loop") { const b = el("input", { type: "checkbox", id: "closed" }); b.checked = S.draft.loop.closed; b.onchange = () => { S.draft.loop.closed = b.checked; status(); }; d.append(el("div", { class: "field" }, el("label", { for: "closed" }, el("span", {}, b, " Close the recycle loop")), el("small", {}, "Feeds loop nitrogen and the H₂O to CO₂ split back to the bustle"))); }
    for (const [k, m] of Object.entries(S.options.fields[grp])) { if (only && !only.includes(k)) continue; d.append(field(grp, k, m)); }
    h.append(d);
  }
}
function field(grp, k, m) {
  const id = `f-${grp}-${k}`, st = STEP(m.max - m.min), n = el("input", { type: "number", id, min: m.min, max: m.max, step: "any", value: S.draft[grp][k] }), r = el("input", { type: "range", min: m.min, max: m.max, step: st, value: S.draft[grp][k], "aria-label": `${m.text} slider`, tabindex: -1 }), msg = el("span", { class: "msg", hidden: true }), f = el("div", { class: "field" }, el("label", { for: id }, m.text, el("em", {}, unit(m.unit))), el("div", { class: "pair" }, r, n), el("small", {}, span(m.min, m.max)), msg);
  const put = (v, from) => { const x = Number(v), ok = v !== "" && Number.isFinite(x) && x >= m.min && x <= m.max; f.classList.toggle("err", !ok); msg.hidden = ok; msg.textContent = ok ? "" : `Enter ${span(m.min, m.max)} ${unit(m.unit)}`; n.setAttribute("aria-invalid", String(!ok)); if (!ok) return; if (from !== n) n.value = x; if (from !== r) r.value = x; S.draft[grp][k] = x; f.classList.toggle("changed", !!S.result && !S.demo && S.solvedKey !== null && JSON.parse(S.solvedKey)[grp][k] !== x); status(); };
  n.addEventListener("input", () => put(n.value, n)); r.addEventListener("input", () => put(r.value, r)); return f;
}
const invalid = () => $("inputs").querySelector(".field.err input");

// ---- actions ----------------------------------------------------------------------------
export async function solve() {
  const bad = invalid(); if (bad) { bad.focus(); note("One input is outside its range. Correct it, then solve.", "bad"); return; }
  const key = caseKey(S.draft); set("st-result", "Solving", "wait"); $("solve").disabled = true; note("");
  try {
    const r = await call("/api/v1/plant/steady", S.draft);
    S.result = r; S.solvedKey = key; S.demo = false; S.live.state = r.state; S.live.rows = null; S.live.fields = null; S.live.t = 0; S.cache = { thermo: S.cache.thermo }; set("st-link", "Connected", "ok"); buildInputs(); refresh();
  } catch (e) { explain(e, solve); } finally { $("solve").disabled = false; status(); }
}
export function refresh() { kpis(); show(); status(); }
async function tick() {
  if (!S.live.on) return;
  if (invalid()) { note("Live run is holding the last valid inputs.", "warn"); S.live.on = false; status(); return; }
  try {
    const c = clone(S.draft); for (const k of ["n2_pct", "h2o_pct", "co2_pct"]) c.gas[k] = S.result.resolved_case.gas[k];
    const r = await call("/api/v1/plant/transient", { case: c, duration_h: .25, step_min: 7.5, state: S.live.state }, { key: "live" }); if (!S.live.on) return;
    S.live.state = r.state; S.live.t = r.state.t_h; const cut = S.live.rows ? 1 : 0, rows = S.live.rows || Object.fromEntries(Object.keys(r.series).map(k => [k, []])); for (const k of Object.keys(rows)) { rows[k].push(...r.series[k].slice(cut)); if (rows[k].length > 1200) rows[k].splice(0, 2); } S.live.rows = rows;
    const F = S.live.fields || (S.live.fields = { t_h: [], ts_c: [], tg_c: [], met_pct: [], z_m: r.fields.z_m }); for (const k of ["t_h", "ts_c", "tg_c", "met_pct"]) { F[k].push(...r.fields[k].slice(cut)); if (F[k].length > 240) F[k].splice(0, F[k].length - 240); }
    S.result.kpi = { ...S.result.kpi, ...Object.fromEntries(["dri_tph", "met_pct", "carbon_pct", "top_c", "dp_kpa", "dri_c", "bed_max_c", "utilization_pct", "met_ring_pct", "met_core_pct"].map(k => [k, r.series[k].at(-1)])) }; for (const k of ["ts_c", "tg_c", "met_pct"]) S.result.profiles[k] = r.fields[k].at(-1); if (r.radial) S.result.profiles.radial = r.radial;
    kpis(); status(); if (["trends", "overview"].includes(S.view)) show(true);
  } catch (e) { if (e.kind !== "superseded") { S.live.on = false; explain(e); status(); return; } }
  setTimeout(tick, 900);
}
function play() { if (!S.result || S.demo) { note("Solve the plant before starting a live run.", "warn"); return; } S.live.on = !S.live.on; status(); if (S.live.on) tick(); }
export const download = (name, text, type) => { const a = el("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
export const toCsv = series => { const k = Object.keys(series), q = v => typeof v === "string" ? `"${v.replaceAll('"', '""')}"` : v ?? ""; return [k.join(","), ...series[k[0]].map((_, i) => k.map(c => q(series[c][i])).join(","))].join("\r\n"); };

// ---- views ------------------------------------------------------------------------------
function nav() { let g = null; $("nav").replaceChildren(...VIEWS.flatMap(v => { const out = []; if (v.group !== g) { g = v.group; out.push(el("h4", {}, g)); } out.push(el("a", { href: "#" + v.id, "aria-current": v.id === S.view ? "page" : null }, v.name)); return out; })); }
export function show(keepScroll) { const y = scrollY; nav(); render(S.view, $("view")); status(); if (keepScroll) scrollTo(0, y); }
function route() { const id = location.hash.slice(1).split("/")[0] || "overview"; S.view = VIEWS.some(v => v.id === id) ? id : "overview"; show(); scrollTo(0, 0); }
function theme(t) { document.documentElement.dataset.theme = t; $("theme").textContent = t === "day" ? "Night" : "Day"; try { localStorage.setItem("twin-theme", t); } catch { /* storage may be blocked */ } redrawAll(); sceneRepaint(); }

async function boot() {
  let t = "day"; try { t = localStorage.getItem("twin-theme") || "day"; } catch { /* default */ } theme(t);
  $("theme").onclick = () => { theme(document.documentElement.dataset.theme === "day" ? "night" : "day"); if (S.options) show(true); }; $("solve").onclick = solve; $("play").onclick = play;
  $("inputs-toggle").onclick = () => { const d = document.querySelector(".desk"), off = d.classList.toggle("no-inputs"); $("inputs-toggle").setAttribute("aria-expanded", String(!off)); redrawAll(); };
  addEventListener("hashchange", route);
  $("view").replaceChildren(el("div", { class: "spin" }, "Connecting to the simulation service. A sleeping free instance can take a minute to wake."));
  try {
    const h = await call("/health", undefined, { timeout: 90000 }); set("st-link", "Connected", "ok"); S.health = h;
    [S.options, S.cache.thermo] = await Promise.all([call("/api/v1/plant/options"), call("/api/v1/plant/thermo")]);
    S.draft = clone(S.options.default); buildInputs(); route(); await solve();
  } catch (e) {
    try {
      const x = await (await fetch("example.json")).json(); S.options = x.options; S.cache.thermo = x.thermo; S.draft = clone(x.steady.resolved_case); S.result = x.steady; S.demo = true; S.cache.trans = x.transient; S.bench = { req: x.benchmark.inputs, res: x.benchmark, saved: true }; buildInputs(); kpis(); route();
    } catch { $("view").replaceChildren(el("div", { class: "spin" }, "The service is unreachable and no saved example was found.")); }
    set("st-link", "Unreachable", "bad"); note(`${e.message}. You are looking at a saved example, not a live result.`, "bad", () => location.reload()); status();
  }
}
boot();
