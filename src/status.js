import db from "./db/knex/knex.js";
import { env, hasAccounts, hasDatabase, hasGoogle } from "./env.js";

const timeout = 6000;

async function database() {
  // Resolve actual application columns and privileges without reading user rows.
  await db.raw(`
    select c.password_hash, u.email, r.content
    from cred c, "user" u, resumes r limit 0
  `).timeout(timeout);
  return "Connected";
}

async function frontend() {
  const origin = new URL(env.FRONTEND_URL).origin;
  const options = { signal: AbortSignal.timeout(timeout), redirect: "error" };
  const response = await fetch(origin, options);
  if (!response.ok) {
    await response.body?.cancel();
    return `HTTP ${response.status}`;
  }
  const html = await response.text();
  const path = html.match(/<script\b[^>]*\ssrc=["']([^"']+)["']/i)?.[1];
  if (!html.includes("id=\"root\"") || !path)
    return "App shell missing";
  const asset = new URL(path, origin);
  if (asset.origin !== origin)
    return "Unexpected script origin";
  const script = await fetch(asset, { ...options, method: "HEAD" });
  if (!script.ok)
    return `Script HTTP ${script.status}`;
  return /javascript/i.test(script.headers.get("content-type") ?? "") ? "Reachable" : "Script missing";
}

async function check(probe, configured = true) {
  if (!configured)
    return { ok: false, detail: "Not configured" };
  const start = performance.now();
  let timer;
  let detail;
  try {
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => resolve("Timed out"), timeout);
    });
    detail = await Promise.race([probe(), deadline]);
  }
  catch (error) {
    // Never expose SQL, connection strings, response bodies or stack traces here.
    const issues = {
      "28P01": "Authentication failed",
      "42501": "Permission denied",
      "42P01": "Missing table",
      "42703": "Missing column",
      "53300": "Connection limit reached",
      "ETIMEDOUT": "Timed out",
      "ECONNREFUSED": "Connection refused",
      "ENOTFOUND": "DNS lookup failed",
      "SELF_SIGNED_CERT_IN_CHAIN": "Untrusted TLS certificate",
    };
    detail = issues[error.code ?? error.cause?.code] ?? (/timeout/i.test(error.name) ? "Timed out" : "Connection failed");
  }
  finally {
    clearTimeout(timer);
  }
  return { ok: ["Connected", "Reachable"].includes(detail), detail, latencyMs: Math.round(performance.now() - start) };
}

async function snapshot() {
  const [postgres, web] = await Promise.all([check(database, hasDatabase), check(frontend)]);
  return {
    status: postgres.ok && web.ok && hasAccounts ? "healthy" : "degraded",
    checkedAt: new Date().toISOString(),
    backend: { ok: true, detail: "Live" },
    database: postgres,
    frontend: web,
    accountsConfigured: hasAccounts,
    googleSignInConfigured: hasGoogle,
  };
}

// Share simultaneous probes and cap monitoring load on small database plans.
export function statusHandler() {
  let pending;
  let expires = 0;
  return async (req, res) => {
    if (!pending || Date.now() >= expires) {
      expires = Date.now() + 10000;
      pending = snapshot();
    }
    const result = await pending;
    res.set("Cache-Control", "no-store").status(result.status === "healthy" ? 200 : 503);
    if (req.path.startsWith("/status/view"))
      return res.type("html").send(renderStatus(result));
    return res.json(result);
  };
}

function renderStatus(result) {
  // Only server-defined diagnostics, timestamps and numbers are rendered.
  const rows = [
    ["Backend", "Express API", result.backend],
    ["Database", "PostgreSQL · table access", result.database],
    ["Frontend", "App shell and JavaScript", result.frontend],
  ].map(([label, description, check]) => `
    <li><div><strong>${label}</strong><small>${description}</small></div>
    <div class="result"><b class="${check.ok ? "ok" : "issue"}">${check.detail}</b>
    ${check.latencyMs == null ? "" : `<small>${check.latencyMs} ms</small>`}</div></li>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>B2RB · System status</title>
<link rel="icon" href="data:,">
<style>
body{margin:0;background:#f3f7f6;color:#122e2a;font:16px/1.5 system-ui,sans-serif}
main{max-width:680px;margin:8vh auto;padding:0 22px}
header,li,footer{display:flex;align-items:center;justify-content:space-between;gap:12px}
a{color:#066550;text-underline-offset:4px}header{font-weight:650}
h1{font-size:clamp(26px,5vw,38px);letter-spacing:-.035em;margin:40px 0 4px}
small{display:block;color:#526561;font-size:14px}
ul{list-style:none;padding:0;background:white;border:1px solid #dbe6e2;border-radius:16px;margin:26px 0}
li{padding:22px}li+li{border-top:1px solid #e4ece9}
.result{text-align:right}.ok{color:#047353}.issue{color:#b33c20}
b:before{content:"";display:inline-block;background:currentColor;border-radius:50%;width:9px;height:9px;margin-right:7px}
footer{margin-top:24px;flex-wrap:wrap}p,footer{font-size:14px}
</style></head>
<body><main><header>B2RB / System status<a href="/docs">API docs</a></header>
<h1>${result.status === "healthy" ? "All core checks passed" : "Service issue detected"}</h1>
<small>Checked ${result.checkedAt.replace("T", " ").slice(0, 19)} UTC</small>
<ul>${rows}</ul>
<p>Accounts · ${result.accountsConfigured ? "Configured" : "Not configured"}<br>
Google sign-in · ${result.googleSignInConfigured ? "Configured" : "Not configured"}</p>
<small>Checks can be up to 10 seconds old. Sign-in settings are checked without logging in.</small>
<footer><a href="/status/view">Refresh status</a><a href="/status">View JSON</a></footer>
</main></body></html>`;
}
