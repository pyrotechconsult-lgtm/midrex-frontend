import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, cp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, checkOrigin } from "../build.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("API origin rules", () => {
  assert.equal(checkOrigin(""), "http://127.0.0.1:8000");
  assert.equal(checkOrigin(" https://api.example.com/ "), "https://api.example.com");
  for (const bad of ["https://a.com/docs", "https://a.com/api/v1", "http://a.com", "api.example.com", "https://u:p@a.com", "https://a.com?x=1"]) assert.throws(() => checkOrigin(bad), /API_BASE_URL/);
});

test("clean build is self-contained", async () => {
  const dir = await mkdtemp(join(tmpdir(), "twin-"));
  await cp(join(root, "public"), join(dir, "public"), { recursive: true });
  const r = await build("https://api.example.com", dir);
  assert.match(await readFile(join(dir, "dist/config.js"), "utf8"), /"apiBase":"https:\/\/api\.example\.com"/);
  for (const f of (await readdir(join(dir, "dist"))).filter(f => /\.(js|html|css)$/.test(f))) {
    const t = await readFile(join(dir, "dist", f), "utf8");
    assert.doesNotMatch(t, /(src|href)=["']https?:|from ["']https?:|url\(["']?https?:|@import/, `${f} loads a remote asset`);
    assert.doesNotMatch(t, /(api[_-]?key|secret|password)\s*[:=]\s*["'][^"']{8,}/i, `${f} may hold a credential`);
  }
  assert.equal(r.api, "https://api.example.com");
});

test("saved example is labelled and complete", async () => {
  const x = JSON.parse(await readFile(join(root, "public/example.json"), "utf8"));
  assert.equal(x.saved_example, true);
  assert.ok(x.steady.kpi.met_pct > 90 && x.transient.series.t_h.length > 60 && x.benchmark.mpc.predicted.length === 12);
  assert.ok(Math.abs(x.benchmark.current.dri_tph - 174.5562) < 0.003);
});

test("chart helpers", async () => {
  globalThis.ResizeObserver = class { observe() {} };
  const { ticks, domain, fmt, ramp, pretty, span } = await import("../public/charts.js");
  assert.deepEqual(ticks(0, 100, 5), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(domain([null, NaN]), [0, 1]);
  const [lo, hi] = domain([5, 5]); assert.ok(lo < 5 && hi > 5);
  assert.equal(fmt(null), "n/a"); assert.equal(fmt(1234.5, 1), "1,234.5"); assert.equal(fmt(-0.0001, 2), "0.00"); assert.equal(fmt(3e-9), "3.0e-9");
  assert.equal(ramp("heat", 2).length, 3); assert.equal(ramp("heat", NaN).length, 3);
  assert.equal(pretty("Fe2O3→Fe3O4 (H2)"), "Fe₂O₃ to Fe₃O₄ (H₂)"); assert.equal(span(15, 600), "15 to 600");
});
