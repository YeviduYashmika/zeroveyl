// All displayed results are counts, derived rates or fixed source metadata.
export const rate = value => value === null ? "N/A" : (value * 100).toFixed(2) + "%";
const count = n => Number(n).toLocaleString("en-US");

export function renderUci({ metrics: m, baseline, added = {}, signals, audit: a, slices, csvDigest }) {
    const warnings = m.tp + m.fp;
    const httpAdded = added.HTTP_ACCOUNT_ACTION?.phishing ?? 0;
    const row = (label, data) => `<tr><th scope="row">${label}</th>${data.map(n => `<td>${count(n)}</td>`).join("")}</tr>`;
    const bars = signals.phishing.map((n, i) =>
        `<div class="bar"><span>${["No findings", "One finding", "Two or more"][i]}</span>
        <div><i style="width:${n / 50}%"></i></div><strong>${count(n)}</strong></div>`).join("");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>Zeroveyl · External evaluation</title>
<style>
:root{color-scheme:dark;--bg:#091221;--panel:#111f34;--ink:#f1f6ff;--muted:#b7c7db;--line:#30445d;--cyan:#54dfea;--warn:#ffb680}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(960px,92%);margin:32px auto 56px}header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid var(--line)}
header b{letter-spacing:2px;font-size:19px}header span,small,p,footer,th{color:var(--muted)}
.accent,.label{color:var(--cyan)}.label{margin:32px 0 8px;text-transform:uppercase;letter-spacing:.13em;font:bold 13px/1.4 ui-monospace,monospace}
h1,h2,p{margin:0}h1{font-size:clamp(31px,5vw,48px);line-height:1.12;letter-spacing:-.04em;max-width:26ch}
h2{font-size:21px;letter-spacing:-.02em}p{margin:10px 0 0;max-width:88ch}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:25px 0}
article{padding:20px;border-radius:14px;background:var(--panel);border:1px solid var(--line);break-inside:avoid}
article b{display:block;font-size:32px;margin-bottom:3px}article small{display:block;font-size:14px}
.warn{color:var(--warn)}section,footer{padding-top:20px;border-top:1px solid var(--line);margin-top:26px}
table{width:100%;border-collapse:collapse;text-align:right;margin-top:10px}th,td{padding:10px 5px;border-bottom:1px solid var(--line)}th{font-weight:500}
th:first-child{text-align:left}td{font-weight:650;font-size:19px}.scroll{overflow-x:auto}
.bar{display:grid;gap:14px;align-items:center;grid-template-columns:115px auto 55px;margin:14px 0;font-size:15px}
.bar div{background:var(--line);border-radius:4px;height:12px;overflow:hidden}.bar strong{text-align:right}.bar i{display:block;background:var(--cyan);height:100%}
a{color:var(--cyan)}footer{font-size:14px}details{margin-top:20px}summary{cursor:pointer;font-weight:650}code{overflow-wrap:anywhere}
@media(max-width:620px){.metrics{grid-template-columns:1fr}article{padding:14px}article b{font-size:25px}th,td{font-size:14px}.bar{gap:6px}main{margin:20px auto}}
@media print{:root{color-scheme:light;--ink:#172138;--bg:white;--panel:white;--muted:#364763;--line:#d7dde5;--cyan:#006777;--warn:#9a3a00}main{width:100%;margin:auto}section{break-inside:avoid}body{font-size:12px}a{color:#006777}}
</style></head>
<body><main><header><b>ZERO<span class="accent">VEYL</span></b><span>External evaluation &nbsp; / &nbsp; UCI PhiUSIIL</span></header>
<div class="label">Phase 4.8 · URL and domain rules · 10,000 addresses</div>
<h1>Warnings on ${count(m.tp)} of 5,000 phishing examples</h1>
<p>This historical sample gives equal weight to phishing and legitimate URLs. The detector received the address alone. No listed site was visited. Phishing lists, page content and registry lookups were excluded.</p>
<div class="metrics">
<article>Phishing recall<b class="warn">${rate(m.recall)}</b><small>${count(m.fn)} phishing cases missed</small></article>
<article>False positive rate<b>${rate(m.falsePositiveRate)}</b><small>${count(m.fp)} warnings on 5,000 legitimate URLs</small></article>
<article>Sample accuracy<b>${rate(m.accuracy)}</b><small>Always choosing Low Risk would score 50%</small></article>
</div>
${baseline ? `<section><h2>Same addresses, two versions</h2>
<div class="scroll"><table><thead><tr><th>Rules</th><th>Phishing warnings</th><th>Missed</th><th>False alarms</th></tr></thead>
<tbody>${row("4.7",[baseline.tp,baseline.fn,baseline.fp])}${row("4.8",[m.tp,m.fn,m.fp])}</tbody></table></div>
<p>Recall changed from <b>${rate(baseline.recall)}</b> to <b>${rate(m.recall)}</b>. Of ${count(m.tp - baseline.tp)} additional warnings on phishing examples, ${count(httpAdded)} came from unencrypted HTTP addresses with an account action.</p>
<p>The legitimate sample has no HTTP sign-ins. It cannot measure false alarms for that rule. An unencrypted connection is a security concern, even on a legitimate site.</p>
<p>This sample has been examined before. It measures changes on known cases. A fresh evaluation is still needed.</p></section>` : ""}
<section><h2>How the decisions break down</h2>
<div class="scroll"><table><thead><tr><th>UCI label</th><th>Warning</th><th>Low Risk</th><th>Total</th></tr></thead>
<tbody>${row("Phishing",[m.tp,m.fn,5000])}${row("Legitimate",[m.fp,m.tn,5000])}</tbody></table></div>
<p>Suspicious and High Risk count as warnings. ${count(m.unknown)} unknown cases were excluded from the rates. Precision was ${rate(m.precision)} across ${count(warnings)} warnings. The sample's class balance and small number of alerts limit what precision can tell us about everyday browsing.</p></section>
<section><h2>How many clues did the rules find?</h2>
<p>Each bar counts phishing examples by the number of findings after overlapping clues were combined.</p>
${bars}
<p>A lower threshold could flag more weak signals, but it cannot help cases with zero findings. Test additional evidence on a separate development set and monitor false alarms.</p></section>
<section><h2>What this sample can tell us</h2>
<p>All 5,000 legitimate URLs used HTTPS and had a root path without a query or fragment. Of the phishing examples, ${count(slices.HTTPS.tp + slices.HTTPS.fn)} also used HTTPS and ${count(slices["Root only"].tp + slices["Root only"].fn)} had only a root path. The legitimate group underrepresents ordinary account pages, deep links and development servers.</p>
<p>The result applies to this sample. Current browsing traffic, other datasets and the full extension can produce different results. The earlier 48 teaching cases were handpicked and use a different mix.</p>
<details><summary>Sampling and reproducibility</summary>
<p>The source contained ${count(a.benign + a.phishing)} rows. The filter removed ${count(a.invalid)} invalid or overlong entries, collapsed ${count(a.repeatedRows)} duplicate rows, discarded ${a.conflictingAddresses} conflicting normalized address and excluded ${count(a.demoOverlap)} addresses in groups shared with the 48 teaching cases.</p>
<p>Fixed SHA-256 ordering selected one representative per registrable domain or fallback host, then 5,000 per class from ${count(a.eligibleBenign)} legitimate and ${count(a.eligiblePhishing)} phishing representatives. Private suffixes are recognized. The procedure used no detector predictions. Group membership does not establish common ownership.</p>
<p>Protocol <code>zeroveyl-uci-v1</code> · CSV SHA-256 <code>${csvDigest}</code></p></details></section>
<footer>Source · A. Prasad and S. Chandra, <a rel="noreferrer" href="https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset">PhiUSIIL Phishing URL (Website)</a>, UCI Machine Learning Repository, 2024. <a rel="noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Zeroveyl filtered and sampled the data and computed these aggregate results.</footer>
</main></body></html>\n`;
}
