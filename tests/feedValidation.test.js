import test from "node:test";
import { stripVTControlCharacters } from "node:util";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeSnapshot, MAX_BYTES } from "../intel/readSnapshot.js";
import { checkList, parseList } from "../intel/phishtank.js";

const now = Date.now();
const sample = { url: "https://example.test/path?token=sample-private", verified: "yes", online: "yes" };
const rows = [sample, { ...sample, online: "no" }, { ...sample, verified: "no" }, sample];
const json = JSON.stringify(rows);
const fixture = (data, name = "local.json") => new File([data], name, { lastModified: now });

test("Equivalent JSON and gzip data produce identical lookup results", async () => {
    const plain = await parseList(fixture(json), now);
    const gzip = await parseList(fixture(gzipSync(json), "local.json.gz"), now);
    assert.deepEqual(plain.buckets, gzip.buckets);
    assert.deepEqual(plain.meta, gzip.meta);
    assert.equal(plain.report.format, "JSON");
    assert.deepEqual(gzip.report, {
        format: "JSON.gz", bytes: Buffer.byteLength(json), rows: 4, duplicates: 1, skipped: 2
    });
    assert.equal(gzip.meta.count, 1);
    const read = index => ({ meta: gzip.meta, hashes: gzip.buckets[index] });
    assert.equal(await checkList(sample.url, read, now), "match");
    assert.equal(await checkList("https://example.test/path", read, now), "miss");
});

test("File contents determine gzip handling even when a download was renamed", async () => {
    assert.equal((await parseList(fixture(gzipSync(json)), now)).report.format, "JSON.gz");
    assert.equal((await parseList(fixture(json, "plain.json.gz"), now)).report.format, "JSON");
});

test("The parser accepts a PhishTank-style record with extra provider fields", async () => {
    const data = [{ ...sample, phish_id: "123456", target: "Example Bank",
        verification_time: "2009-06-19T15:37:31+00:00", details: [{ rir: "arin" }] }];
    const result = await parseList(fixture(JSON.stringify(data)), now);
    assert.equal(result.meta.count, 1);
    assert.deepEqual(Object.keys(result.meta).sort(), ["count", "fileTime"]);
    assert.doesNotMatch(JSON.stringify(result), /sample-private|example\.test|Example Bank/);
});

test("Truncated or damaged gzip streams are rejected", async () => {
    const data = gzipSync(json);
    await assert.rejects(parseList(fixture(data.subarray(0, -5)), now), /valid UTF-8/);
    data[data.length - 8] ^= 1;
    await assert.rejects(parseList(fixture(data), now), /valid UTF-8/);
});

test("A small compressed input cannot bypass the expanded byte limit", async () => {
    const data = gzipSync(" ".repeat(100_000) + json);
    assert.ok(data.length < 1024);
    await assert.rejects(decodeSnapshot(fixture(data), 1024), /expanded/);
    await assert.rejects(decodeSnapshot({ size: MAX_BYTES + 1 }), /128 MiB/);
});

test("UTF-8 BOM and international hostnames survive decompression", async () => {
    const text = "\uFEFF" + JSON.stringify([{ ...sample, url: "https://bücher.test/日" }]);
    const result = await parseList(fixture(gzipSync(text)), now);
    assert.equal(result.report.bytes, Buffer.byteLength(text));
    const read = index => ({ meta: result.meta, hashes: result.buckets[index] });
    assert.equal(await checkList("https://xn--bcher-kva.test/%E6%97%A5", read, now), "match");
});

test("HTML and malformed UTF-8 never expose input text in a parser error", async () => {
    for (const data of ["<html>sample-private</html>", Buffer.from([0xff, 0xfe])]) {
        await assert.rejects(parseList(fixture(data), now), error =>
            error.message.includes("valid UTF-8") && !error.message.includes("sample-private"));
    }
});

test("Compressed files still expire at 24 hours", async () => {
    await assert.rejects(parseList(fixture(gzipSync(json)), now + 86_400_000), /last 24 hours/);
});

test("Offline command reports counts, hides sensitive text and rejects invalid files", t => {
    const dir = mkdtempSync(join(tmpdir(), "zeroveyl-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = join(dir, "sample-private.json.gz");
    const script = fileURLToPath(new URL("../scripts/checkFeed.js", import.meta.url));
    const run = () => spawnSync(process.execPath, [script, path], { encoding: "utf8" });
    writeFileSync(path, gzipSync(json));
    const valid = run();
    assert.equal(valid.status, 0, valid.stderr);
    assert.match(stripVTControlCharacters(valid.stdout), /^Unique URLs 1$/m);
    assert.match(valid.stdout, /Sample exact-match check passed/);
    assert.doesNotMatch(valid.stdout + valid.stderr, /sample-private|example\.test/);
    writeFileSync(path, "malformed sample-private");
    const invalid = run();
    assert.equal(invalid.status, 1);
    assert.doesNotMatch(invalid.stdout + invalid.stderr, /sample-private/);
});
