import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pageCases } from "../scripts/evaluation/pageCases.js";
import { prepareProbe } from "../scripts/evaluation/pageProbe.js";
import { validatePages, comparePages } from "../scripts/evaluation/pageValidation.js";
import { renderPageReport } from "../scripts/evaluation/pageReport.js";

const report = validatePages();
const row = id => report.rows.find(r => r.id === id);

test("the comparison contains one result per distinct reserved address", () => {
    assert.equal(report.rows.length, 32);
    assert.equal(new Set(pageCases.map(c => c.id)).size, 32);
    assert.equal(new Set(pageCases.map(c => new URL(c.url).href)).size, 32);
    for (const { id, url, settings, story } of pageCases) {
        assert.equal(row(id).story, story);
        assert.ok(new URL(url).hostname.endsWith(".test"));
        assert.ok(new URL(settings.action ?? "/session", url).hostname.endsWith(".test"));
    }
    assert.equal(report.phishing.total, 16);
    assert.equal(report.benign.total, 16);
});

test("the offline probe rejects live page addresses and URL secrets", () => {
    for (const url of ["https://example.com/", "https://desk.test.example.org/", "file:///doc",
        "https://a:b@desk.test/", "https://desk.test/?private=1", "https://desk.test/#private"]) {
        assert.throws(() => prepareProbe(url, {}), /reserved/);
    }
});

test("the real inspector resolves default, external and unavailable destinations", () => {
    const run = settings => prepareProbe("https://desk.test/", settings)().passwords;
    assert.equal(run({}).routes[0].relation, "origin");
    assert.equal(run({ action: "https://id.partner.test/session" }).routes[0].relation, "other");
    assert.equal(run({ unreadable: true }).routes[0], "unknown");
    assert.equal(run({ unowned: true }).unowned, 1);
    assert.equal(run({ password: false, code: true }).signals.code, true);
    assert.equal(run({ password: false, heading: "Enter your card PIN." }).signals.pin, false);
});

test("the paired counts distinguish new alerts from promotions and unresolved cases", () => {
    const counts = m => [m.tp, m.fn, m.fp, m.tn, m.unknown];
    assert.deepEqual(counts(report.before), [2, 14, 1, 15, 0]);
    assert.deepEqual(counts(report.after), [12, 3, 5, 9, 3]);
    assert.deepEqual(report.phishing, { total: 16, added: 10, lost: 0, raised: 1, unknown: 1, partial: 2 });
    assert.deepEqual(report.benign, { total: 16, added: 4, lost: 0, raised: 0, unknown: 2, partial: 2 });
    assert.equal(report.after.recall, 12 / 15);
    assert.equal(report.after.falsePositiveRate, 5 / 14);
    assert.equal(report.after.coverage, 29 / 32);
});

test("a lost warning cannot disappear behind an unrelated new warning", () => {
    const { phishing, benign } = comparePages([
        { label: "phishing", before: "suspicious", after: "unknown", partial: true },
        { label: "phishing", before: "low", after: "high" },
        { label: "benign", before: "high", after: "low" }
    ]);
    assert.equal(phishing.added, 1);
    assert.equal(phishing.lost, 1);
    assert.equal(phishing.unknown, 1);
    assert.equal(benign.lost, 1);
    assert.throws(() => comparePages([{ label: "benign", before: "low", after: "clear" }]), /Invalid level/);
});

test("different labels cannot alter identical visible evidence", () => {
    for (const [legit, fake] of [["B01", "P01"], ["B02", "P02"], ["B06", "P06"], ["B08", "P05"],
        ["B09", "P09"], ["B10", "P10"], ["B15", "P15"], ["B16", "P14"]]) {
        const a = row(legit), b = row(fake);
        assert.deepEqual(pageCases.find(c => c.id === legit).settings, pageCases.find(c => c.id === fake).settings);
        assert.notEqual(a.label, b.label);
        assert.equal(a.after, b.after);
        assert.deepEqual(a.reasons, b.reasons);
    }
    assert.equal(row("P06").after, "low");
    assert.equal(row("B08").after, "high");
});

test("an incomplete check can still support a warning", () => {
    assert.equal(row("P11").after, "unknown");
    assert.equal(row("P16").partial, true);
    assert.equal(row("P16").after, "high");
    assert.deepEqual(row("P16").reasons, ["PAGE_SECRET"]);
    assert.equal(row("P13").before, "suspicious");
    assert.equal(row("P13").after, "high");
});

test("each timing distribution excludes the warm-up and includes all measured cases", () => {
    assert.deepEqual(Object.keys(report.performanceMs), ["address", "page", "total"]);
    for (const values of Object.values(report.performanceMs)) {
        assert.equal(values.samples, 640);
        assert.ok(Number.isFinite(values.medianMs) && values.medianMs >= 0);
        assert.ok(Number.isFinite(values.p95Ms) && values.p95Ms >= values.medianMs);
        assert.ok(report.performanceMs.total.p95Ms >= values.p95Ms);
    }
});

test("the two report formats keep addresses, raw headings and browser data out", () => {
    const html = renderPageReport({ ...report, environment: "Node test" });
    assert.match(html, /default-src 'none'/);
    assert.equal((html.match(/<details>/g) ?? []).length, 2);
    assert.equal((html.match(/<th scope="row">[BP]\d\d</g) ?? []).length, 32);
    assert.equal((html.match(/<meter /g) ?? []).length, 4);
    assert.doesNotMatch(html, /<script|<iframe|<link|<img|\bhref=|\bsrc=/i);
    assert.doesNotMatch(html + JSON.stringify(report), /https?:\/\/|desk\.test|partner\.test|Enter your card PIN\.|Sign in to GitHub/i);
    for (const item of report.rows) {
        assert.deepEqual(Object.keys(item), ["id", "label", "story", "before", "after", "partial", "reasons"]);
    }
});

test("report text cannot introduce HTML", () => {
    const copy = structuredClone(report);
    copy.environment = copy.rows[0].story = copy.rows[1].id = "<script>alert(1)</script>";
    const html = renderPageReport(copy);
    assert.doesNotMatch(html, /<script/i);
    assert.equal((html.match(/&lt;script&gt;/g) ?? []).length, 3);
});

test("the validation command rejects input files without echoing arguments", () => {
    const result = spawnSync(process.execPath,
        [fileURLToPath(new URL("../scripts/validatePage.js", import.meta.url)), "private-file.csv"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /accepts no arguments/);
    assert.doesNotMatch(result.stderr + result.stdout, /private-file/);
});
