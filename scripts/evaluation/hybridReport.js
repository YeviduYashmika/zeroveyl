import { guidance } from "../../lab/hybridText.js";
import { paths, prompts } from "../../lab/hybridEvidence.js";
import { percent } from "./report.js";

const esc = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const num = n => Number(n);
const extra = (n, label) => num(n) + " more " + label + (n === 1 ? " case" : " cases");
const countRow = (label, values) => `<tr><th scope="row">${esc(label)}</th>` +
    values.map(n => `<td>${esc(n)}</td>`).join("") + "</tr>";
const table = (titles, rows) => `<div class="scroll"><table><thead><tr>${titles.map(t =>
    `<th scope="col">${esc(t)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;

function outcome(row) {
    if (row.stop === "unknown") return "Incomplete";
    if (row.label === "benign") return row.stop === "high" ? "False alarm" : "No stop";
    return row.stop === "high" ? "Caught" : "Missed";
}

function caseReview(row) {
    const [, title] = guidance[row.decision];
    return `<article class="case"><div class="split"><strong>${esc(row.id)} · ${esc(outcome(row))}</strong>
        <b>${esc(title)}</b></div><p>${esc(row.story)}</p>
        <small>${esc(paths[row.path][0])} · ${esc(prompts[row.prompt][0])} · Unrelated entry</small></article>`;
}

const css = `
:root{color-scheme:dark;--bg:#081120;--panel:#112038;--ink:#eff6ff;--soft:#b9cbe0;--line:#30445d;--cyan:#60e3ed;--amber:#ffbb83}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.52 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(1080px,92%);margin:28px auto 50px}
header,.split{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
header{padding-bottom:18px;border-bottom:1px solid var(--line);font-size:14px;color:var(--soft)}
header b{font-size:20px;letter-spacing:.11em;color:var(--ink)}
span,.tag,.cool{color:var(--cyan)}
.tag{font:700 13px/1.5 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;margin:25px 0 9px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(31px,5vw,48px);line-height:1.13;letter-spacing:-.04em}
h2{font-size:23px;letter-spacing:-.02em}p{margin:8px 0;max-width:92ch;color:var(--soft)}
small,footer{color:var(--soft);font-size:14px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:22px 0}
article,details{padding:18px;background:var(--panel);border:1px solid var(--line);border-radius:14px;break-inside:avoid}
.cards b{display:block;font-size:32px;letter-spacing:-.03em}
.warm,.case b{color:var(--amber)}
section,footer{border-top:1px solid var(--line);padding-top:22px;margin-top:26px}
.scroll{overflow-x:auto;margin:12px 0}
table{width:100%;border-collapse:collapse;text-align:right;font-size:15px}
td,th{border-bottom:1px solid var(--line);padding:10px 7px;white-space:nowrap}
th{color:var(--soft);font-weight:550}th:first-child{text-align:left}
.track{height:10px;display:flex;background:var(--line);border-radius:4px;overflow:hidden;margin:8px 0}
.track i{background:var(--cyan)}.track i.warm{background:var(--amber)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:15px 0}
.pair strong{font-size:15px}
.cases{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:13px 0}
.case{padding:14px 16px;font-size:15px}
summary{cursor:pointer;font-weight:650}details{margin-top:14px;padding:14px}
@media(max-width:720px){.cards,.cases,.pair{grid-template-columns:1fr}.cards b{font-size:26px}article{padding:13px}td,th{font-size:14px}}
@media print{:root{color-scheme:light;--bg:white;--panel:white;--ink:#132236;--soft:#354357;--cyan:#007282;--amber:#993d00;--line:#c8d1db}body{font-size:12px}main{width:100%;margin:0}td,th{font-size:11px;padding:6px 3px}tr,.pair{break-inside:avoid}h2{break-after:avoid}.scroll{overflow:visible}}
`;

export function renderHybrid(report) {
    const { metrics, rows, controls } = report;
    const m = metrics.stop, wide = metrics.broad;
    const positive = rows.filter(row => row.label === "phishing").length;
    const negative = rows.length - positive;
    const errors = rows.filter(row => ["Missed", "False alarm"].includes(outcome(row)));
    const stages = [["URL and domain", metrics.url], ["Add demo list", metrics.list],
        ["Hybrid · Stop", m], ["Hybrid · Stop or Review", wide]];
    const names = { listed: "Portal login", expired: "Expired list", offline: "Unavailable list" };
    const bar = (name, count, total, warm = false) => `<div><div class="split"><strong>${esc(name)}</strong>
        <b>${num(count)} / ${num(total)}</b></div><div class="track" aria-hidden="true">
        <i class="${warm ? "warm" : ""}" style="width:${total ? count * 100 / total : 0}%"></i></div></div>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Hybrid validation · Zeroveyl</title><style>${css}</style></head>
<body><main>
<header><b>ZERO<span>VEYL</span></b>Offline evaluation &nbsp; / &nbsp; Phase 5.7</header>
<div class="tag">Hybrid validation &nbsp; / &nbsp; ${num(rows.length)} fictional sign-ins</div>
<h1>Stop warnings on ${num(m.tp)} of ${num(positive)} phishing scenarios</h1>
<p>The same cases went through the address rules and the hybrid lab. The labels describe fictional intent.
These examples overlap with development tests and cannot estimate protection during real browsing.</p>
<div class="cards">
<article>Phishing recall<b class="cool">${percent(m.recall)}</b><small>${num(m.fn)} missed · ${num(m.unknown)} incomplete overall</small></article>
<article>False positive rate<b class="warm">${percent(m.falsePositiveRate)}</b><small>${num(m.fp)} stops on ${num(negative)} legitimate cases</small></article>
<article>Precision<b>${percent(m.precision)}</b><small>${num(m.tp)} phishing cases among ${num(m.tp + m.fp)} stops</small></article>
</div>
<section>
<h2>What changes if Review counts as a warning?</h2>
<p>Including Review flags ${extra(wide.tp - m.tp, "phishing")} and ${extra(wide.fp - m.fp, "legitimate")}.
Both comparisons use the same decisions. The lab’s advice stays the same.</p>
<div class="pair">
<article><h3>Phishing cases flagged</h3>
${bar("Stop",m.tp,positive)}${bar("Stop or Review",wide.tp,positive)}</article>
<article><h3>Legitimate cases flagged</h3>
${bar("Stop",m.fp,negative,true)}${bar("Stop or Review",wide.fp,negative,true)}</article>
</div>
${table(["Warning rule","Caught","Missed","False alarms","Correct negatives","Unknown","Recall","False positive rate"],
    stages.map(([name,v]) => countRow(name,[v.tp,v.fn,v.fp,v.tn,v.unknown,percent(v.recall),percent(v.falsePositiveRate)])))}
<p>Suspicious and High Risk count as address warnings. An unrelated demo entry gives every primary case a list miss.
The main hybrid comparison counts only Stop. Unknown outcomes stay outside rate denominators.</p>
<details><summary>Precision, F1, accuracy and coverage</summary>
${table(["Warning rule","Precision","F1","Accuracy","Coverage"],stages.map(([name,v]) =>
    countRow(name,[v.precision,v.f1,v.accuracy,v.coverage].map(percent))))}
<small>Precision is the share of warnings on phishing cases. Coverage is the share with a decision. N/A indicates a zero denominator. The balanced class mix affects precision and accuracy.</small></details>
</section>
<section><h2>Review the ${num(errors.length)} mismatches</h2>
<p>Each card shows the story behind a label and the guidance from the Stop comparison.
A real password exposure warning can still be a false alarm against a phishing label.</p>
<div class="cases">${errors.map(caseReview).join("")}</div>
<p>The form settings cannot reveal the operator’s intent. A compromised site can look ordinary.
A legitimate integration can also be missing from the fictional provider agreement.</p>
<details><summary>Inspect all ${num(rows.length)} labels and decisions</summary>
<p>To replay a case, choose its page, request and Unrelated entry in the hybrid lab.
B means benign and P means phishing. Only the settings reach the detector.</p>
${table(["ID","Page and form","Request","Guidance","Stop comparison"],rows.map(row => countRow(row.id,
    [paths[row.path][0],prompts[row.prompt][0],guidance[row.decision][1],outcome(row)])))}
${rows.map(row => `<p><b>${esc(row.id)}</b> · ${esc(row.story)}</p>`).join("")}</details>
</section>
<section><h2>What if the list changes?</h2>
<p>Each row repeats the same ${num(rows.length)} cases with a different list setting.
These reruns add no cases to the main comparison. The Portal login entry deliberately matches a shared
page address across several different stories.</p>
${table(["Demo list","Matches","Unknown with list","Incomplete hybrid","New benign stops","Lost stops"],
    controls.map(c => countRow(names[c.mode],[c.matches,c.listUnknown,c.stopUnknown,c.addedBenignStops,c.lostStops])))}
<p>A lost stop means a previous Stop became a different category. Expired and unavailable lists can leave a result incomplete
while stronger page warnings remain visible.</p></section>
<footer>${esc(report.protocol)} · Lab fixtures only. No sites visited, credentials collected or live extension decisions changed.
The scenarios reuse addresses and are not independent observations.</footer>
</main></body></html>\n`;
}
