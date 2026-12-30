import { mkdir, writeFile } from "node:fs/promises";
import prior from "./evaluation/baseline75.json" with { type: "json" };
import baseline from "./evaluation/baseline73.json" with { type: "json" };
import { evaluate, compare, counts } from "./evaluation/correlation.js";

globalThis.fetch = () => { throw new Error("Offline evaluation only"); };
const rows = compare(evaluate(), prior);
compare(rows, baseline);
for (const row of rows) row.original = baseline[row.id];
const changed = rows.filter(r => r.previous !== r.level);
const summary = { original: counts(rows, "original"), previous: counts(rows, "previous"), current: counts(rows, "level") };
const table = (headers, data) => '<table><thead><tr>' +
    headers.map(h => '<th>' + h + '</th>').join("") + '</tr></thead><tbody>' +
    data.map(cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join("") + '</tr>').join("") +
    '</tbody></table>';
const report = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Zeroveyl | Evidence comparison</title>
<style>body{background:#091221;color:#eff7ff;font:16px/1.6 system-ui;margin:4% auto;padding:0 4%;max-width:980px}
b,th{color:#65e1db}h1{line-height:1.1;font-size:clamp(32px,5vw,54px)}p{max-width:75ch;color:#bdcde1}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:10px;border-bottom:1px solid #29405b}
section{overflow:auto}mark{background:#462f25;color:#ffc28c;padding:3px}h2{margin-top:36px}</style>
<body><b>ZEROVEYL &nbsp; / &nbsp; 8.1 &nbsp; / &nbsp; OFFLINE VALIDATION</b>
<h1>${changed.length} verdict changes across ${rows.length} simulations</h1>
<p>Compare the frozen 7.5 verdicts with the installed rules. Warnings include Suspicious and High Risk.
A stronger warning on an already flagged case adds no detection. Unknown stays separate.</p>
<section>${table(["Rules","Assumed intent","Cases","Warnings","High Risk","Low Risk","Unknown"],
Object.entries(summary).flatMap(([k,groups]) => groups.map(g => [k === "original" ? "7.3" : k === "previous" ? "7.5" : "Current", ...Object.values(g)])))}</section>
<h2>What changed?</h2>
<p>${changed.filter(r => r.intent === "legitimate" && r.previous === "high" && r.level === "suspicious").length} assumed legitimate cases moved from High Risk to Suspicious.
The same change affected ${changed.filter(r => r.intent === "phishing" && r.previous === "high" && r.level === "suspicious").length} simulated phishing cases.
The headline compares 7.5 with current rules.
A different host could be an authorized login provider. The detector cannot verify that agreement.</p>
<p>A and B use typo-like names. C and D use ordinary names. Each group repeats eight conditions.
Intent is fictional. These cases informed tuning. These paired stress tests cannot estimate real-world accuracy or describe any real site.</p>
<section>${table(["ID","Scenario","Intent","7.3","7.5","Current","Check"], rows.map(r =>
[r.id,r.scenario,r.intent,r.original,r.previous,r.level === r.previous ? r.level : "<mark>"+r.level+"</mark>",r.partial?"Partial":"Complete"]))}</section></body></html>`;
await mkdir("reports", { recursive: true });
await writeFile("reports/correlation.json", JSON.stringify({ summary, rows }, null, 2) + "\n");
await writeFile("reports/correlation.html", report);
console.table(summary.current);
console.log(changed.length, "verdict changes. Open reports/correlation.html");
