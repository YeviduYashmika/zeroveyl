import test from "node:test";
import assert from "node:assert/strict";
import { validateRows, evaluateRows, summarize, timing } from "../scripts/evaluation/metrics.js";
import { minimalPermissions } from "../scripts/evaluation/benchmark.js";
import { scenarios } from "../scripts/evaluation/cases.js";
import { percent, htmlReport } from "../scripts/evaluation/report.js";

const benign = level => ({ label: "benign", level });
const phishing = level => ({ label: "phishing", level });
const rows = [
    { label: "benign", url: "https://example.org/secret-path?q=token-private", group: "hidden-group" },
    { label: "phishing", url: "https://paypal.com.example.org/", group: "hidden-group" }
];

test("Warnings count both suspicious and high, with independent denominators", () => {
    const m = summarize([phishing("high"), phishing("suspicious"), phishing("low"),
        benign("low"), benign("low"), benign("low"), benign("suspicious"), benign("high")]);
    assert.deepEqual([m.tp, m.fn, m.tn, m.fp], [2, 1, 3, 2]);
    assert.equal(m.accuracy, 5 / 8);
    assert.equal(m.precision, 2 / 4);
    assert.equal(m.recall, 2 / 3);
    assert.equal(m.falsePositiveRate, 2 / 5);
    assert.equal(m.falseNegativeRate, 1 / 3);
    assert.equal(m.f1, 4 / 7);
});

test("Unknown results affect coverage without becoming low risk or warnings", () => {
    const m = summarize([phishing("unknown"), benign("unknown"), benign("low")]);
    assert.equal(m.coverage, 1 / 3);
    assert.equal(m.unknown, 2);
    assert.equal(m.classified, 1);
    assert.equal(m.fn + m.fp + m.tp, 0);
});

test("Missing denominators stay undefined instead of reporting perfect performance", () => {
    const m = summarize([phishing("unknown")]);
    for (const key of ["precision", "recall", "accuracy", "f1", "falsePositiveRate", "falseNegativeRate"]) {
        assert.equal(m[key], null);
        assert.equal(percent(m[key]), "N/A");
    }
    assert.equal(percent(0), "0.0%");
});

test("Reject unknown labels and unexpected verdicts in metric calculations", () => {
    assert.throws(() => summarize([{ label: "bad", level: "high" }]));
    assert.throws(() => summarize([benign("clear")]));
});

test("A labeled sample needs both classes and valid web addresses", () => {
    for (const input of [[], null, [rows[0]], [rows[1]], new Array(10_001)]) {
        assert.throws(() => validateRows(input));
    }
    for (const invalid of ["file:///tmp", "https://", null, "https://exa mple.test",
        "https://example.org/\n", "https://example.net/" + "a".repeat(4096)]) {
        assert.throws(() => validateRows([...rows, { label: "benign", url: invalid }]));
    }
});

test("Normalized duplicates are rejected even with conflicting labels", () => {
    assert.throws(() => validateRows([...rows,
        { label: "benign", url: "https://PAYPAL.COM.EXAMPLE.ORG:443" }]), /repeated/);
});

test("The fixed benchmark is balanced and its rows reconcile with the summary", () => {
    assert.equal(scenarios.length, 48);
    assert.equal(scenarios.filter(row => row.label === "phishing").length, 24);
    const { metrics, review, groups } = evaluateRows(scenarios, true);
    assert.equal(groups.length, 8);
    assert.equal(metrics.total, metrics.tp + metrics.tn + metrics.fp + metrics.fn + metrics.unknown);
    assert.equal(review.length, metrics.fp + metrics.fn + metrics.unknown);
    for (const name of ["total", "tp", "tn", "fp", "fn", "unknown"]) {
        assert.equal(groups.reduce((sum, group) => sum + group[name], 0), metrics[name]);
    }
});

test("The evaluation uses actual local verdicts without trusting dataset predictions", () => {
    const result = evaluateRows(rows.map(row => ({ ...row, level: "low" })));
    assert.equal(result.metrics.tp, 1);
    assert.equal(result.metrics.tn, 1);
    assert.deepEqual(Object.keys(result), ["metrics"]);
});

test("Nearest-rank timings use the 95th observation out of 100 sorted samples", () => {
    const list = Array.from({ length: 100 }, (_, i) => 100 - i);
    assert.deepEqual(timing(list), { samples: 100, medianMs: 50, p95Ms: 95 });
    assert.equal(list[0], 100);
    for (const invalid of [[], [NaN], [-1], [Infinity]]) assert.throws(() => timing(invalid));
});

test("A broader manifest causes the permission check to fail", () => {
    const manifest = { permissions: ["activeTab", "scripting"] };
    assert.ok(minimalPermissions(manifest));
    for (const change of [{ host_permissions: ["https://example.org/*"] },
        { permissions: ["activeTab", "scripting", "tabs"] }, { optional_permissions: ["storage"] },
        { optional_host_permissions: ["<all_urls>"] }, { content_scripts: [{}] },
        { background: { service_worker: "worker.js" } }]) {
        assert.equal(minimalPermissions({ ...manifest, ...change }), false);
    }
});

test("Reports omit private inputs, escape text and load no scripts or remote resources", () => {
    const t = timing([1, 2]);
    const report = {
        ...evaluateRows(rows), demo: false, version: "test", time: new Date().toISOString(),
        node: process.version, platform: "<script>", arch: "x64",
        workload: { rules: t, combined: t, importMs: 1, cacheBytes: 1, distBytes: 1, heapDelta: 0 },
        checks: { check: true }
    };
    const html = htmlReport(report);
    assert.doesNotMatch(JSON.stringify(report) + html, /example\.org|secret-path|token-private|hidden-group/);
    assert.doesNotMatch(html, /<script|<iframe|src=|href=|url\(/i);
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /default-src 'none'/);
    assert.doesNotMatch(html, /Review individual cases/);
});
