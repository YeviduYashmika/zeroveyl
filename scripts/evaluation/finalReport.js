export function checked(group, expected) {
    const values = Object.values(group);
    if (values.length !== expected || values.some(v => v !== true)) throw Error("Audit incomplete");
    return values.length;
}

const esc = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const rate = value => value == null ? "Unavailable" : (100 * value).toFixed(2) + "%";
function comparison(a, b, first, second) {
    const row = (name, m) => `<tr><th scope="row">${name}</th><td>${m.tp}</td><td>${m.fn}</td>
<td>${m.fp}</td><td>${m.tn}</td><td>${m.unknown}</td><td>${rate(m.recall)}</td>
<td>${rate(m.falsePositiveRate)}</td></tr>`;
    return `<div><table><thead><tr><th>Checks</th><th>Phishing flagged</th><th>Missed</th>
<th>False alarms</th><th>Correct negatives</th><th>Unknown</th><th>Recall</th><th>False alarm rate</th></tr></thead>
<tbody>${row(first,a)}${row(second,b)}</tbody></table></div>`;
}

export function render(r) {
    const { uci, pages: p, timing: t } = r;
    return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Zeroveyl · Phase 8.6 evaluation</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:4% 5%;max-width:1150px;background:#091321;color:#eaf3ff;font:16px/1.55 system-ui}
header,small,p{color:#bbccdf}b,header strong{color:#67e1da}header{font:14px monospace;line-height:2}
h1{font-size:clamp(30px,5vw,49px);letter-spacing:-.04em;line-height:1.12;margin:18px 0}
h2{font-size:23px;margin:0 0 14px}section{padding:26px 0;border-top:1px solid #374659}
aside{background:#16263b;border-left:4px solid #ffbc82;padding:16px;margin:20px 0}
div{overflow:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:15px}
td,th{text-align:right;border-bottom:1px solid #334456;padding:10px}th:first-child{text-align:left;min-width:130px}
thead{color:#b4cadd}tbody tr:last-child{background:#11263a}p{max-width:86ch}
@media print{body,header,p,small,thead,b,header strong{color:black;background:white}section{break-inside:avoid}td,th{padding:4px;font-size:11px}}
</style><body><header><strong>ZEROVEYL / 08.6</strong> &nbsp; ${esc(r.version)} · ${esc(r.generated)}</header>
<h1>Detection and reliability review</h1>
<aside>${uci ? `The address rules flagged <strong>${uci.metrics.tp} of 5,000</strong> phishing examples and missed ${uci.metrics.fn.toLocaleString("en-US")}. A Low Risk result cannot establish safety.` :
"UCI skipped. This report covers simulated cases and local checks only."}</aside>
<p>Suspicious and High Risk count as warnings. Rates exclude unknowns. Each section uses a different sample. Combining them would give a misleading accuracy estimate.</p>
<section><h2>01 &nbsp; UCI PhiUSIIL · addresses only</h2>
${uci ? comparison(uci.baseline,uci.metrics,"4.7 baseline","Current rules") +
`<p>5,000 phishing and 5,000 legitimate URLs from the previously reviewed holdout. Implementation · ${esc(uci.ruleBuild)}. Page content, phishing lists and domain age are excluded. Zero observed false alarms cannot guarantee zero risk.</p>` : "Supply the original CSV to run the holdout."}</section>
<section><h2>02 &nbsp; Simulated sign-in pages</h2>
${comparison(p.before,p.after,"Address","Address + page")}
<p>Of ${p.phishing.total} simulated phishing and ${p.benign.total} assumed legitimate cases, page checks added <b>${p.phishing.added} phishing warnings</b> and ${p.benign.added} false alarms.
Unknown results include ${p.phishing.unknown} phishing and ${p.benign.unknown} legitimate cases.
Some examples have identical visible signals and different intent.</p></section>
<section><h2>03 &nbsp; Warning severity</h2>
${r.correlation.map(g => `<p><b>${esc(g.intent)}</b> · ${g.warnings} warnings from ${g.total} cases, including ${g.high} High Risk. Low Risk ${g.low} · Unknown ${g.unknown}.</p>`).join("")}
<p>These separate fictional scenarios guided tuning. They cannot establish real-world accuracy.</p></section>
<section><h2>04 &nbsp; Performance and safeguards</h2>
<p><b>${t.medianBatchMs} ms</b> median for ${t.inputs} inputs · ${t.batches} measured batches after four warm-ups.
Node ${esc(r.node)} URL analysis excludes browser rendering and network delays.</p>
<p>${r.files} packaged files verified · ${r.privacy} lab privacy checks passed · ${r.reliability} lab reliability checks passed.</p>
<small>These probes cover selected behaviors. Live Chrome testing, dependency advisories and release approval require separate review.</small></section></body></html>`;
}
