import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assessHybrid } from "../lab/hybridEvidence.js";
import { hybridCases } from "../scripts/evaluation/hybridCases.js";
import { checkCases, hybridLevel, validateHybrid } from "../scripts/evaluation/hybridValidation.js";
import { renderHybrid } from "../scripts/evaluation/hybridReport.js";

const result = await validateHybrid();
const { rows, metrics, controls } = result;
const matrix = m => [m.tp, m.fn, m.fp, m.tn, m.unknown];

test("the primary sample is balanced and contains 24 distinct settings", () => {
    assert.equal(rows.length, 24);
    assert.equal(rows.filter(row => row.label === "benign").length, 12);
    assert.equal(rows.filter(row => row.label === "phishing").length, 12);
    assert.equal(new Set(rows.map(row => row.path + "/" + row.prompt)).size, 24);
    assert.ok(rows.every(row => row.listStatus === "miss"));
});

test("invalid labels, duplicate settings and incomplete records fail validation", () => {
    const [first, next] = hybridCases;
    for (const patch of [{ label: "unknown" }, { id: next.id }, { story: "" },
        { prompt: next.prompt, path: next.path }, { path: "__proto__" }, { prompt: ["help"] }]) {
        assert.throws(() => checkCases([{ ...first, ...patch }, ...hybridCases.slice(1)]));
    }
    assert.throws(() => checkCases(hybridCases.filter(row => row.label === "benign")));
    assert.throws(() => checkCases([]));
});

test("only setting keys reach assessment and all four runs have the same order", async () => {
    const calls = [];
    const repeat = await validateHybrid((...args) => {
        calls.push(args);
        return assessHybrid(...args);
    });
    const expected = ["unrelated", "listed", "expired", "offline"].flatMap(mode =>
        hybridCases.map(c => [c.path, c.prompt, mode]));
    assert.deepEqual(calls, expected);
    assert.deepEqual(repeat, result);
});

test("URL and nonmatching list checks agree on the primary sample", () => {
    assert.deepEqual(matrix(metrics.url), [3, 9, 1, 11, 0]);
    assert.deepEqual(metrics.url, metrics.list);
});

test("Stop includes both detection and exposure warnings", () => {
    assert.deepEqual(matrix(metrics.stop), [10, 2, 4, 8, 0]);
    assert.equal(metrics.stop.precision, 10 / 14);
    assert.equal(metrics.stop.recall, 10 / 12);
    assert.equal(metrics.stop.falsePositiveRate, 4 / 12);
    assert.equal(metrics.stop.f1, 20 / 26);
    assert.deepEqual(rows.filter(r => r.decision === "transport").map(r => r.id), ["B10", "B11"]);
});

test("Review is scored as a separate policy on identical cases", () => {
    assert.deepEqual(matrix(metrics.broad), [11, 1, 8, 4, 0]);
    const extra = rows.filter(r => r.stop !== r.broad);
    assert.equal(extra.length, 5);
    assert.ok(extra.every(r => ["review", "code"].includes(r.decision)));
    assert.deepEqual(extra.filter(r => r.label === "phishing").map(r => r.id), ["P02"]);
});

test("incomplete stays unknown under either threshold and invalid codes fail", () => {
    assert.equal(hybridLevel("incomplete"), "unknown");
    assert.equal(hybridLevel("incomplete", true), "unknown");
    assert.throws(() => hybridLevel("constructor"));
    assert.throws(() => hybridLevel("new-verdict"));
});

test("a compromised ordinary-looking page is missed under both policies", () => {
    const row = rows.find(r => r.id === "P01");
    assert.deepEqual([row.url, row.list, row.stop, row.broad], Array(4).fill("low"));
});

test("the listed control is kept separate even when many sign-ins share a URL", () => {
    assert.equal(controls.length, 3);
    assert.equal(controls[0].matches, 13);
    assert.equal(controls[0].addedBenignStops, 7);
    assert.equal(controls[0].lostStops, 0);
    assert.equal(metrics.stop.total, 24);
});

test("list expiry and outage preserve stronger warnings and track incomplete outcomes", () => {
    for (const control of controls.slice(1)) {
        assert.equal(control.lostStops, 0);
        assert.equal(control.listUnknown, 20);
        assert.equal(control.stopUnknown, 7);
        assert.equal(control.matches, 0);
    }
});

test("an unexpected list failure aborts the run instead of shifting denominators", async () => {
    await assert.rejects(validateHybrid(async (...args) => ({
        ...await assessHybrid(...args), listStatus: "unavailable"
    })), /Unexpected list/);
});

test("standalone report escapes text and shows errors without loading resources", () => {
    const copy = structuredClone(result);
    copy.rows[0].story = "<script>test&</script>";
    const html = renderHybrid(copy);
    assert.match(html, /&lt;script&gt;test&amp;&lt;\/script&gt;/);
    assert.match(html, /default-src 'none'/);
    assert.doesNotMatch(html, /<(script|form|iframe|img|link|input)\b|https?:\/\//i);
    assert.match(html, /Review the 6 mismatches/);
    assert.match(html, /P01 · Missed/);
    assert.match(html, /B11 · False alarm/);
    assert.match(html, /83\.3%/);
    assert.doesNotMatch(html, /undefined|NaN|Infinity/);
});

test("the label catalog imports no detection code and reports contain no raw URLs", () => {
    const source = readFileSync(new URL("../scripts/evaluation/hybridCases.js", import.meta.url), "utf8");
    assert.doesNotMatch(source, /^\s*import\b/m);
    assert.doesNotMatch(JSON.stringify(result), /https?:\/\/|\.test\b/);
});
