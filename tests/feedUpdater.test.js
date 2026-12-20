import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { updateOnce, nextAttempt } from "../scripts/feedUpdater.js";
import { CACHE_LIMIT, readCache } from "../intel/cacheFile.js";
import { checkList } from "../intel/phishtank.js";
import { MAX_BYTES } from "../intel/readSnapshot.js";

const start = Date.UTC(2026, 10, 15, 12);
const hour = 3_600_000;
const sample = "https://example.test/training?private=private-input";
const body = (url = sample) => gzipSync(JSON.stringify([{ url, verified: "yes", online: "yes" }]));
const key = "test-key-private";

async function fixture(t) {
    const dir = await mkdtemp(join(tmpdir(), "zeroveyl-test-"));
    t.after(() => rm(dir, { force: true, recursive: true }));
    const calls = [];
    const list = join(dir, "list.zv.json");
    const schedule = join(dir, "schedule.json");
    const headers = { ETag: '"private-header"', "Last-Modified": new Date(start).toUTCString() };
    const defaults = method => new Response(method === "HEAD" ? null : body(), { headers });
    const run = (time = start, reply = defaults, secret = key) => updateOnce({
        dir, key: secret, clock: () => time, request: async (url, options) => {
            calls.push({ url, ...options });
            return reply(options.method);
        }
    });
    return { dir, calls, list, schedule, run, headers, defaults };
}

test("The updater uses only a fixed HTTPS host and identifies itself without cookies or redirects", async t => {
    const { run, calls } = await fixture(t);
    assert.equal((await run()).status, "updated");
    assert.deepEqual(calls.map(c => c.method), ["HEAD", "GET"]);
    for (const call of calls) {
        assert.equal(call.url, "https://data.phishtank.com/data/" + key + "/online-valid.json.gz");
        assert.equal(call.credentials, "omit");
        assert.equal(call.redirect, "error");
        assert.match(call.headers["User-Agent"], /Zeroveyl/);
        assert.ok(call.signal instanceof AbortSignal);
    }
});

test("An app key is required before any provider request", async t => {
    const { run, calls } = await fixture(t);
    for (const invalid of ["", "bad/key", "bad?key", " ", null]) {
        await assert.rejects(run(start, undefined, invalid));
    }
    assert.equal(calls.length, 0);
});

test("The on-disk files omit URLs, keys and raw tags and the cache still matches locally", async t => {
    const { run, list, schedule } = await fixture(t);
    await run();
    const text = await readFile(list, "utf8");
    assert.doesNotMatch(text + await readFile(schedule, "utf8"), /example\.test|private|https?:/i);
    const { buckets, meta } = await readCache(new Blob([text]), start);
    assert.equal(meta.fileTime, start);
    const read = index => ({ hashes: buckets[index], meta });
    assert.equal(await checkList(sample, read, start), "match");
    assert.equal(await checkList(sample + "2", read, start), "miss");
});

test("Unchanged tags skip downloads and cannot extend the 24-hour freshness limit", async t => {
    const { run, calls } = await fixture(t);
    await run();
    assert.equal((await run(start + hour - 1)).status, "waiting");
    assert.equal((await run(start + hour)).status, "unchanged");
    assert.equal((await run(start + hour * 24)).status, "expired");
    assert.deepEqual(calls.map(c => c.method), ["HEAD", "GET", "HEAD", "HEAD"]);
});

test("A changed ETag downloads and replaces the cache only after validation", async t => {
    const { run, headers, list } = await fixture(t);
    await run();
    const old = await readFile(list, "utf8");
    headers.ETag = '"second"';
    headers["Last-Modified"] = new Date(start + hour).toUTCString();
    assert.equal((await run(start + hour)).status, "updated");
    assert.notEqual(await readFile(list, "utf8"), old);
});

