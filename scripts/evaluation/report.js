// Static report. No scripts, links, remote assets or raw URL fields.
export const percent = n => n == null ? "N/A" : (n * 100).toFixed(1) + "%";
const ms = n => n.toFixed(3) + " ms";
const kib = n => (n / 1024).toFixed(1) + " KiB";
const escape = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const styles = `
*{box-sizing:border-box}
:root{color-scheme:dark;--ink:#edf5ff;--soft:#b4c5d9;--cyan:#55dfed;--warm:#ffb279;--line:#30455c;--panel:#122138;--back:#091221}
body{background:var(--back);color:var(--ink);font:16px/1.55 system-ui,sans-serif;margin:0;font-variant-numeric:tabular-nums}
main{max-width:1000px;margin:auto;padding:34px 24px 55px}
header,.row,footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}
b{font-weight:750}header b{font-size:19px;letter-spacing:2px}
span,.cool,.label{color:var(--cyan)}.warn{color:var(--warm)}.label{letter-spacing:1.5px;text-transform:uppercase;font:bold 13px/1.5 ui-monospace,monospace}
header,footer{font-size:13px;color:var(--soft)}header{border-bottom:1px solid var(--line);padding-bottom:19px}header b{color:var(--ink)}
section,footer{border-top:1px solid var(--line);margin-top:32px;padding-top:26px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(30px,5vw,48px);letter-spacing:-.045em;line-height:1.14;margin:8px 0 12px}
h2{font-size:23px;letter-spacing:-.025em}h3{font-size:17px;margin-bottom:11px}
p,small{color:var(--soft)}p{max-width:82ch;margin:6px 0 17px}small{display:block;font-size:14px;margin-top:10px}
.hero{padding:30px 0 4px}
.split{display:grid;gap:16px;grid-template-columns:1.2fr 1fr}.card{border:1px solid var(--line);background:var(--panel);border-radius:16px;padding:20px;break-inside:avoid}
table{border-collapse:collapse;width:100%;font-size:15px}td,th{text-align:right;padding:9px 4px;border-bottom:1px solid var(--line)}
td:first-child,th:first-child{text-align:left}th{font-weight:500;color:var(--soft)}tr:last-child td{border:0}
.matrix td{font-size:26px;font-weight:700}.matrix th{font-size:14px}
.metrics{display:grid;grid-template-columns:1fr 1fr;gap:14px}.metrics b{font-size:27px;line-height:1.2;display:block}.metrics small{margin:0 0 5px}
.track{background:var(--line);border-radius:6px;height:8px;display:flex;overflow:hidden;margin:12px 0}.track i{background:var(--cyan)}.track em{background:var(--warm)}
details{border:1px solid var(--line);padding:14px;border-radius:12px;margin-top:18px}summary{font-weight:650;cursor:pointer}
.scroll{overflow-x:auto}.row{padding:9px 0;border-bottom:1px solid var(--line)}.row:last-child{border:0}.row span{font:bold 13px ui-monospace,monospace}
@media(max-width:720px){.split{grid-template-columns:1fr}main{padding:22px 14px}.card{padding:16px}th,td{font-size:14px}.row{gap:5px}}
@media print{:root{color-scheme:light;--ink:#132236;--soft:#354357;--cyan:#007282;--warm:#993d00;--line:#c8d1db;--panel:white;--back:white}main{padding:0}h2,h3{break-after:avoid}tr{break-inside:avoid}}
`;

function reviewSection(report) {
    if (!report.demo) return "";
    const rows = report.groups.map(g => `<tr><td>${escape(g.name)}</td><td>${g.total}</td>
        <td>${g.tp + g.tn}</td><td class="warn">${g.fp}</td><td class="warn">${g.fn}</td><td>${g.unknown}</td></tr>`).join("");
    const missed = report.review.map(row => `<tr><td>#${row.number} · ${escape(row.group)}</td>
        <td>${escape(row.level)}</td><td class="warn">${escape(row.outcome)}</td></tr>`).join("");
    return `<section><h2>Where the rules struggle</h2>
        <p>Each row covers six fictional situations. Some assume a compromised page whose address looks ordinary. URL checks alone have little evidence in those cases.</p>
        <div class="scroll"><table><thead><tr><th>Scenario group</th><th>Total</th><th>Correct</th>
        <th>False alarms</th><th>Missed</th><th>Unknown</th></tr></thead><tbody>${rows}</tbody></table></div>
        <details><summary>Review individual cases (${report.review.length})</summary>
        <small>Numbers follow the order of entries in scripts/evaluation/cases.js, starting at 1. Inspect the strings as text only.</small>
        <div class="scroll"><table><thead><tr><th>Case</th><th>Rule level</th><th>Outcome</th></tr></thead>
        <tbody>${missed}</tbody></table></div></details></section>`;
}

