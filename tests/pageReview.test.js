import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pageCases } from "../scripts/evaluation/pageCases.js";
import { validatePages } from "../scripts/evaluation/pageValidation.js";
import { reviewPages } from "../scripts/evaluation/pageReview.js";
import { renderPageReview } from "../scripts/evaluation/pageReviewReport.js";

const report = reviewPages();
const issue = id => report.issues.find(row => row.id === id);
const pair = () => structuredClone(pageCases.filter(c => ["B06", "P06"].includes(c.id)));

test("every reviewed decision agrees with the Phase 6.8 validation run", () => {
    const baseline = validatePages();
    assert.deepEqual(report.metrics, baseline.after);
    assert.deepEqual(report.decisions, baseline.rows.map(({ id, label, after, partial, reasons }) =>
        ({ id, label, level: after, partial, types: reasons })));
});

test("the comparison joins full evidence across realms, independent of URL path and story", () => {
    assert.equal(report.uniqueInputs, 21);
    assert.equal(report.mixed.length, 8);
    const rows = pair();
    rows[0].story = "Another explanation";
    rows[1].url = "https://desk.test/other";
    const result = reviewPages(rows);
    assert.equal(result.uniqueInputs, 1);
    assert.deepEqual(result.mixed[0].benign, ["B06"]);
    assert.deepEqual(result.mixed[0].phishing, ["P06"]);
});

test("identical verdicts alone cannot merge different hosts, snapshots or address findings", () => {
    for (const changes of [{ url: "https://newsite.test/p/23" }, { settings: {} },
        { url: "https://desk.test/login" }]) {
        const rows = pair();
        Object.assign(rows[1], changes);
        const result = reviewPages(rows);
        assert.deepEqual(result.decisions.map(r => r.level), ["low", "low"]);
        assert.equal(result.mixed.length, 0);
    }
});

test("all misses have legitimate counterparts and each counterpart counts once", () => {
    assert.deepEqual(report.issues.filter(r => r.outcome === "miss").map(r => r.id), ["P01", "P02", "P06"]);
    assert.ok(["P01", "P02", "P06"].every(id => issue(id).matched));
    assert.deepEqual(report.mixed.find(g => g.phishing.includes("P01")).benign, ["B01", "B04", "B05", "B13"]);
    assert.deepEqual(report.warnMixedLow, { addedPhishing: 3, addedBenign: 6 });
    assert.equal(report.metrics.tp, 12);
    assert.equal(report.metrics.fp, 5);
});

test("exposure-only cases stay distinct from pressure cases", () => {
    assert.equal(report.issues.filter(r => r.outcome === "falseAlarm").length, 5);
    for (const id of ["B09", "B10", "B15"]) assert.equal(issue(id).category, "exposure");
    for (const id of ["B08", "B16"]) assert.equal(issue(id).category, "pressure");
});

test("partial warnings and unresolved cases are distinct", () => {
    assert.deepEqual(report.issues.filter(r => r.outcome === "unknown").map(r => r.id), ["B11", "B12", "P11"]);
    assert.equal(issue("P16"), undefined);
    assert.equal(report.decisions.find(r => r.id === "P16").partial, true);
    const rows = pair();
    for (const row of rows) row.settings = { unowned: true };
    const result = reviewPages(rows);
    assert.equal(result.metrics.unknown, 2);
    assert.deepEqual(result.warnMixedLow, { addedPhishing: 0, addedBenign: 0 });
});

test("duplicate IDs, duplicate addresses and non-test hosts are rejected", () => {
    const rows = pair();
    assert.throws(() => reviewPages([rows[0], { ...rows[1], id: rows[0].id }]), /case ID/);
    assert.throws(() => reviewPages([rows[0], { ...rows[1], url: rows[0].url }]), /address/);
    assert.throws(() => reviewPages([rows[0], { ...rows[1], url: "https://example.org/" }]), /reserved/);
});

test("the review is reproducible and excludes source text, addresses and active content", () => {
    assert.deepEqual(reviewPages(), report);
    const html = renderPageReview(report);
    assert.doesNotMatch(html + JSON.stringify(report), /https?:\/\/|desk\.test|partner\.test|Act now or your account|Sign in to GitHub/i);
    assert.doesNotMatch(html, /<script|<img|<iframe|<link|\bsrc=|\bhref=/i);
    assert.match(html, /default-src 'none'/);
    assert.equal((html.match(/<th scope="row">/g) ?? []).length, 8);
    const copy = structuredClone(report);
    copy.mixed[0].evidence = "<img>";
    assert.match(renderPageReview(copy), /&lt;img&gt;/);
});

test("the CLI refuses external input and does not echo arguments", () => {
    const run = spawnSync(process.execPath, [
        fileURLToPath(new URL("../scripts/reviewPage.js", import.meta.url)), "private-file.csv"
    ], { encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /accepts no arguments/);
    assert.doesNotMatch(run.stderr + run.stdout, /private-file/);
});
