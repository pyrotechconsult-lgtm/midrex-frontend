// Fetch layer: timeouts, cancellation, stale-response protection, one retry for a busy or waking service.
const cfg = globalThis.TWIN_CONFIG || { apiBase: "", apiVersion: "1" };
const latest = new Map();
export const base = cfg.apiBase;

export class ApiError extends Error {
  constructor(message, kind, issues = []) { super(message); this.kind = kind; this.issues = issues; }
}

export async function call(path, body, { key = path, timeout = 120000 } = {}) {
  latest.get(key)?.abort("superseded");
  const ctl = new AbortController();
  latest.set(key, ctl);
  const timer = setTimeout(() => ctl.abort("timeout"), timeout);
  try {
    for (let attempt = 0; ; attempt++) {
      let r;
      try {
        r = await fetch(cfg.apiBase + path, body === undefined ? { signal: ctl.signal } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      } catch (e) {
        if (ctl.signal.aborted) throw new ApiError(ctl.signal.reason === "timeout" ? `No answer within ${timeout / 1000} s` : "Superseded by a newer request", ctl.signal.reason);
        throw new ApiError("The service cannot be reached", "offline");
      }
      if ((r.status === 429 || r.status === 502 || r.status === 503) && attempt < 2) { await new Promise(f => setTimeout(f, 2500)); continue; }
      const v = r.headers.get("X-API-Version");
      if (v && v !== cfg.apiVersion) throw new ApiError(`This page needs API version ${cfg.apiVersion}, the service reports ${v}`, "version");
      let data;
      try { data = await r.json(); } catch { throw new ApiError(`The service answered ${r.status} without valid data. Check API_BASE_URL`, "format"); }
      if (!r.ok) {
        const issues = data.error?.issues || [{ field: "request", reason: data.detail || r.statusText, action: "Check the address" }];
        throw new ApiError(issues.map(i => `${i.field}: ${i.reason}`).join("; "), r.status === 422 ? "input" : "server", issues);
      }
      return data;
    }
  } finally { clearTimeout(timer); if (latest.get(key) === ctl) latest.delete(key); }
}
