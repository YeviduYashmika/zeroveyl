import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBatchAssessor, assessHybrid } from "../lab/hybridEvidence.js";
import { runDashboard } from "../lab/dashboardCases.js";
import { checkBundle, checkManifest, checkRecovery, checkRows, checkTemplate, probeForm,
    reservedFixtures, timeSummary } from "../scripts/evaluation/labAudit.js";
import { renderLabAudit } from "../scripts/evaluation/labAuditReport.js";

const independent = await runDashboard(assessHybrid);

test("the default dashboard preserves all independent decisions and explanations", async () => {
    const shared = await runDashboard();
    assert.ok(checkRows(shared));
    assert.deepEqual(shared, independent);
    assert.equal(shared.length, 192);
});

test("each refresh starts fresh and groups 192 cases into 20 address checks", async () => {
    let reads = 0;
    const run = () => runDashboard(createBatchAssessor(() => { reads++; }));
    assert.deepEqual(await run(), independent);
    assert.equal(reads, 20);
    assert.deepEqual(await run(), independent);
    assert.equal(reads, 40);
});

test("concurrent callers share the lookup but keep their own recipient, request and method", async () => {
    let reads = 0;
    const assess = createBatchAssessor(() => { reads++; });
    const routes = [["local", "normal"], ["outside", "normal"], ["local", "pin"], ["get", "normal"]];
    const reports = await Promise.all(routes.map(([p, q]) => assess(p, q, "unrelated")));
    assert.equal(reads, 1);
    assert.deepEqual(reports.map(r => r.decision), ["routine", "page-stop", "secret", "transport"]);
    reports[0].findings.length = 0;
    assert.ok(reports[1].findings.length > 0);
    assert.ok((await assess("local", "normal", "unrelated")).findings.length > 0);
});

test("different paths, schemes and list states cannot inherit an exact match", async () => {
    const assess = createBatchAssessor();
    const statuses = [];
    for (const [page, mode] of [["local", "listed"], ["other", "listed"], ["http", "listed"],
        ["local", "unrelated"], ["local", "expired"], ["local", "offline"]]) {
        statuses.push((await assess(page, "normal", mode)).listStatus);
    }
    assert.deepEqual(statuses, ["match", "miss", "miss", "miss", "expired", "unavailable"]);
});

test("invalid keys never start or pollute a lookup", async () => {
    let count = 0;
    const assess = createBatchAssessor(() => { count++; });
    for (const key of [null, "__proto__", "constructor", "https://example.test/", ["local"]]) {
        assert.deepEqual(await assess(key, "normal", "listed"), { decision: "incomplete" });
    }
    assert.equal(count, 0);
});

test("a failed case is isolated and a fresh run recovers", async () => {
    assert.ok(await checkRecovery(independent));
});

test("an unexpected outage, missing row or wrong order invalidates the audit", () => {
    assert.ok(checkRows(independent));
    assert.equal(checkRows(independent.slice(1)), false);
    assert.equal(checkRows([...independent].reverse()), false);
    const copy = structuredClone(independent);
    copy[0].report.listStatus = "unavailable";
    assert.equal(checkRows(copy), false);
    copy[0].report = null;
    assert.equal(checkRows(copy), false);
});

test("all Phase 5 templates meet the local-only policy", () => {
    for (const name of ["forms", "signals", "hybrid", "dashboard"]) {
        const html = readFileSync(new URL("../lab/" + name + ".html", import.meta.url), "utf8");
        assert.ok(checkTemplate(name, html));
        assert.equal(checkTemplate(name, html.replace("form-action 'none'", "form-action 'self'")), false);
        for (const extra of ['<input>', '<iframe>', '<script></script>', '<a href="//example.test">']) {
            assert.equal(checkTemplate(name, html + extra), false);
        }
    }
});

test("bundle marker checks flag selected network and storage references", () => {
    assert.ok(checkBundle("const result = 42"));
    for (const js of ["", "fetch()", "window.localStorage", "chrome.storage", "indexedDB.open()",
        "document.cookie", "navigator.sendBeacon()", "new WebSocket()"]) assert.equal(checkBundle(js), false);
});

test("permissions and extension access must stay narrow", () => {
    const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
    assert.ok(checkManifest(manifest));
    for (const change of [{ permissions: ["activeTab", "scripting", "tabs"] }, { host_permissions: ["<all_urls>"] },
        { background: {} }, { content_scripts: [{}] }, { externally_connectable: {} },
        { web_accessible_resources: [{}] }]) assert.equal(checkManifest({ ...manifest, ...change }), false);
});

test("form probe detects both value access and accidental marker disclosure", () => {
    assert.ok(reservedFixtures());
    assert.ok(probeForm());
    const good = { status: "no-warning", password: true };
    assert.equal(probeForm(form => { void form.values; return good; }), false);
    assert.equal(probeForm(form => ({ ...good, text: form.title })), false);
});

test("timings reject invalid samples and use nearest ranks", () => {
    const samples = Array.from({ length: 20 }, (_, i) => 20 - i);
    assert.deepEqual(timeSummary(samples), { samples: 20, medianMs: 10, p95Ms: 19, minMs: 1, maxMs: 20 });
    for (const bad of [[], [NaN], [-1], [Infinity]]) assert.throws(() => timeSummary(bad));
});

test("failed checks are visible and the local report escapes inserted text", () => {
    const stats = timeSummary([0, 1, 2]);
    const html = renderLabAudit({
        node: "24", platform: "win32", arch: "x64", build: { version: "test", extensionBytes: 12, labBytes: 23 },
        privacy: { "<script>bad</script>": false }, reliability: { example: true },
        workload: { single: stats, shared: stats, independent: stats, before: 1, after: 2,
            peakRssBytes: 3, maxConcurrent: 8, cases: 192, rounds: 7, lookups: [20] }
    });
    assert.match(html, /Some checks need review/);
    assert.match(html, /&lt;script&gt;bad/);
    assert.match(html, /default-src 'none'/);
    assert.doesNotMatch(html, /<(script|iframe|form|img|input|link)\b|https?:\/\/|NaN|undefined|Infinity/i);
});
