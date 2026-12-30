import { rate } from "./uciReport.js";

const n = number => Number(number).toLocaleString("en-US");
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const row = (name, values) => `<tr><th scope="row">${escape(name)}</th>${values.map(v => `<td>${escape(v)}</td>`).join("")}</tr>`;
const keys = { brand: "Brand evidence", transport: "HTTP account", shape: "Domain shape", other: "Other clues" };

export function renderHoldout(r) {
    const { metrics: m, baseline, http, https, controls, reasons, added } = r;
    const cases = m.tp + m.fn;
    const total = controls.reduce((sum, c) => sum + c.total, 0);
    const alarms = controls.reduce((sum, c) => sum + c.fp, 0);
    const result = (name, s) => row(name, [n(s.tp), n(s.fn), rate(s.recall), n(s.fp), n(s.tn), n(s.unknown)]);
    const breakdown = Object.entries(keys).map(([key, title]) => row(title,
        [reasons.phishing[key], added.phishing[key], reasons.benign[key], added.benign[key]])).join("");
    const controlRows = controls.map(c => row(c.name, [c.fp + " / " + c.total,
        c.reasons.transport, c.reasons.brand, c.reasons.shape, c.reasons.other, c.unknown])).join("");
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Zeroveyl · Phase 4.9 holdout validation</title>
<style>
:root{color-scheme:dark;--bg:#091221;--ink:#eff6ff;--sub:#b7c8df;--line:#30435c;--panel:#112039;--accent:#55dfe9;--orange:#ffb27e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(990px,92%);margin:auto;padding:26px 0 44px}
header,.key{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
header{padding-bottom:22px;color:var(--sub)}header strong{font-size:19px;letter-spacing:2px;color:var(--ink)}
b,.tag,a{color:var(--accent)}.tag{font:bold 13px/1.5 ui-monospace,monospace;letter-spacing:.11em;text-transform:uppercase}
h1,h2,p{margin:0}h1{margin:12px 0 15px;font-size:clamp(32px,5vw,50px);line-height:1.09;max-width:27ch;letter-spacing:-.045em}
h2{margin-top:6px;line-height:1.25;font-size:clamp(23px,3vw,29px);letter-spacing:-.03em}
p,footer,small{color:var(--sub)}p{margin-top:12px;max-width:87ch}section,footer{padding:30px 0;border-top:1px solid var(--line)}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:22px 0 0}
article{padding:18px;border:1px solid var(--line);border-radius:15px;background:var(--panel)}
article strong{display:block;font-size:34px;line-height:1.35;margin:5px 0}article:first-child strong{color:var(--orange)}
.wrap{overflow-x:auto;margin:15px 0 10px}table{border-collapse:collapse;width:100%;font-size:15px;white-space:nowrap}
th,td{padding:11px 10px;text-align:right;border-bottom:1px solid var(--line)}th:first-child{text-align:left;padding-left:2px}
thead{font-size:14px;color:var(--sub)}tbody th{font-weight:500}tbody td:first-of-type{color:var(--accent);font-weight:bold}
aside{border-left:3px solid var(--orange);background:var(--panel);padding:14px 18px;margin-top:20px}
.key{margin-top:22px;font-size:15px}.track{height:10px;background:#2a405b;border-radius:10px;overflow:hidden;margin:9px 0}
.track div{height:100%;background:var(--orange)}details{margin-top:20px}summary{cursor:pointer;font-weight:bold}code{overflow-wrap:anywhere}
footer{font-size:14px}a{text-underline-offset:3px}
@media(max-width:700px){.cards{grid-template-columns:1fr}article{display:grid;grid-template-columns:1fr auto;align-items:center;padding:12px}article strong{grid-row:span 2;font-size:26px}small{grid-column:1}section{padding:22px 0}}
@media print{:root{--bg:white;--ink:#111;--sub:#333;--panel:#fff;--accent:#066;--orange:#943300;--line:#aaa}main{width:100%}table{font-size:12px}th,td{padding:6px}article,table,aside{break-inside:avoid}.wrap{overflow:visible}}
</style></head>
<body><main><header><strong>ZERO<b>VEYL</b></strong><span>Phase 4.9 &nbsp; / &nbsp; Offline validation</span></header>
<section><div class="tag">UCI PhiUSIIL &nbsp; / &nbsp; ${n(m.total)} held-out addresses</div>
<p>Implementation · ${escape(r.ruleBuild ?? "4.8 original")}</p>
<h1>Phase 4.8 flagged ${n(m.tp)} of ${n(cases)} phishing examples</h1>
<p>The rules used only the URL and domain. The sample comes from the same historical dataset as earlier tests, with different domain groups. No sites were visited. Page content, list matches and domain age were excluded.</p>
<div class="cards">
<article>Phishing recall<strong>${rate(m.recall)}</strong><small>${n(m.fn)} phishing examples missed</small></article>
<article>False positive rate<strong>${rate(m.falsePositiveRate)}</strong><small>${n(m.fp)} warnings on ${n(m.tn + m.fp)} legitimate URLs</small></article>
<article>Sample accuracy<strong>${rate(m.accuracy)}</strong><small>Always choosing Low Risk scores 50%</small></article></div>
<p>${n(r.rootHttps.benign)} legitimate examples were HTTPS homepages without a query or fragment. This limits what the false positive rate tells us about everyday sign-ins and deeper links.</p></section>
<section><div class="tag">01 &nbsp; / &nbsp; Paired comparison</div><h2>What changed on the same addresses?</h2>
<div class="wrap" tabindex="0"><table aria-label="Outcomes by version and scheme"><thead><tr><th>Rules</th><th>Phishing alerts</th><th>Missed</th><th>Recall</th><th>False alarms</th><th>True negatives</th><th>Unknown</th></tr></thead>
<tbody>${result("4.7",baseline)}${result("4.8",m)}${result("4.8 · HTTP",http)}${result("4.8 · HTTPS",https)}</tbody></table></div>
<p>Suspicious and High Risk count as warnings. Unknowns stay outside rate calculations. Each warning has one primary explanation below. New warnings are a subset of the totals.</p>
<div class="wrap" tabindex="0"><table aria-label="Warnings by primary reason"><thead><tr><th>Reason</th><th>Phishing</th><th>New on phishing</th><th>Legitimate</th><th>New on legitimate</th></tr></thead>
<tbody>${breakdown}</tbody></table></div>
<aside>Of ${n(m.tp - baseline.tp)} extra warnings on phishing examples, ${n(added.phishing.transport)} came from unencrypted account paths and ${n(added.phishing.brand)} from brand evidence. An HTTP sign-in can expose credentials even on a legitimate site.</aside>
<p>When we changed only the scheme to HTTPS in memory, ${n(r.changedToLow.phishing)} of ${n(http.tp)} flagged HTTP phishing examples changed to Low Risk. This check includes older rules that combine HTTP with other clues. It does not establish whether HTTPS works on those sites.</p>
<div class="key"><strong>Misses with no findings</strong><span>${n(r.noFindings.phishing)} of ${n(m.fn)} missed phishing examples</span></div>
<div class="track" aria-hidden="true"><div style="width:${100*r.noFindings.phishing/(m.fn || 1)}%"></div></div>
<p>A lower positive threshold alone cannot catch examples where the rules found no evidence.</p></section>
<section><div class="tag">02 &nbsp; / &nbsp; Separate fictional controls</div><h2>${n(alarms)} warnings across ${n(total)} assumed legitimate URLs</h2>
<p>These handpicked examples test familiar account flows and difficult edge cases. Their frequency says nothing about how often a real user will see a false alarm. They contribute no rows to the UCI results.</p>
<div class="wrap" tabindex="0"><table aria-label="Fictional controls by category"><thead><tr><th>Scenario</th><th>Warnings</th><th>HTTP account</th><th>Brand</th><th>Shape</th><th>Other</th><th>Unknown</th></tr></thead>
<tbody>${controlRows}</tbody></table></div>
<p>The first two rows use identical hosts and paths. Only the scheme changes. We count every warning on a legitimate example as a false positive against the phishing label, including useful connection warnings. Partner examples assume an authorized integration.</p></section>
<section><div class="tag">03 &nbsp; / &nbsp; Interpretation</div><h2>Low Risk leaves substantial uncertainty</h2>
<p>Address checks missed ${rate(m.falseNegativeRate)} of classified phishing examples here. This test cannot estimate protection from the full extension or from future threats. Use a fresh sample for future rule changes.</p>
<details><summary>Sampling, verification and fingerprints</summary>
<p>One representative per registrable domain or fallback host, including private suffixes. Fixed hash ranks ${n(r.firstRank)}–${n(r.lastRank)} per class. The runner verified zero domain group overlap with ${n(r.priorGroups)} earlier representatives. Shared infrastructure or campaigns can still span groups.</p>
<p>CSV SHA-256 &nbsp; <code>${escape(r.csvDigest)}</code></p><p>Ordered sample SHA-256 &nbsp; <code>${escape(r.sampleDigest)}</code></p>
<p>Rule sources SHA-256 &nbsp; <code>${escape(r.ruleDigest)}</code></p></details></section>
<footer>A. Prasad and S. Chandra, <a rel="noreferrer" href="https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset">PhiUSIIL Phishing URL (Website)</a>, UCI Machine Learning Repository, 2024 · <a rel="noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Zeroveyl normalized, filtered, grouped and sampled the data to compute these aggregate results.</footer></main></body></html>\n`;
}
