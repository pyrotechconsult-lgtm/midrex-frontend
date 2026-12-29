// Copies public/ to dist/ and writes the API origin. No dependencies.
import { cp, rm, writeFile, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

export function checkOrigin(raw) {
  const text = (raw || "").trim();
  if (!text) return "http://127.0.0.1:8000";
  let u;
  try { u = new URL(text); } catch { throw new Error(`API_BASE_URL is not a URL: ${text}`); }
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  if (u.protocol !== "https:" && !(local && u.protocol === "http:")) throw new Error("API_BASE_URL must use https (http is accepted for localhost only)");
  if (u.pathname !== "/" || u.search || u.hash) throw new Error(`API_BASE_URL must be the bare origin, for example ${u.origin}. Remove ${u.pathname}${u.search}${u.hash}`);
  if (u.username || u.password) throw new Error("API_BASE_URL must not contain credentials");
  return u.origin;
}

export async function build(origin, root = fileURLToPath(new URL(".", import.meta.url))) {
  const api = checkOrigin(origin), out = `${root}/dist`;
  await rm(out, { recursive: true, force: true });
  await cp(`${root}/public`, out, { recursive: true });
  for (const f of ["vendor/three.module.min.js", "vendor/three.core.min.js", "vendor/THREE-LICENSE.txt", "example.json", "demo_periods.csv", "demo_log.csv"]) await stat(`${out}/${f}`);
  const hash = createHash("sha256");
  for (const f of ["index.html", "style.css", "app.js", "views.js", "charts.js", "scene.js", "flowsheet.js", "plantwork.js", "api.js"]) hash.update(await readFile(`${out}/${f}`));
  const id = hash.digest("hex").slice(0, 10);
  await writeFile(`${out}/config.js`, `window.TWIN_CONFIG = ${JSON.stringify({ apiBase: api, apiVersion: "1", build: id })};\n`);
  return { api, id, out };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { const r = await build(process.env.API_BASE_URL); console.log(`Built dist, API origin ${r.api}, build ${r.id}`); } catch (e) { console.error(`Build failed: ${e.message}`); process.exit(1); }
}
