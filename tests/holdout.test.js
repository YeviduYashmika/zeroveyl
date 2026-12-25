import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { controls } from "../scripts/evaluation/controls.js";
import { assessControls, assessHoldout, splitRanks, validateHoldout } from "../scripts/evaluation/holdout.js";
import { renderHoldout } from "../scripts/evaluation/holdoutReport.js";

const benign = url => ({ label: "benign", url });
const phishing = url => ({ label: "phishing", url });
const ranked = [
    benign("https://green.test/"), phishing("https://orange.test/"),
    benign("https://violet.test/"), phishing("https://blue.test/")
];

test("holdout takes later ranks separately per class", () => {
    assert.deepEqual(splitRanks(ranked, 1, 1), ranked.slice(2));
    assert.throws(() => splitRanks(ranked.slice(1), 1, 1), /Incomplete/);
});

test("holdout rejects cross-label overlap even through subdomains and paths", () => {
    const rows = [...ranked.slice(0, 3), phishing("http://sub.green.test/login")];
    assert.throws(() => splitRanks(rows, 1, 1), /repeated domain/);
});

test("holdout counts one reason per warning and separates the scheme experiment", () => {
    const rows = [phishing("http://clubhouse.test/login"), phishing("https://paypal.town.test/verify"),
        phishing("https://r2m3t4.test/login"), phishing("https://ordinary.test/"),
        benign("http://group.test/signin"), benign("https://group.test/signin")];
    const r = assessHoldout(rows);
    assert.deepEqual(r.reasons.phishing, { transport: 1, brand: 1, shape: 1, other: 0 });
    assert.deepEqual(r.added.phishing, r.reasons.phishing);
    assert.deepEqual(r.changedToLow, { phishing: 1, benign: 1 });
    assert.equal(r.metrics.total, rows.length);
    assert.equal(r.metrics.tp, 3);
    assert.equal(r.metrics.fp, 1);
    assert.equal(r.noFindings.phishing, 1);
    assert.equal(r.http.total + r.https.total, rows.length);
});

test("old warnings are excluded from the new warning count", () => {
    const r = assessHoldout([phishing("http://192.0.2.88:8080/"), benign("https://plain.test/")]);
    assert.equal(r.metrics.tp, 1);
    assert.equal(r.baseline.tp, 1);
    assert.equal(r.reasons.phishing.other, 1);
    assert.equal(r.added.phishing.other, 0);
    assert.equal(r.http.falsePositiveRate, null);
});

test("fictional accounts differ only by scheme and never enter the UCI totals", () => {
    assert.deepEqual(controls[0][1].map(url => url.replace("https:", "http:")), controls[1][1]);
    const groups = assessControls();
    assert.equal(groups.length, 8);
    assert.equal(groups[0].fp, 0);
    assert.equal(groups[1].reasons.transport, 8);
    for (const group of groups) {
        assert.equal(group.total, 8);
        assert.equal(group.unknown, 0);
        assert.equal(Object.values(group.reasons).reduce((a, b) => a + b), group.fp);
    }
    assert.equal(assessHoldout(ranked).metrics.total, 4);
});

test("aggregate outputs omit input URLs and render escaped, script-free HTML", () => {
    const report = { ...assessHoldout(ranked), controls: assessControls(), firstRank: 1,
        lastRank: 2, priorGroups: 0, csvDigest: "<fake>", ruleDigest: "x", sampleDigest: "y" };
    const html = renderHoldout(report);
    assert.doesNotMatch(JSON.stringify(report) + html, /\.test\b|<script|NaN|Infinity/);
    assert.doesNotMatch(html, /<fake>/);
    assert.match(html, /&lt;fake&gt;/);
    assert.match(html, /default-src 'none'/);
    assert.match(html, /0 of 2 phishing/);
});

test("unexpected CSV bytes fail before selection", () => {
    assert.throws(() => validateHoldout(Buffer.from("changed")), /Unexpected CSV/);
});

test("CLI fails closed without displaying the supplied path", () => {
    const cli = fileURLToPath(new URL("../scripts/validateHoldout.js", import.meta.url));
    const result = spawnSync(process.execPath, [cli, "missing-private-path.csv"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Validation stopped/);
    assert.doesNotMatch(result.stderr + result.stdout, /missing-private-path/);
});
