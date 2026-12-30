const esc = text => String(text).replace(/[&<>"']/g, ch =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const labels = { high: "High Risk", suspicious: "Suspicious", low: "Low Risk", unknown: "Unknown" };
const names = { exposure: "Password exposure", pressure: "Pressure", other: "Other clues" };

export function renderPageReview({ metrics, uniqueInputs, mixed, issues, warnMixedLow }) {
    const missed = issues.filter(i => i.outcome === "miss");
    const falseAlarms = issues.filter(i => i.outcome === "falseAlarm");
    const unknown = issues.filter(i => i.outcome === "unknown");
    const matched = missed.filter(i => i.matched).length;
    const exposure = falseAlarms.filter(i => i.category === "exposure").length;
    const { addedPhishing, addedBenign } = warnMixedLow;
    const card = (name, items, tone) => `<div class="card ${tone}"><h3>${name}</h3>
        <strong>${items.length}</strong><div class="ids">${items.map(i => esc(i.id)).join(" · ") || "None"}</div></div>`;
    const comparison = (name, n, total, tone) => `<div class="comparison ${tone}"><span>${name}</span>
        <div class="track" aria-hidden="true"><div style="width:${100*n/total}%"></div></div><b>${n} / ${total}</b></div>`;
    const p = metrics.tp + metrics.fn + unknown.filter(r => r.label === "phishing").length;
    const b = metrics.total - p;
    const issueList = items => items.map(item => `<li><b>${esc(item.id)}</b> ${esc(item.evidence)}
        <small>${item.category ? names[item.category] : item.label === "phishing" ? "Phishing" : "Legitimate"}</small></li>`).join("");
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Zeroveyl · Reviewing missed warnings</title>
<style>
:root{color-scheme:dark;--edge:#2a4054;--aqua:#69e6db;--amber:#ffbc83;--muted:#afc2d6;--purple:#c6baff}
*{box-sizing:border-box}
body{background:#091320;color:#eff7ff;margin:0;font:16px/1.55 "Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1040px;margin:auto;padding:clamp(18px,4vw,44px)}
header,.compare-head,.comparison,li{display:flex;align-items:center;gap:12px}
header,.compare-head{justify-content:space-between;flex-wrap:wrap}
header{padding-bottom:20px;color:var(--muted);border-bottom:1px solid var(--edge);font-size:14px}
.logo{font-size:20px;letter-spacing:1.7px;font-weight:800;color:white}
.logo span,.tag,.aqua{color:var(--aqua)}.amber{color:var(--amber)}.purple{color:var(--purple)}
.tag,.ids{font:600 13px/1.6 Consolas,monospace}.tag{letter-spacing:1.5px;text-transform:uppercase}
.tag{margin:28px 0 9px}
h1,h2,h3,p{margin:0}h1,h2{letter-spacing:-.035em;line-height:1.16}
h1{font-size:clamp(31px,5vw,50px);max-width:28ch}
h2{font-size:clamp(23px,3vw,31px);margin-bottom:14px}
p{max-width:82ch;color:var(--muted);margin:12px 0}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0}
.card,details{border:1px solid var(--edge);background:#112136;border-radius:14px;padding:18px}
.card h3{font-size:15px;color:#eff7ff}.card strong{font-size:36px}
.ids{font-size:12px;color:var(--muted)}
.compare-head{margin-top:20px}.comparison{font-size:14px;margin:8px 0}
.comparison span{flex:0 0 98px;color:var(--muted)}.comparison b{text-align:right;flex:0 0 58px}
.track{height:12px;border-radius:4px;overflow:hidden;flex:1;background:#293d53}.track div{height:100%;background:currentColor}
.note{border-left:3px solid var(--aqua);padding:14px 18px;background:#112438;margin-top:22px}
section,footer{margin-top:30px;border-top:1px solid var(--edge)}footer{padding-top:10px;font-size:14px}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:15px}
td,th{border-bottom:1px solid var(--edge);text-align:left;padding:12px 10px}
th{font-weight:600}thead th{color:var(--muted);font-size:13px}td{min-width:116px}
details{margin-top:12px;padding:0}summary{padding:15px 18px;font-weight:650;cursor:pointer}
summary::marker{color:var(--aqua)}ul{margin:0;padding:0 18px 14px}
li{padding:10px 0;border-top:1px solid var(--edge);font-size:14px}li b{color:var(--aqua)}
small{margin-left:auto;text-align:right;color:var(--muted)}
:focus-visible{outline:2px solid var(--aqua);outline-offset:-3px}
@media(max-width:710px){.cards{grid-template-columns:1fr;gap:8px}.card{padding:11px 16px}.card strong{float:right;font-size:24px;line-height:1}.card h3{display:inline}.ids{margin-top:4px}table{min-width:660px}}
</style></head><body><main>
<header><div class="logo">ZERO<span>VEYL</span></div><span>Phase 7.1 &nbsp; / &nbsp; Offline review</span></header>
<div class="tag">${metrics.total} fictional cases · Phase 6.8 baseline</div>
<h1>${matched} of ${missed.length} misses share evidence with legitimate cases</h1>
<p>The final rule saw ${uniqueInputs} distinct combinations of address results, hostnames and page details.
In ${mixed.length} groups, those inputs were identical across opposite labels. The examples are handpicked and cannot estimate real-world accuracy.</p>
<div class="cards">${card("Missed phishing", missed, "amber")}${card("False alarms", falseAlarms, "amber")}${card("Unresolved", unknown, "purple")}</div>
<h2>What if we warned on every shared Low Risk pattern?</h2>
<p>This exercise changes all cases in each matching group together. It leaves the extension untouched.</p>
<div class="compare-head"><b>Phishing cases flagged</b><b class="aqua">+${addedPhishing} caught</b></div>
${comparison("Current",metrics.tp,p,"")}${comparison("What if",metrics.tp + addedPhishing,p,"aqua")}
<div class="compare-head"><b>Legitimate cases flagged</b><b class="amber">+${addedBenign} false alarms</b></div>
${comparison("Current",metrics.fp,b,"")}${comparison("What if",metrics.fp + addedBenign,b,"amber")}
<div class="note">Each bar includes every case of its class. The ${unknown.length} Unknown decisions stay unresolved.
The comparison uses labels to select groups after the test, so it cannot serve as a live detection rule.</div>
<section><div class="tag">01 &nbsp; / &nbsp; Same inputs, different intent</div>
<h2>Which cases look alike?</h2>
<p>B06 and P06 both submit to another host over HTTPS. One service authorized the recipient.
The other did not. The inspector cannot infer that agreement from the form.</p>
<div class="scroll" role="region" tabindex="0" aria-label="Shared evidence">
<table><thead><tr><th>Observed pattern</th><th>Legitimate</th><th>Phishing</th><th>Current verdict</th></tr></thead>
<tbody>${mixed.map(g => `<tr><th scope="row">${esc(g.evidence)}</th><td>${esc(g.benign.join(", "))}</td>
<td>${esc(g.phishing.join(", "))}</td><td>${esc(labels[g.level])}</td></tr>`).join("")}</tbody></table></div></section>
<section><div class="tag">02 &nbsp; / &nbsp; Review priorities</div>
<h2>Keep the password warning visible</h2>
<p>${exposure} of ${falseAlarms.length} false alarms involved only password exposure. A real service can use HTTP or send
a password in a URL. That deserves a clear warning even when the service is legitimate.</p>
<details open><summary>False alarms (${falseAlarms.length})</summary><ul>${issueList(falseAlarms)}</ul></details>
<details><summary>Missed phishing (${missed.length})</summary><ul>${issueList(missed)}</ul></details>
<details><summary>Unresolved cases (${unknown.length})</summary><ul>${issueList(unknown)}</ul></details>
</section><footer><p>Computed locally with simulated documents, an empty phishing list and no domain-age lookup.
Suspicious and High Risk count as warnings. Grouping compares the inputs to the final rule.
Original page text, full URLs and fictional intent are excluded from the comparison.</p></footer>
</main></body></html>`;
}