export function htmlReport(report) {
    const { metrics: m, workload: w, checks } = report;
    const label = report.demo ? "Synthetic benchmark" : "User-supplied labels";
    const scope = report.demo ?
        "These handpicked scenarios overlap with development tests. They cannot estimate real-world phishing detection rates." :
        "Results depend on the source and quality of the supplied labels. The evaluation does not verify their accuracy or independence.";
    const bar = (count, total) => total ? (count / total * 100).toFixed(3) : "0";
    const stat = (name, n) => `<div><small>${name}</small><b>${percent(n)}</b></div>`;
    const checksList = Object.entries(checks).map(([title, ok]) =>
        `<div class="row"><div>${escape(title)}</div><span class="${ok ? "cool" : "warn"}">${ok ? "PASS" : "REVIEW"}</span></div>`).join("");
    const passed = Object.values(checks).filter(Boolean).length;
    const warning = m.tp + m.fn ? `Warnings on ${m.tp} of ${m.tp + m.fn} classified phishing cases` : "No classified phishing cases";
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Zeroveyl · ${label}</title><style>${styles}</style></head>
    <body><main><header><b>ZERO<span>VEYL</span></b> <div>Offline evaluation &nbsp; / &nbsp; v${escape(report.version)}</div></header>
    <div class="hero"><div class="label">${label} &nbsp; / &nbsp; ${m.total} cases</div>
    <h1>${warning}</h1><p>${scope}</p></div>
    <div class="split"><div class="card"><h3>URL and domain rules</h3>
    <table class="matrix"><thead><tr><th>Assigned label</th><th>Warning</th><th>Low Risk</th></tr></thead>
    <tbody><tr><th>Phishing</th><td class="cool">${m.tp}</td><td class="warn">${m.fn}</td></tr>
    <tr><th>Benign</th><td class="warn">${m.fp}</td><td class="cool">${m.tn}</td></tr></tbody></table>
    <div class="track" aria-hidden="true"><i style="width:${bar(m.tp+m.tn,m.total)}%"></i><em style="width:${bar(m.fp+m.fn,m.total)}%"></em></div>
    <small>${m.tp + m.tn} correct · ${m.fp + m.fn} incorrect · ${m.unknown} unknown</small></div>
    <div class="card metrics">${stat("Recall",m.recall)}${stat("Precision",m.precision)}${stat("Accuracy",m.accuracy)}${stat("F1 score",m.f1)}
    ${stat("False positive rate",m.falsePositiveRate)}${stat("False negative rate",m.falseNegativeRate)}</div></div>
    <small>Suspicious and High Risk count as warnings. List matches and domain age are excluded. Coverage is ${percent(m.coverage)}. Unknown cases are tracked separately and excluded from these six metrics. N/A means a zero denominator.</small>
    ${reviewSection(report)}
    <section><h2>Speed and resource use</h2><p>Fixed 48-case workload on ${escape(report.platform)} / ${escape(report.arch)} · Node ${escape(report.node)}. Each test uses one warm-up round and ${w.rules.samples} timed checks. 95% of checks finished within the p95 time.</p>
    <div class="split"><div class="card"><h3>Time per address</h3><table><thead><tr><th>Check</th><th>Median</th><th>p95</th></tr></thead><tbody>
    <tr><td>Rules</td><td>${ms(w.rules.medianMs)}</td><td>${ms(w.rules.p95Ms)}</td></tr>
    <tr><td>Rules + list</td><td>${ms(w.combined.medianMs)}</td><td>${ms(w.combined.p95Ms)}</td></tr></tbody></table>
    <small>List checks use an in-memory index. Chrome UI, IndexedDB and remote requests are outside this timing.</small></div>
    <div class="card"><h3>10,000 synthetic URLs</h3><table><tbody>
    <tr><td>Build index from scratch</td><td>${ms(w.importMs)}</td></tr>
    <tr><td>JSON hash cache</td><td>${kib(w.cacheBytes)}</td></tr>
    <tr><td>Node heap change</td><td>${kib(w.heapDelta)}</td></tr>
    <tr><td>Extension files</td><td>${kib(w.distBytes)}</td></tr></tbody></table></div></div>
    <small>Heap change is a noisy before-and-after measurement following garbage collection. It can be negative. Extension size covers the eight uncompressed build files. Chrome memory use and database overhead require separate measurements.</small></section>
    <section><h2>Privacy checks &nbsp; <span>${passed} / ${Object.keys(checks).length}</span></h2>
    <p>These checks cover selected code paths in Node. The optional registry lookup is simulated. A browser network trace is still needed to verify traffic in Chrome.</p>
    ${checksList}</section><footer><div>ZEROVEYL &nbsp; / &nbsp; Phase 4.5</div>
    <div>Generated ${escape(report.time.slice(0,19).replace("T"," "))} UTC</div></footer></main></body></html>\n`;
}
