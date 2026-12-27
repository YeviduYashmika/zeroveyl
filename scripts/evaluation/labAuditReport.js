const esc = x => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const ms = x => Number(x).toFixed(2) + " ms";
const mib = x => (x / 1048576).toFixed(2) + " MiB";
const kib = x => (x / 1024).toFixed(1) + " KiB";
const score = group => Object.values(group).filter(Boolean).length + " / " + Object.keys(group).length;
const ok = group => Object.values(group).every(Boolean);

function checks(heading, group) {
    return `<section><div class="line"><h2>${esc(heading)}</h2><strong>${score(group)}</strong></div>
    ${Object.entries(group).map(([text, pass]) => `<div class="check"><div>${esc(text)}</div>
    <b class="${pass ? "cool" : "warm"}">${pass ? "Pass" : "Review"}</b></div>`).join("")}</section>`;
}

const css = `
:root{color-scheme:dark;--bg:#081120;--ink:#eff6ff;--sub:#b5c8df;--line:#30445d;--cyan:#60e3ed;--amber:#ffbc83;--panel:#111f34}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(1010px,92%);margin:28px auto 50px}header,.line,.check{display:flex;align-items:center;justify-content:space-between;gap:12px}
header,.line{flex-wrap:wrap}header{padding-bottom:18px;border-bottom:1px solid var(--line);font-size:14px;color:var(--sub)}
header b{letter-spacing:.12em;font-size:20px;color:var(--ink)}
.tag,.cool,span{color:var(--cyan)}.warm{color:var(--amber)}
.tag,.check b{font:700 13px/1.45 ui-monospace,monospace;letter-spacing:.07em;text-transform:uppercase}
.tag{margin:26px 0 10px}h1,h2,p{margin:0}h1{font-size:clamp(31px,5vw,47px);line-height:1.13;letter-spacing:-.04em}
h2{font-size:23px;letter-spacing:-.022em}p,small,footer{color:var(--sub)}p{margin:9px 0 13px;max-width:91ch}small,footer{font-size:14px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0 24px}
article{border:1px solid var(--line);background:var(--panel);border-radius:14px;padding:18px;break-inside:avoid}
article strong{display:block;font-size:30px;letter-spacing:-.03em;margin:3px 0}
section,footer{margin-top:26px;padding-top:20px;border-top:1px solid var(--line)}.check{border-bottom:1px solid var(--line);padding:11px 0;font-size:15px}
.check:last-child{border-bottom:none}.track{height:12px;background:var(--line);border-radius:5px;overflow:hidden;margin:8px 0 2px}
.track i{height:100%;display:block;background:var(--cyan)}.track i.base{background:#98afd0}
.sample{margin:18px 0}.line strong{font-size:20px}.note{padding:12px 16px;background:var(--panel);border-left:3px solid var(--amber)}
@media(max-width:720px){.cards{grid-template-columns:1fr}article{padding:14px}article strong{font-size:25px}}
@media print{:root{color-scheme:light;--bg:white;--panel:white;--ink:#132236;--sub:#354357;--cyan:#007282;--amber:#993d00;--line:#c8d1db}main{width:100%;margin:0}body,.check{font-size:12px}section{break-inside:avoid}}
`;

export function renderLabAudit({ node, platform, arch, build, workload: w, privacy, reliability }) {
    const pass = ok(privacy) && ok(reliability);
    const max = Math.max(w.independent.medianMs, w.shared.medianMs, 0.000001);
    const bar = (label, stats, cls) => `<div class="sample"><div class="line"><b>${esc(label)}</b>
        <strong>${ms(stats.medianMs)}</strong></div>
        <div class="track" aria-hidden="true"><i class="${cls}" style="width:${100 * stats.medianMs / max}%"></i></div>
        <small>Range ${ms(stats.minMs)} to ${ms(stats.maxMs)}</small></div>`;
    const card = (name, value, detail, tone = "") => `<article>${esc(name)}
        <strong class="${tone}">${esc(value)}</strong><small>${esc(detail)}</small></article>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Zeroveyl · Lab audit</title><style>${css}</style></head><body><main>
<header><b>ZERO<span>VEYL</span></b>Phase 5.8 &nbsp; / &nbsp; Offline lab audit</header>
<div class="tag">Privacy, performance and reliability</div>
<h1>${pass ? "All lab checks passed" : "Some checks need review"}</h1>
<p>The dashboard evaluates ${Number(w.cases)} fictional cases. Within each refresh, cases that share a page address
and list setting reuse one lookup. Each form, recipient and request still receives its own assessment.</p>
<div class="cards">${card("Privacy", score(privacy), "Local probes and build checks", ok(privacy) ? "cool" : "warm")}
${card("Reliability", score(reliability), "Consistency and failure handling", ok(reliability) ? "cool" : "warm")}
${card("Address checks", [...new Set(w.lookups)].map(Number).join(", "), "Per refresh, down from " + Number(w.cases) + " independent checks")}</div>
<section><h2>Time to evaluate the whole dashboard</h2>
<p>Median elapsed time across ${Number(w.rounds)} paired runs in Node.js. One warm-up per approach preceded the measurements.
The order alternated. Each bar uses the same time scale.</p>
${bar("Independent checks",w.independent,"base")}${bar("Shared checks",w.shared,"")}
<p class="note">For ${Number(w.single.samples)} individual assessments run one at a time, the median was
<b>${ms(w.single.medianMs)}</b> and the 95th percentile was <b>${ms(w.single.p95Ms)}</b>.
These timings exclude browser rendering and do not measure the extension popup.</p></section>
<section><h2>Memory and build size</h2>
<div class="cards">${card("JavaScript heap before",mib(w.before),"After warm-up and garbage collection")}
${card("JavaScript heap after",mib(w.after),"After both variants and garbage collection")}
${card("Peak resident memory",mib(w.peakRssBytes),"Entire Node process through the timed runs")}</div>
<p>The extension files total <b>${kib(build.extensionBytes)}</b>. The four Phase 5 lab bundles total
<b>${kib(build.labBytes)}</b> separately. The dashboard ran up to ${Number(w.maxConcurrent)} case assessments concurrently.</p>
<p>Heap snapshots include runtime overhead and retained results. A single difference cannot establish a memory leak.</p></section>
${checks("Privacy checks",privacy)}${checks("Reliability checks",reliability)}
<footer>Node ${esc(node)} · ${esc(platform)} / ${esc(arch)} · Zeroveyl ${esc(build.version)}
<p>The checks cover the four Phase 5 labs, selected browser APIs and the extension manifest.
They do not inspect live browsing, test the optional registry service or certify all possible data flows.
Timings depend on the computer and workload.</p></footer>
</main></body></html>\n`;
}
