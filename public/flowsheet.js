// Process flow diagram with live values. Built as SVG so it prints and scales.
import { s, el, fmt, GASN } from "./charts.js";
const C = { hot: "#d2602a", top: "#7f6a58", clean: "#4d7f8c", ng: "#b98a00", air: "#6f8fa6", flue: "#8b8b8b", water: "#2f7fc1", solid: "#6d4a3a", dri: "#3c4a50", cool: "#3f7f9b" };

export function flowsheet(r, onPick) {
  const L = r.loop, k = r.kpi, c = r.resolved_case, W = 1500, H = 900, S = Object.fromEntries((L?.streams || []).map(q => [q.name, q])), G = Object.fromEntries(r.streams.gases.map(q => [q.name, q]));
  const g = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Process flowsheet of the DRI plant" }), cd = c.lower.mode === "CDRI";
  g.append(s("defs", {}, Object.entries(C).map(([n, v]) => s("marker", { id: "m-" + n, viewBox: "0 0 10 10", refX: 9, refY: 5, markerUnits: "userSpaceOnUse", markerWidth: 17, markerHeight: 17, orient: "auto-start-reverse" }, s("path", { d: "M0 0L10 5L0 10Z", fill: v })))));
  const line = (d, t, w = 5, off) => { const q = s("g", { class: off ? "off" : null }, s("path", { d, fill: "none", stroke: C[t], "stroke-width": w, "stroke-linejoin": "round", "marker-end": `url(#m-${t})` }), off ? null : s("path", { d, fill: "none", stroke: "#ffffff", "stroke-opacity": .55, "stroke-width": 1.6, class: "dash" })); g.append(q); };
  const eq = (id, name, box, shapes, off) => { const n = s("g", { class: "eq" + (off ? " off" : ""), tabindex: 0, role: "button", "aria-label": `${name}, show details` }, s("rect", { x: box[0] - 8, y: box[1] - 8, width: box[2] + 16, height: box[3] + 16, fill: "transparent", class: "b", rx: 4 }), shapes); const go = () => onPick(id); n.addEventListener("click", go); n.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }); g.append(n); };
  const R = (x, y, w, h, f = "var(--panel)", o = {}) => s("rect", { x, y, width: w, height: h, fill: f, stroke: "var(--ink)", "stroke-width": 1.6, ...o }), P = (d, f = "var(--panel)", o = {}) => s("path", { d, fill: f, stroke: "var(--ink)", "stroke-width": 1.6, "stroke-linejoin": "round", ...o }), Tx = (x, y, t, cl = "t", a = "middle") => s("text", { x, y, class: cl, "text-anchor": a }, t);
  const tag = (x, y, rows, w = 150) => { const n = s("g", {}, s("rect", { x, y, width: w, height: 17 * rows.length + 8, fill: "var(--plot)", stroke: "var(--line)", rx: 2 })); rows.forEach((q, i) => n.append(s("text", { x: x + 7, y: y + 17 * i + 17, class: i ? "s" : "" , style: i ? null : "font-weight:600" }, q))); g.append(n); };
  const gt = q => q ? [`${fmt(q.knm3h ?? q.wet_knm3h, 1)} kNm³/h`, `${fmt(q.temp_c, 0)} °C, ${fmt(q.p_bara, 2)} bar abs`] : ["not in use"], comp = (q, keys) => { const p = q?.pct || q?.wet_pct || {}; return keys.map(n => `${GASN[n]} ${fmt(p[n] ?? 0, 1)}`).join("  "); };

  // pipes first
  line("M150 172V206H300V82H362", "solid", 6); line("M400 118V186", "solid", 7);
  line("M455 214H560V92H664", "top", 9); line("M760 150H824V150", "clean", 7); line("M870 150H930", "clean", 7); line("M848 176V330H1010V392", "clean", 5);
  line("M1000 150H1064", "clean", 7); line("M1064 64H1112V122", "ng", 4); line("M1160 150H1240V230", "clean", 7); line("M1240 330V392", "clean", 7);
  line("M1000 480H700V430H468", "hot", 10); line("M700 330V424", "ng", 3); line("M1330 440H1366V290H1324", "flue", 8); line("M1160 250H1130V214H1350V160H1402", "flue", 6);
  line("M1450 640H1300V566", "air", 5); line("M1010 640H1080V566", "ng", 4); line("M712 176V236H790", "water", 3);
  line("M332 560H238V500", "ng", 3, !(c.lower.transition_ng_knm3h > 0)); line("M238 500H334", "ng", 3, !(c.lower.transition_ng_knm3h > 0));
  line("M458 572H560V640H622", "cool", 6, !cd); line("M700 660H768", "cool", 6, !cd); line("M835 690V760H560V702H436", "cool", 6, !cd); line("M400 770V826H650", "dri", 8); line("M760 826H930", "dri", 6);
  if (c.loop.h2_makeup_knm3h > 0) { line("M640 550H600V436", "clean", 4); tag(644, 534, ["Supplemental H₂", `${fmt(c.loop.h2_makeup_knm3h, 0)} kNm³/h`], 150); }

  // equipment
  eq("charge", "Oxide storage and screening", [60, 60, 180, 116], [P("M60 60H140V130L110 170H90L60 130Z"), P("M150 60H230V130L200 170H180L150 130Z"), Tx(100, 100, "Pellet"), Tx(190, 100, "Lump"), Tx(145, 48, "Day bins and screens")]);
  eq("shaft", "Shaft furnace", [334, 60, 124, 720], [P("M362 60H438V100L412 120H388L362 100Z"), Tx(400, 50, "Charge bin"), P("M372 186H428L456 216V560L424 760H376L344 560V216Z", "#7d8e96"), P("M380 204H420L444 226V556L416 748H384L356 556V226Z", "url(#bed)"), R(330, 414, 140, 22, C.hot, { rx: 10 }), cd ? R(334, 562, 132, 16, C.cool, { rx: 8 }) : null, Tx(400, 290, "Reduction", "t"), Tx(400, 308, "zone", "t"), Tx(400, 502, "Transition", "t"), Tx(400, 640, cd ? "Cooling" : "Hot", "t"), Tx(400, 658, "cone", "t")]);
  g.querySelector("defs").append(s("linearGradient", { id: "bed", x1: 0, x2: 0, y1: 0, y2: 1 }, [[0, "#8a6a5c"], [.25, "#c79273"], [.62, "#f0b27e"], [.72, "#e9bd98"], [1, cd ? "#b9c4c8" : "#e2a57c"]].map(q => s("stop", { offset: q[0], "stop-color": q[1] }))));
  eq("scrubber", "Top gas scrubber", [664, 60, 96, 120], [P("M664 60H760V140L712 180L664 140Z"), s("path", { d: "M676 78L748 92M676 100L748 114M676 122L748 136", stroke: C.water, "stroke-width": 2 }), Tx(712, 48, "Top gas scrubber")]);
  eq("split", "Recycle split", [824, 126, 46, 50], [P("M824 126H870V176H824Z"), Tx(847, 155, "Split", "t"), null]);
  eq("compressor", "Process gas compressors", [930, 120, 70, 60], [P("M930 120L1000 134V166L930 180Z"), Tx(965, 206, "Compressors"), s("circle", { cx: 965, cy: 150, r: 9, fill: "none", stroke: "var(--ink)" })]);
  eq("mixer", "Natural gas mixer", [1064, 108, 96, 82], [P("M1064 122H1160V178H1064Z"), Tx(1112, 154, "Gas mixer")]);
  eq("recuperator", "Heat recovery", [1160, 230, 164, 100], [R(1160, 230, 164, 100), s("path", { d: "M1172 246H1312M1172 262H1312M1172 278H1312M1172 294H1312", stroke: C.hot, "stroke-width": 3 }), Tx(1242, 320, "Heat recovery")]);
  eq("reformer", "Reformer", [1000, 392, 330, 174], [R(1000, 392, 330, 174, "#d9a77c"), ...Array.from({ length: 11 }, (_, i) => R(1020 + i * 27, 402, 13, 138, "var(--panel)")), ...Array.from({ length: 10 }, (_, i) => s("path", { d: `M${1040 + i * 27} 560q-6 -16 0 -26q6 10 0 26Z`, fill: C.hot })), Tx(1190, 590, "Reformer")]);
  eq("stack", "Stack", [1396, 96, 48, 120], [P("M1406 96H1434L1442 212H1398Z"), Tx(1420, 236, "Stack")]);
  eq("blower", "Combustion air blower", [1430, 616, 54, 50], [s("circle", { cx: 1456, cy: 640, r: 24, fill: "var(--panel)", stroke: "var(--ink)", "stroke-width": 1.6 }), P("M1456 616H1484V634H1470Z"), Tx(1440, 686, "Air blower")]);
  eq("cooling", "Cooling gas loop", [622, 620, 246, 80], [P("M622 620H700V676L661 700L622 676Z"), Tx(661, 612, "Cooler, scrubber"), P("M768 640L836 652V680L768 692Z"), Tx(812, 628, "Compressor")], !cd);
  eq("product", "Product handling", [650, 796, 110, 60], [R(650, 800, 110, 52), Tx(705, 831, cd ? "Screen, silo" : c.lower.mode === "HBI" ? "Briquetting" : "Hot transport")]);

  // values
  const top = G["Top gas"], bus = G["Bustle gas"];
  tag(60, 240, [`${fmt(c.burden.wet_tph, 1)} t/h wet ore`, `Fe ${fmt(100 * (1 - c.burden.lump_pct / 100) * c.burden.pellet_fe_pct / 100 + c.burden.lump_pct * c.burden.lump_fe_pct / 100, 2)} %, H₂O ${fmt(c.burden.moisture_pct, 1)} %`, `${fmt(r.streams.solids[0].tph, 1)} t/h with coating`], 172);
  tag(470, 236, ["Top gas", ...gt(top), comp(top, ["H2", "CO"]), comp(top, ["H2O", "CO2", "CH4"])], 178); tag(478, 452, ["Bustle gas", ...gt(bus), comp(bus, ["H2", "CO"]), comp(bus, ["H2O", "CO2", "CH4"])], 178);
  tag(140, 330, ["Bed", `${fmt(k.bed_max_c, 0)} °C hottest solids`, `${fmt(k.dp_kpa, 0)} kPa pressure drop`, `${fmt(k.met_bustle_pct, 1)} % met. at bustle`, `${fmt(k.utilization_pct, 1)} % gas utilization`], 176);
  tag(436, 846, [`${c.lower.mode} ${fmt(k.dri_tph, 1)} t/h at ${fmt(k.dri_c, 0)} °C`, `Met. ${fmt(k.met_pct, 2)} %, C ${fmt(k.carbon_pct, 2)} %`], 186); tag(936, 806, ["To melt shop or export", `${fmt(r.product.saleable_tph, 1)} t/h saleable`], 172);
  if (L) {
    tag(700, 250, [`Scrubber exit ${fmt(L.scrubber.exit_c, 1)} °C`, `Duty ${fmt(L.scrubber.duty_gjh, 1)} GJ/h`, `Condensate ${fmt(L.scrubber.condensate_tph, 1)} t/h`], 164); tag(780, 44, [`${fmt(L.split.process_pct, 1)} % process`, `${fmt(L.split.fuel_pct, 1)} % fuel`], 118); tag(896, 220, [`${fmt(L.compressor.process_kw / 1000, 2)} MW`, `${fmt(L.compressor.discharge_c, 0)} °C discharge`], 140);
    tag(908, 44, ["Process natural gas", `${fmt(L.ng_knm3h.process, 1)} kNm³/h`], 156); tag(604, 336, ["Enrichment gas", `${fmt(L.ng_knm3h.enrichment, 1)} kNm³/h`], 88 + 40); tag(1250, 350, [`Feed preheat ${fmt(c.loop.preheat_c, 0)} °C`], 158); tag(1342, 468, ["Reformer", `${fmt(L.reformer.duty_gjh, 0)} GJ/h duty`, `${fmt(L.reformer.ch4_slip_pct, 2)} % CH₄ slip`, `Oxidant/CH₄ ${fmt(L.reformer.oxidant_ch4, 2)}`], 150);
    tag(780, 484, ["Reformed gas", ...gt(S["Reformed gas"])], 178); tag(1384, 262, [`Flue O₂ ${fmt(L.reformer.excess_o2_pct, 1)} %`, `Stack ${fmt(L.reformer.stack_c, 0)} °C`, `CO₂ ${fmt(k.co2_direct_kg_t, 0)} kg/t`], 112); tag(858, 618, ["Burner natural gas", `${fmt(L.ng_knm3h.fuel, 2)} kNm³/h`], 150); tag(860, 344, ["Top gas fuel", `${fmt(S["Burner fuel"]?.knm3h, 1)} kNm³/h to burners`], 142 + 8);
    if (cd) tag(880, 672, [`Cooling loop ${fmt(c.lower.cooling_knm3h, 0)} kNm³/h`, `Duty ${fmt(L.cooling.duty_gjh, 1)} GJ/h`, `Make-up ${fmt(L.cooling.makeup_knm3h, 1)} kNm³/h`], 178);
  }
  if (c.lower.transition_ng_knm3h > 0) tag(66, 540, ["Transition natural gas", `${fmt(c.lower.transition_ng_knm3h, 1)} kNm³/h`], 160);
  const key = [["Reducing gas", "hot"], ["Top gas", "top"], ["Clean and process gas", "clean"], ["Natural gas", "ng"], ["Flue", "flue"], ["Air", "air"], ["Cooling gas", "cool"], ["Water", "water"], ["Oxide", "solid"], ["DRI", "dri"]];
  key.forEach(([n, t], i) => { const x = 1190 + (i % 2) * 150, y = 760 + Math.floor(i / 2) * 22; g.append(s("line", { x1: x, x2: x + 26, y1: y, y2: y, stroke: C[t], "stroke-width": 6 }), s("text", { x: x + 34, y: y + 4 }, n)); });
  return el("div", { class: "flow" }, g);
}

