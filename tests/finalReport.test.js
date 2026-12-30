import test from "node:test";
import assert from "node:assert/strict";
import { checked, render } from "../scripts/evaluation/finalReport.js";
import { comparePages } from "../scripts/evaluation/pageValidation.js";

const pages = comparePages([
    { label: "phishing", before: "low", after: "high" },
    { label: "benign", before: "low", after: "unknown" }
]);
const report = { pages, correlation: [], timing: {}, version: "demo", generated: "fixture" };

test("audit requires all expected checks to pass", () => {
    assert.equal(checked({ a: true, b: true }, 2), 2);
    for (const group of [{}, { a: true }, { a: true, b: false }, { a: true, b: "true" }]) {
        assert.throws(() => checked(group, 2), /incomplete/);
    }
});
test("omitting the CSV clearly skips UCI and keeps unknowns separate", () => {
    const html = render(report);
    assert.match(html, /UCI skipped/);
    assert.match(html, /0 phishing and 1 legitimate/);
    assert.match(html, /Unavailable/);
    assert.doesNotMatch(html, /5,000|NaN|Infinity/);
});
test("full comparison renders aggregate totals and escapes metadata", () => {
    const metrics = { ...pages.before, tp: 36, fn: 4964, recall: 0.0072 };
    const html = render({ ...report, version: "<script>", uci: {
        metrics, baseline: metrics, ruleBuild: "fixture", sampleDigest: "private-marker"
    } });
    assert.match(html, /36 of 5,000/);
    assert.match(html, /0\.72%/);
    assert.doesNotMatch(html, /<script>|private-marker|UCI skipped/);
});
