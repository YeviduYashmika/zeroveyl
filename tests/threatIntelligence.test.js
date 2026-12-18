import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "fake-indexeddb/auto";
import { assessWebsite } from "../detection/assessWebsite.js";
import { checkList, listState, parseList, urlHash } from "../intel/phishtank.js";
import { readBucket, replaceList } from "../intel/store.js";

const target = "https://example.test/training";
const DAY = 86_400_000;
const row = url => ({ url, verified: "yes", online: "yes" });
const file = (rows, lastModified = Date.now()) =>
    new File([JSON.stringify(rows)], "online-valid.json", { lastModified });

async function reader(url = target) {
    const { meta, buckets } = await parseList(file([row(url)]));
    return async index => ({ meta, hashes: buckets[index] });
}

test("URL hashes are SHA-256 of the browser's normalized address", async () => {
    const hash = createHash("sha256").update(target).digest("hex");
    assert.equal(await urlHash("HTTPS://EXAMPLE.TEST:443/training"), hash);
    assert.equal(await urlHash("https://bücher.test"), await urlHash("https://xn--bcher-kva.test/"));
});

test("Import ignores unverified, offline, invalid and non-web entries and deduplicates", async () => {
    const snapshot = await parseList(file([
        row(target), row("https://EXAMPLE.test:443/training"),
        { ...row("https://other.test"), verified: "no" },
        { ...row("https://another.test"), online: "no" },
        { url: "https://other.test/" }, null,
        row("javascript:void(0)"), row("not a URL"), row("https://user:pass@example.test"),
        row("data:text/plain,test"), row("https://example.test/\nextra")
    ]));
    assert.equal(snapshot.meta.count, 1);
    assert.deepEqual(snapshot.buckets.flat(), [await urlHash(target)]);
    assert.ok(!JSON.stringify(snapshot).includes("example.test"));
});

test("Malformed or oversized imports fail before storage", async () => {
    for (const item of [
        new File(["{"], "broken.json"), file({}), file([]), file([row("unsupported")]),
        { size: 128 * 1024 * 1024 + 1 }
    ]) {
        await assert.rejects(parseList(item));
    }
});

test("Future, invalid and expired timestamps cannot activate a list", async () => {
    const now = Date.now();
    for (const time of [now + 1, 0, now - DAY]) {
        await assert.rejects(parseList(file([row(target)], time), now));
    }
    const meta = { fileTime: now, count: 1 };
    assert.equal(listState(meta, now + DAY - 1), "ready");
    assert.equal(listState(meta, now + DAY), "expired");
    assert.equal(listState({ ...meta, count: 0 }, now), "unavailable");
});

test("One exact match takes precedence even if the local rules found nothing", async () => {
    const result = await assessWebsite(target, await reader());
    assert.equal(result.analysis.riskScore, 0);
    assert.equal(result.listStatus, "match");
    assert.equal(result.assessment.level, "high");
    assert.equal(result.assessment.verdict, "Reported Phishing");
    assert.equal(result.assessment.findings[0].source, "intelligence");
});

test("Different path, host, scheme, port, query and fragment stay separate", async () => {
    const read = await reader();
    for (const url of [
        target + "/other", target + "?id=1", target + "#section",
        "https://example.test/Training", "http://example.test/training",
        "https://a.example.test/training", "https://example.test:444/training"
    ]) {
        assert.equal(await checkList(url, read), "miss");
    }
});

test("The store receives only a bucket number for the visited address", async () => {
    const calls = [];
    const read = async (...args) => { calls.push(args); return {}; };
    const result = await assessWebsite(target + "?token=private", read);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].length, 1);
    assert.ok(Number.isInteger(calls[0][0]) && calls[0][0] >= 0 && calls[0][0] < 256);
    assert.equal(result.listStatus, "empty");
    assert.equal(result.assessment.level, "low");
});

test("Unsupported pages, invalid input and credentials never trigger a list read", async () => {
    let calls = 0;
    const read = async () => { calls++; return {}; };
    for (const url of ["chrome://settings", "invalid", "file:///lab.html"]) {
        const result = await assessWebsite(url, read);
        assert.equal(result.listStatus, "skipped");
        assert.equal(result.assessment.level, "unknown");
    }
    const withUser = await assessWebsite("https://example.test@other.test/", read);
    assert.equal(withUser.assessment.level, "suspicious");
    assert.equal(calls, 0);
});

test("A list miss preserves the original Facebook typo warning", async () => {
    const result = await assessWebsite("https://facedook.com", await reader());
    assert.equal(result.listStatus, "miss");
    assert.equal(result.assessment.level, "suspicious");
    assert.equal(result.assessment.findings[0].brand, "Facebook");
});

test("A list match preserves all brand findings after the new warning", async () => {
    const input = "https://paypal.com.example.org";
    const result = await assessWebsite(input, await reader(input));
    assert.equal(result.assessment.findings[0].type, "PHISHING_LIST_MATCH");
    assert.deepEqual(result.assessment.findings.slice(1), result.analysis.findings);
    assert.ok(result.assessment.findings.some(f => f.brand === "PayPal"));
});

test("An expired match cannot trigger a report or reassure the user", async () => {
    const read = async () => ({
        meta: { fileTime: Date.now() - DAY, count: 1 },
        hashes: [await urlHash(target)]
    });
    const result = await assessWebsite(target, read);
    assert.equal(result.listStatus, "expired");
    assert.equal(result.assessment.level, "unknown");
});

test("Storage failure preserves local warnings and marks inconclusive checks", async () => {
    const fail = async () => { throw new Error("offline"); };
    for (const [url, level] of [
        [target, "unknown"],
        ["https://facedook.com", "suspicious"],
        ["https://paypal.com.example.org", "high"]
    ]) {
        const result = await assessWebsite(url, fail);
        assert.equal(result.listStatus, "unavailable");
        assert.equal(result.assessment.level, level);
    }
    const corrupt = async () => ({ meta: { fileTime: Date.now(), count: 2 }, hashes: "invalid" });
    assert.equal(await checkList(target, corrupt), "unavailable");
});

test("IndexedDB supports import, atomic replacement and removal", async () => {
    const other = "https://other.test/abc";
    assert.equal(await checkList(target, readBucket), "empty");
    await replaceList(await parseList(file([row(target)])));
    assert.equal(await checkList(target, readBucket), "match");
    await replaceList(await parseList(file([row(other)])));
    assert.equal(await checkList(target, readBucket), "miss");
    assert.equal(await checkList(other, readBucket), "match");
    await replaceList(null);
    assert.equal(await checkList(other, readBucket), "empty");
});

test("A failed IndexedDB write rolls back to the previous snapshot", async () => {
    const snapshot = await parseList(file([row(target)]));
    await replaceList(snapshot);
    // Functions cannot be structured-cloned into IndexedDB.
    const broken = { ...snapshot, buckets: [[() => {}]] };
    await assert.rejects(replaceList(broken));
    assert.equal(await checkList(target, readBucket), "match");
    await replaceList(null);
});

test("A stalled local database cannot block the Phase 3 warning", async () => {
    const stalled = () => new Promise(() => {});
    const result = await assessWebsite("https://paypal.com.example.org", stalled, 10);
    assert.equal(result.listStatus, "unavailable");
    assert.equal(result.assessment.level, "high");
});