export function equipmentRows(id, r) {
  const L = r.loop, c = r.resolved_case, k = r.kpi, f = (v, u, d) => `${fmt(v, d)} ${u}`;
  const m = {
    charge: ["Oxide charge", [["Wet charge", f(c.burden.wet_tph, "t/h", 1)], ["Lump share", f(c.burden.lump_pct, "% of dry ore", 1)], ["Coating", f(c.burden.coating_kg_t, "kg/t", 1)], ["Fines carry-over", f(r.streams.dust_tph, "t/h", 2)], ["Reducibility", fmt(c.burden.reducibility, 2)]]],
    shaft: ["Shaft furnace", [["Inner diameter", f(c.design.diameter_m, "m", 2)], ["Productivity", f(k.productivity_t_m3_d, "t/m³/d", 1)], ["Residence", f(k.residence_h.total, "h", 1)], ["Pressure drop", f(k.dp_kpa, "kPa", 1)], ["Hottest solids", f(k.bed_max_c, "°C", 0)], ["Clustering margin", f(k.sticking_margin_k, "K", 0)], ["Wall loss", f(k.wall_loss_gjh, "GJ/h", 2)]]],
    product: ["Product handling", [["Mode", c.lower.mode], ["Product", f(k.dri_tph, "t/h", 1)], ["Saleable", f(r.product.saleable_tph, "t/h", 1)], ["Yield basis", r.product.saleable_note], ["Temperature", f(k.dri_c, "°C", 0)]]],
  };
  if (L) Object.assign(m, {
    scrubber: ["Top gas scrubber", [["Exit temperature", f(L.scrubber.exit_c, "°C", 1)], ["Duty", f(L.scrubber.duty_gjh, "GJ/h", 1)], ["Condensate", f(L.scrubber.condensate_tph, "t/h", 1)], ["Water circulation", f(L.water_circulation_m3h, "m³/h", 0)], ["Make-up water", f(L.water_makeup_m3h, "m³/h", 0)]]],
    split: ["Recycle split", [["To process", f(L.split.process_pct, "%", 1)], ["To burners", f(L.split.fuel_pct, "%", 1)], ["Surplus fuel exported", f(L.split.export_pct_of_fuel, "%", 1)]]],
    compressor: ["Process gas compressors", [["Shaft power", f(L.compressor.process_kw, "kW", 0)], ["Discharge", f(L.compressor.discharge_c, "°C", 0)], ["Efficiency", fmt(c.loop.compressor_eff, 2)], ["All site power", f(L.power_kw, "kW", 0)]]],
    mixer: ["Natural gas addition", [["Process", f(L.ng_knm3h.process, "kNm³/h", 2)], ["Enrichment", f(L.ng_knm3h.enrichment, "kNm³/h", 2)], ["Transition", f(L.ng_knm3h.transition, "kNm³/h", 2)], ["Burner", f(L.ng_knm3h.fuel, "kNm³/h", 2)]]],
    recuperator: ["Heat recovery", [["Feed preheat duty", f(L.reformer.feed_preheat_gjh, "GJ/h", 1)], ["Air preheat duty", f(L.reformer.air_preheat_gjh, "GJ/h", 1)], ["Stack", f(L.reformer.stack_c, "°C", 0)]]],
    reformer: ["Reformer", [["Duty", f(L.reformer.duty_gjh, "GJ/h", 1)], ["CH₄ conversion", f(L.reformer.ch4_conversion_pct, "%", 1)], ["CH₄ slip", f(L.reformer.ch4_slip_pct, "%", 2)], ["Oxidant to CH₄", fmt(L.reformer.oxidant_ch4, 2)], ["Box efficiency", f(L.reformer.box_efficiency_pct, "%", 1)], ["Bustle temperature trim", f(L.trim_gjh, "GJ/h", 1)]]],
    stack: ["Stack", [["Temperature", f(L.reformer.stack_c, "°C", 0)], ["Direct CO₂", f(r.economics.co2.direct_kg_t, "kg/t", 0)], ["Excess O₂", f(L.reformer.excess_o2_pct, "%", 1)]]],
    blower: ["Combustion air", [["Excess air", f(c.loop.excess_air_pct, "%", 0)], ["Preheat", f(c.loop.air_preheat_c, "°C", 0)], ["Blower power", f(L.compressor.air_blower_kw, "kW", 0)]]],
    cooling: ["Cooling gas loop", [["Flow", f(c.lower.cooling_knm3h, "kNm³/h", 0)], ["Duty", f(L.cooling.duty_gjh, "GJ/h", 1)], ["Make-up", f(L.cooling.makeup_knm3h, "kNm³/h", 1)], ["Compressor", f(L.compressor.cooling_kw, "kW", 0)], ["Slip into shaft", f(c.lower.cooling_leak_pct, "%", 0)]]],
  });
  return m[id];
}
