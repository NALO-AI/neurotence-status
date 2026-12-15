// Probes every check in services.json and writes status.json (Node 18+).
// A service is flagged only after `failuresBeforeIssue` failed runs in a row. Because the Pages
// build starts from a fresh checkout, the previous run's counters are read from the live site.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const dir = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(dir, 'services.json'), 'utf8'));
let prev = { services: [] };
if (existsSync(join(dir, 'status.json'))) prev = JSON.parse(readFileSync(join(dir, 'status.json'), 'utf8'));
else if (!process.env.NO_PREV) { try { prev = await (await fetch('https://status.neurotence.com/status.json?t=' + Date.now(), { signal: AbortSignal.timeout(8000) })).json(); } catch {} }
const prevFails = Object.fromEntries((prev.services || []).map(s => [s.id, s.failStreak || 0]));
async function probe(url) {
  const t = Date.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'follow', headers: { 'user-agent': 'neurotence-status/1.0' } });
    return { ok: r.status < 500, code: r.status, ms: Date.now() - t };
  } catch (e) { return { ok: false, code: 0, ms: Date.now() - t }; }
}
let reports = {};
if (cfg.reportsUrl) { try { reports = await (await fetch(cfg.reportsUrl, { signal: AbortSignal.timeout(8000) })).json(); } catch {} }
const out = [];
for (const s of cfg.services) {
  const checks = [];
  for (const c of s.checks) {
    let r = await probe(c.url);
    if (!r.ok) r = await probe(c.url); // one quick retry so a single dropped request is not counted
    checks.push({ label: c.label, ...r });
  }
  const failing = checks.filter(c => !c.ok).length;
  const failStreak = failing ? (prevFails[s.id] || 0) + 1 : 0;
  const rep = Number(reports[s.id] || 0);
  let status = 'operational', reason = '';
  if (failing === checks.length && failStreak >= cfg.failuresBeforeIssue) { status = 'outage'; reason = 'Checks failing'; }
  else if (failing && failStreak >= cfg.failuresBeforeIssue) { status = 'issues'; reason = 'Some checks failing'; }
  else if (rep >= cfg.reportThreshold) { status = 'issues'; reason = `${rep} user reports in the last 15 min`; }
  out.push({ id: s.id, name: s.name, desc: s.desc, logo: s.logo, status, reason, failStreak, reports: rep, checks });
}
const overall = out.some(s => s.status === 'outage') ? 'outage' : out.some(s => s.status === 'issues') ? 'issues' : 'operational';
writeFileSync(join(dir, 'status.json'), JSON.stringify({ updated: new Date().toISOString(), overall, services: out }, null, 2));
console.log(overall, out.map(s => `${s.id}:${s.status}`).join(' '));
