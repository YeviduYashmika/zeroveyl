const escape = value => String(value).replace(/[&<>"']/g, ch =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const levels = { low: "Low Risk", suspicious: "Suspicious", high: "High Risk", unknown: "Unknown" };
const reasons = {
    PAGE_LOCKOUT: "Lockout threat", PAGE_SECRET: "PIN or recovery phrase request",
    PAGE_HTTP_TARGET: "HTTP destination", PAGE_GET: "GET password form",
    PAGE_CONNECTION: "Insecure page", HTTP_ACCOUNT_ACTION: "HTTP account address",
    PAGE_PRESSURE: "Urgency with another clue", PAGE_BRAND: "Brand mismatch",
    PAGE_CONFLICT: "Conflicting claims", BRAND_SUBDOMAIN_ACTION: "Brand in unrelated hostname"
};

function outcome(row) {
    if (row.after === "unknown") return "Unresolved";
    if (row.label === "phishing") return row.after === "low" ? "Missed" : "Warned";
    return row.after === "low" ? "No warning" : "False alarm";
}

function caseRow(row) {
    const result = outcome(row);
    const tone = ["Missed", "False alarm"].includes(result) ? "warn" :
        result === "Unresolved" ? "unknown" : "ok";
    const evidence = row.reasons.map(type => reasons[type] ?? type).join(" · ") || "No rule finding";
    return `<tr><th scope="row">${escape(row.id)}</th><td>${escape(row.story)}
        <small>${escape(evidence)}${row.partial ? " · Partial check" : ""}</small></td>
        <td>${levels[row.before]}</td><td>${levels[row.after]}</td><td class="${tone}">${result}</td></tr>`;
}

function review(label, title, rows) {
    const cases = rows.filter(r => r.label === label);
    return `<details><summary>${title} (${cases.length})</summary>
    <div class="scroll" tabindex="0" role="region" aria-label="${title}">
    <table class="cases"><thead><tr><th>ID</th><th>Scenario and evidence</th><th>Address</th><th>With page</th><th>Outcome</th></tr></thead>
    <tbody>${cases.map(caseRow).join("")}</tbody></table></div></details>`;
}

function bar(title, count, total, tone) {
    return `<div class="bar ${tone}"><span>${title}</span><meter min="0" max="${total}" value="${count}"
        aria-label="${title}">${count} of ${total}</meter><strong>${count} / ${total}</strong></div>`;
}

export function renderPageReport(report) {
    const { before, after, phishing, benign, rows, performanceMs, rounds, environment } = report;
    const timings = [["Address rules", performanceMs.address], ["Page inspection and combination", performanceMs.page],
        ["Full local calculation", performanceMs.total]];
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Zeroveyl · What the page check adds</title>
<style>
:root{color-scheme:dark;--accent:#63e4d9;--amber:#ffba83;--muted:#b4c4d9;--edge:#2b3d53;--panel:#111f32}
*{box-sizing:border-box}
body{margin:0;background:#091220;color:#eff7ff;font:16px/1.58 "Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1080px;margin:auto;padding:clamp(18px,4vw,46px)}
header,footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;color:var(--muted);font-size:14px}
header{padding-bottom:22px;border-bottom:1px solid var(--edge)}
.logo{font-size:20px;letter-spacing:1.9px;color:#fff;font-weight:800}
.ok,.logo span,.tag{color:var(--accent)}.warn{color:var(--amber)}.unknown{color:#c8bbff}
.tag{font:700 12px/1.5 Consolas,monospace;letter-spacing:1.6px;text-transform:uppercase}
section,footer{border-top:1px solid var(--edge);margin-top:32px;padding-top:28px}
h1,h2,h3,p{margin:0}h1,h2{letter-spacing:-.04em;line-height:1.16}
h1{font-size:clamp(32px,5vw,52px);margin:12px 0}h2{font-size:clamp(25px,3.5vw,32px);margin:7px 0 16px}
h3{font-size:17px;margin-bottom:13px}p{color:var(--muted);max-width:84ch;margin:10px 0}
.hero{margin-top:32px}.split{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:23px 0 15px}
.card,details{background:var(--panel);border:1px solid var(--edge);border-radius:15px}
.card{padding:clamp(15px,2.5vw,23px)}
.bar{display:grid;align-items:center;grid-template-columns:78px 1fr 58px;gap:9px;font-size:14px;margin:10px 0}
.bar span{color:var(--muted)}.bar strong{text-align:right}
meter{appearance:none;width:100%;height:12px;min-width:0;border:none;background:#31445a;border-radius:4px;overflow:hidden}
meter::-webkit-meter-bar{height:12px;background:#31445a;border:none;border-radius:4px}
meter::-webkit-meter-optimum-value{background:currentColor}
meter::-moz-meter-bar{background:currentColor}
.bar.ok meter{color:var(--accent)}.bar.warn meter{color:var(--amber)}.bar.base meter{color:#99b2ce}
.card p,small{font-size:14px}.card p{margin:14px 0 0}
.callout{border-left:3px solid #c8bbff;background:#161f36;padding:14px 18px;color:#e2e9fb;margin:16px 0}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:15px}
th,td{text-align:right;padding:12px 9px;border-bottom:1px solid var(--edge)}
th:first-child,td:first-child{text-align:left}thead{color:var(--muted);font-size:13px}
.cases{min-width:700px}.cases td,.cases th{text-align:left;vertical-align:top}.cases td:nth-child(2){width:49%}
small{display:block;color:var(--muted);margin-top:5px}
details{margin-top:12px}summary{cursor:pointer;padding:16px 20px;font-weight:650}summary::marker{color:var(--accent)}
details .scroll{padding:0 12px 12px}summary:hover{color:var(--accent)}
:focus-visible{outline:2px solid var(--accent);outline-offset:-3px}
@media(max-width:740px){.split{grid-template-columns:1fr}table{font-size:14px}th,td{padding:10px 6px}}
@media print{body{background:white;color:#102034}*{color:#102034!important}.card,details,.callout{background:white}.scroll{overflow:visible}.cases{min-width:0}tr,.card{break-inside:avoid}}
</style></head>
<body><main>
<header><div class="logo">ZERO<span>VEYL</span></div><span>Offline validation &nbsp; / &nbsp; Phase 6.8</span></header>
<div class="hero tag">Paired comparison &nbsp; / &nbsp; ${rows.length} simulated cases</div>
<h1>What does Check page add?</h1>
<p>On the same fictional cases, page inspection added <strong class="ok">${phishing.added} phishing warnings</strong>
and <strong class="warn">${benign.added} false alarms</strong>. These handpicked examples illustrate rule behavior.
They cannot predict how often warnings will be correct during everyday browsing.</p>
<div class="split">
<div class="card"><h3>Phishing cases flagged</h3>
${bar("Address", before.tp, phishing.total, "base")}${bar("With page", after.tp, phishing.total, "ok")}
<p>${after.fn} missed · ${phishing.unknown} unresolved</p></div>
<div class="card"><h3>Legitimate cases flagged</h3>
${bar("Address", before.fp, benign.total, "base")}${bar("With page", after.fp, benign.total, "warn")}
<p>${after.tn} without warnings · ${benign.unknown} unresolved</p></div>
</div>
<p>Each pair uses the full group, including Unknown results. Suspicious and High Risk count as warnings.
The comparison also recorded ${phishing.raised + benign.raised} promotion from Suspicious to High Risk. An existing warning counts once in each bar.</p>
<section><div class="tag">01 &nbsp; / &nbsp; Decision counts</div><h2>Where the rules struggle</h2>
<div class="scroll" tabindex="0" role="region" aria-label="Decision counts">
<table><thead><tr><th>Checks</th><th>Flagged phishing</th><th>Missed</th><th>False alarms</th><th>True negatives</th><th>Unknown</th></tr></thead>
<tbody>${[["Address",before],["Address + page",after]].map(([title,m])=>
    `<tr><th scope="row">${title}</th><td class="ok">${m.tp}</td><td>${m.fn}</td><td class="warn">${m.fp}</td><td>${m.tn}</td><td class="unknown">${m.unknown}</td></tr>`).join("")}</tbody></table></div>
<div class="callout">${after.classified} of ${rows.length} results were classified after inspection.
Of ${phishing.partial + benign.partial} partial checks, ${rows.filter(r => r.partial && r.after === "unknown").length} ended as Unknown. Incomplete evidence can still support a warning.</div>
<p>Compare B06 and P06. Both forms use an external provider. The rules cannot tell which operator authorized the recipient.
B09 and B10 show another limit. A legitimate service can expose a password, so a useful transport warning still counts as a false alarm against the phishing label.</p>
${review("phishing","Phishing scenarios",rows)}
${review("benign","Legitimate scenarios",rows)}
</section>
<section><div class="tag">02 &nbsp; / &nbsp; Performance</div><h2>Time per simulated check</h2>
<p>${escape(environment)} · One warm-up round, then ${rounds} rounds with ${performanceMs.total.samples} measurements per stage.
The p95 column shows the time within which at least 95% of samples finished, rounded to three decimals.</p>
<table><thead><tr><th>Stage</th><th>Median (ms)</th><th>p95 (ms)</th></tr></thead>
<tbody>${timings.map(([name,t])=>`<tr><th scope="row">${name}</th><td>${t.medianMs.toFixed(3)}</td><td>${t.p95Ms.toFixed(3)}</td></tr>`).join("")}</tbody></table>
<p>The full calculation is timed directly. The page stage runs the extension inspector against simulated browser objects,
validates its response and combines the findings. Chrome injection, real DOM searches, rendering and network time are outside these measurements.</p></section>
<section><div class="tag">03 &nbsp; / &nbsp; Scope</div><h2>What this run checked</h2>
<p>The address rules and combined popup were evaluated without a list or registry lookup.
Separate checks verified repeat decisions, failed retries, navigation and simulated exact list matches for all ${rows.length} cases.
No website was opened. The inputs contain no credentials.</p>
<p>Labels describe fictional operator intent. The scenarios overlap development tests.
The original UCI evaluation covers addresses alone and cannot validate page inspection.</p></section>
<footer><span>Zeroveyl · Offline development report</span><span>Phase 6.8</span></footer>
</main></body></html>`;
}
