import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { readBucket, replaceList, saveCache } from "../intel/store.js";
import { parseList, checkList } from "../intel/phishtank.js";
import { encodeCache } from "../intel/cacheFile.js";
import { setupCache } from "../options/followCache.js";

const one = "http://127.0.0.1:8080/training";
const two = "https://example.test/training";
const time = Date.now() - 60_000;

function snapshot(urls, fileTime) {
    const rows = urls.map(url => ({ url, verified: "yes", online: "yes" }));
    return parseList(new File([JSON.stringify(rows)], "data", { lastModified: fileTime }));
}

async function example(urls, fileTime) {
    return new File([encodeCache(await snapshot(urls, fileTime))], "list.zv.json", { lastModified: fileTime });
}

async function setup(t, picker = true) {
    let timer;
    let file = await example([one], time);
    let reads = 0;
    let picks = 0;
    const elements = {};
    const byId = id => elements[id] ??= {
        hidden: id === "cache-panel",
        focus() {},
        addEventListener(event, fn) { this[event] = fn; }
    };
    const handle = { getFile() {
        reads++;
        if (!file) throw new Error("private-path");
        return file;
    } };
    const win = picker ? { showOpenFilePicker() { picks++; return [handle]; } } : {};
    const env = {
        document: { getElementById: byId },
        window: win,
        setInterval(fn, ms) { assert.equal(ms, 60_000); timer = fn; return 1; },
        clearInterval() { timer = null; },
        fetch() { throw new Error("The extension must never fetch a cache."); }
    };
    for (const [key, value] of Object.entries(env)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { value, configurable: true });
        t.after(() => {
            if (previous) Object.defineProperty(globalThis, key, previous);
            else delete globalThis[key];
        });
    }
    t.after(() => replaceList(null));
    setupCache({
        refresh() {}, clearImport() {},
        setBusy(value) { byId("file").disabled = value; }
    });
    return {
        choose: byId("choose-cache").click, follow: byId("follow").click, stop: byId("stop").click,
        panel: byId("cache-panel"), message: byId("cache-message"),
        async start() { await this.choose(); await this.follow(); },
        get reads() { return reads; }, get picks() { return picks; },
        get tick() { return timer; }, file(value) { file = value; }
    };
}

test("The settings page does not read a cache without an explicit choice", async t => {
    const ui = await setup(t);
    assert.equal(ui.reads + ui.picks, 0);
    assert.equal(ui.panel.hidden, false);
    assert.ok(!ui.tick);
});

test("Unsupported file pickers keep the optional panel hidden", async t => {
    const ui = await setup(t, false);
    assert.equal(ui.panel.hidden, true);
    assert.equal(ui.choose, undefined);
});

test("Preview and Cancel leave an existing manually imported list untouched", async t => {
    const ui = await setup(t);
    await replaceList(await snapshot([two], time));
    await ui.choose();
    assert.match(ui.message.textContent, /1 unique URL hash/);
    ui.stop();
    assert.ok(!ui.tick);
    assert.equal(await checkList(two, readBucket), "match");
    assert.equal(await checkList(one, readBucket), "miss");
});

test("A newer file updates the saved hashes without opening the picker again", async t => {
    const ui = await setup(t);
    await ui.start();
    assert.equal(await checkList(one, readBucket), "match");
    assert.equal(await checkList(two, readBucket), "miss");
    await ui.tick();
    ui.file(await example([one, two], time + 1000));
    await ui.tick();
    assert.equal(ui.picks, 1);
    assert.equal(await checkList(two, readBucket), "match");
    assert.equal((await readBucket()).meta.count, 2);
    ui.stop();
    assert.ok(!ui.tick);
    assert.equal(await checkList(two, readBucket), "match");
});

test("Revoked file access stops checks, preserves warnings and hides private paths", async t => {
    const ui = await setup(t);
    await ui.start();
    ui.file(null);
    await ui.tick();
    assert.ok(!ui.tick);
    assert.equal(await checkList(one, readBucket), "match");
    assert.doesNotMatch(ui.message.textContent, /private-path/);
});

test("A malformed replacement cannot clear or change the active list", async t => {
    const ui = await setup(t);
    await ui.start();
    ui.file(new File(["bad-private-input"], "bad"));
    await ui.tick();
    assert.ok(!ui.tick);
    assert.equal(await checkList(one, readBucket), "match");
    assert.doesNotMatch(ui.message.textContent, /private/);
});

test("An older file cannot roll back the active list", async t => {
    const ui = await setup(t);
    await ui.start();
    ui.file(await example([two], time - 1000));
    await ui.tick();
    assert.equal(await checkList(one, readBucket), "match");
    assert.equal(await checkList(two, readBucket), "miss");
});

test("A manual removal or import always wins over a pending cache write", async t => {
    const ui = await setup(t);
    await ui.start();
    const { meta } = await readBucket();
    const pending = await snapshot([one, two], time + 1000);
    await replaceList(null);
    assert.equal(await saveCache(pending, meta.cacheId), false);
    assert.equal(await checkList(one, readBucket), "empty");
    await replaceList(await snapshot([two], time));
    assert.equal(await saveCache(pending, meta.cacheId), false);
    await ui.tick();
    assert.ok(!ui.tick);
    assert.equal(await checkList(one, readBucket), "miss");
});

test("Two settings tabs cannot update each other's selected list", async t => {
    const ui = await setup(t);
    await ui.start();
    const replacement = await snapshot([two], time + 2000);
    assert.equal(await saveCache(replacement, "other-tab", true), true);
    await ui.tick();
    assert.ok(!ui.tick);
    assert.equal(await checkList(one, readBucket), "miss");
    assert.equal(await checkList(two, readBucket), "match");
});