test("The same ETag cannot mask a missing or damaged local cache", async t => {
    const { run, list } = await fixture(t);
    await run();
    const original = await readFile(list, "utf8");
    await writeFile(list, "bad");
    assert.equal((await run(start + hour)).status, "updated");
    assert.equal(await readFile(list, "utf8"), original);
    await rm(list);
    assert.equal((await run(start + 2 * hour)).status, "updated");
});

test("A rate limit on HEAD survives restarts and suppresses all requests until Retry-After", async t => {
    const { run, calls } = await fixture(t);
    const result = await run(start, () => new Response(null, { status: 429, headers: { "Retry-After": "7200" } }));
    assert.equal(result.status, "limited");
    assert.equal(result.next, start + 2 * hour);
    assert.equal((await run(start + hour)).status, "waiting");
    assert.equal(calls.length, 1);
    assert.equal((await run(start + 2 * hour)).status, "updated");
});

test("Retry-After accepts HTTP dates and always observes at least an hourly interval", () => {
    const later = new Date(start + 5 * hour);
    assert.equal(nextAttempt(later.toUTCString(), start), later.valueOf());
    for (const retry of ["20", "invalid", null]) assert.equal(nextAttempt(retry, start), start + hour);
});

test("A rate-limited GET without guidance pauses for a day and preserves the previous list", async t => {
    const { run, headers, list, defaults } = await fixture(t);
    await run();
    const before = await readFile(list);
    headers.ETag = '"second"';
    const result = await run(start + hour, method =>
        method === "HEAD" ? defaults(method) : new Response(null, { status: 429 }));
    assert.equal(result.status, "limited");
    assert.equal(result.next, start + 25 * hour);
    assert.deepEqual(await readFile(list), before);
});

test("HTTP errors, redirects and interrupted downloads never overwrite a good cache", async t => {
    const { run, headers, list, defaults } = await fixture(t);
    await run();
    const old = await readFile(list);
    headers.ETag = '"next"';
    for (const [i, status] of [301, 401, 403, 500].entries()) {
        assert.equal((await run(start + hour * (i + 1), () => new Response(null, { status }))).status, "rejected");
    }
    await assert.rejects(run(start + 5 * hour, method => {
        if (method === "HEAD") return defaults(method);
        throw new Error("interrupted");
    }));
    assert.deepEqual(await readFile(list), old);
});

test("Stale, older, future, malformed and undated downloads fail closed", async t => {
    const { run, headers, list } = await fixture(t);
    await run();
    const old = await readFile(list);
    headers.ETag = '"second"';
    for (const [i, value] of [start - hour, start - 24 * hour, start + 10 * hour, null, "n/a"].entries()) {
        if (!value) delete headers["Last-Modified"];
        else headers["Last-Modified"] = typeof value === "string" ? value : new Date(value).toUTCString();
        assert.equal((await run(start + (i + 1) * hour)).status, "bad-date");
    }
    assert.deepEqual(await readFile(list), old);
});

test("HTML, invalid gzip and oversized responses cannot damage the existing cache", async t => {
    const { run, list, headers, defaults } = await fixture(t);
    await run();
    const old = await readFile(list);
    headers.ETag = '"next"';
    const replies = [new Response("<html>Error</html>", { headers }),
        new Response(body().subarray(0, 8), { headers }),
        new Response(body(), { headers: { ...headers, "Content-Length": String(MAX_BYTES + 1) } })];
    for (const [i, reply] of replies.entries()) {
        await assert.rejects(run(start + (i + 1) * hour, method => method === "HEAD" ? defaults(method) : reply));
    }
    assert.deepEqual(await readFile(list), old);
});

test("A different list cannot replace the current cache with an identical date", async t => {
    const { run, list, headers, defaults } = await fixture(t);
    await run();
    const old = await readFile(list);
    headers.ETag = '"changed"';
    const result = await run(start + hour, method => method === "HEAD" ? defaults(method)
        : new Response(body("https://other.test/"), { headers }));
    assert.equal(result.status, "conflict");
    assert.deepEqual(await readFile(list), old);
});

