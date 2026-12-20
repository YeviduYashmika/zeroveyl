import test from "node:test";
import assert from "node:assert/strict";
import { decodeLine, evaluateCsv, selectSample } from "../scripts/evaluation/uci.js";
import { renderUci } from "../scripts/evaluation/uciReport.js";
import { summarize } from "../scripts/evaluation/metrics.js";

const benign = url => ({ url, label: "benign" });
const phishing = url => ({ url, label: "phishing" });
const simple = [benign("https://orchard.test/"), phishing("http://quarry.test/")];

test("UCI label 1 is legitimate and 0 is phishing, including comma-containing fields", () => {
    assert.deepEqual(decodeLine('1.txt,https://orchard.test/,42,"title,part2",1'), simple[0]);
    assert.deepEqual(decodeLine('2.txt,"https://quarry.test/a,b",8,"title",0'), phishing("https://quarry.test/a,b"));
    assert.throws(() => decodeLine("bad,https://example.test/,9,2"));
});

test("Only the expected original UCI export reaches the evaluation", () => {
    assert.throws(() => evaluateCsv(Buffer.from("INVALID")), /Unexpected CSV/);
});

test("Normalized duplicates and conflicting labels cannot earn extra votes", () => {
    const { sample, audit } = selectSample([...simple, benign("https://ORCHARD.test:443"),
        benign("https://twin.test/"), phishing("https://twin.test/")], 1);
    assert.equal(audit.repeatedRows, 2);
    assert.equal(audit.conflictingAddresses, 1);
    assert.deepEqual(sample, simple);
});

test("Subdomains form a single group while private hosting tenants stay separate", () => {
    const rows = [benign("https://a.orchard.test/"), benign("https://b.orchard.test/"),
        benign("https://meadow.test/"), phishing("https://one.github.io/"), phishing("https://two.github.io/")];
    const { sample, audit } = selectSample(rows, 2);
    assert.equal(audit.otherGroupMembers, 1);
    assert.equal(sample.length, 4);
    assert.deepEqual(sample, selectSample([...rows].reverse(), 2).sample);
});

test("Exclude prior demo groups, invalid records and URLs above the length limit", () => {
    const { sample, audit } = selectSample([...simple, benign("https://new.example.com/"),
        phishing("https://other.test/" + "x".repeat(4096)), phishing("file:///local")], 1);
    assert.equal(audit.demoOverlap, 1);
    assert.equal(audit.invalid, 2);
    assert.deepEqual(sample, simple);
});

test("An incomplete class cannot silently change the sample balance", () => {
    assert.throws(() => selectSample(simple, 2), /Too few/);
    assert.throws(() => selectSample([{ label: "other" }], 1), /label/);
});

test("An external report has no data URLs, scripts, raw sample rows or remote subresources", () => {
    const metrics = summarize([]);
    const html = renderUci({
        metrics, audit: {}, csvDigest: "test", sample: simple,
        signals: { phishing: [0, 0, 0] }, slices: { HTTPS: metrics, "Root only": metrics }
    });
    assert.match(html, /default-src 'none'/);
    assert.doesNotMatch(html, /orchard\.test|quarry\.test|<script|<iframe|src=|url\(|data:/i);
});