test("Competing updaters and invalid schedule files cannot cause duplicate requests", async t => {
    const { dir, run, calls, schedule } = await fixture(t);
    const lock = join(dir, "updating.lock");
    await mkdir(lock);
    await assert.rejects(run());
    await rm(lock, { recursive: true });
    await writeFile(schedule, "invalid");
    await assert.rejects(run());
    assert.equal(calls.length, 0);
});

test("The cache decoder rejects invalid entries, duplicates, extra fields and oversized input", async () => {
    const valid = { format: "zeroveyl-hashes-v1", count: 1, fileTime: start, hashes: ["a".repeat(64)] };
    for (const mod of [{ count: 2 }, { format: "" }, { private: "private" }, { hashes: [sample] },
        { count: 2, hashes: [valid.hashes[0], valid.hashes[0]] }, { fileTime: start + 1 }]) {
        await assert.rejects(readCache(new Blob([JSON.stringify({ ...valid, ...mod })]), start));
    }
    await assert.rejects(readCache({ size: CACHE_LIMIT + 1 }, start));
    await assert.rejects(readCache(new Blob([JSON.stringify(valid)]), start + 24 * hour));
});

test("CLI defaults to no network, supports the offline demo and never echoes keys", () => {
    const script = fileURLToPath(new URL("../scripts/updateFeed.js", import.meta.url));
    const run = (...args) => spawnSync(process.execPath, [script, ...args],
        { encoding: "utf8", env: { ...process.env, ZEROVEYL_PHISHTANK_KEY: "" } });
    const demo = run("--demo");
    assert.equal(demo.status, 0, demo.stderr);
    assert.match(demo.stdout, /No network requests/);
    for (const args of [[], ["--once"], ["--watch"], ["--once", key]]) {
        const result = run(...args);
        assert.equal(result.status, 1);
        assert.doesNotMatch(result.stdout + result.stderr, /test-key-private/);
    }
});

test("Both demos publish to the same visible file in the home or chosen folder", async t => {
    const { dir } = await fixture(t);
    const script = fileURLToPath(new URL("../scripts/updateFeed.js", import.meta.url));
    for (const folder of ["", join(dir, "Custom cache")]) {
        const env = { ...process.env, HOME: dir, USERPROFILE: dir, ZEROVEYL_CACHE_DIR: folder };
        const path = join(folder || join(dir, "ZeroveylCache"), "demo", "list.zv.json");
        for (const [mode, count] of [["--demo-one", 1], ["--demo-two", 2]]) {
            const run = spawnSync(process.execPath, [script, mode], { env, encoding: "utf8" });
            assert.equal(run.status, 0, run.stderr);
            assert.ok(run.stdout.includes(path));
            const snapshot = await readCache(new Blob([await readFile(path)]));
            assert.equal(snapshot.meta.count, count);
        }
    }
    await assert.rejects(readFile(join(dir, ".zeroveyl", "demo", "list.zv.json")), { code: "ENOENT" });
});

test("Moving the live output keeps provider limits and private state in the original folder", async t => {
    const { dir, headers, defaults, run, schedule } = await fixture(t);
    const cacheDir = join(dir, "visible", "phishtank");
    await run(start, () => new Response(null, { status: 429, headers: { "Retry-After": "7200" } }));
    const calls = [];
    const update = time => updateOnce({
        dir, cacheDir, key, clock: () => time,
        request: (_, { method }) => { calls.push(method); return defaults(method); }
    });
    assert.equal((await update(start + hour)).status, "waiting");
    assert.deepEqual(calls, []);
    headers["Last-Modified"] = new Date(start + 2 * hour).toUTCString();
    assert.equal((await update(start + 2 * hour)).status, "updated");
    assert.deepEqual(calls, ["HEAD", "GET"]);
    assert.equal(JSON.parse(await readFile(join(cacheDir, "list.zv.json"), "utf8")).count, 1);
    assert.equal(JSON.parse(await readFile(schedule, "utf8")).next, start + 3 * hour);
    await assert.rejects(readFile(join(cacheDir, "schedule.json")), { code: "ENOENT" });
});
