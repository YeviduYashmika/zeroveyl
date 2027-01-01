import { test } from "node:test";
import assert from "node:assert/strict";
import { enable, disable, enabled, origins } from "../protection/access.js";
import { decide, validSender } from "../protection/decision.js";
import { prepareProbe } from "../scripts/evaluation/pageProbe.js";
import { checkManifest } from "../scripts/extensionPolicy.js";
import { minimalPermissions } from "../scripts/evaluation/benchmark.js";
import manifest from "../manifest.json" with { type: "json" };
import { parseList } from "../intel/phishtank.js";

function browser(allow) {
    const state = { grant: false, scripts: [], messages: [] };
    return { state, permissions: {
        request: async opts => { assert.deepEqual(opts.origins, origins); return state.grant = allow; },
        contains: async () => state.grant,
        remove: async () => { state.grant = false; return true; }
    }, scripting: {
        getRegisteredContentScripts: async () => state.scripts,
        registerContentScripts: async entries => state.scripts.push(...entries),
        unregisterContentScripts: async () => { state.scripts = []; }
    }, tabs: {
        query: async () => [{ id: 1 }, { id: 2 }],
        sendMessage: async (id, msg) => { state.messages.push(msg.type); if (id === 2) throw Error("restricted"); }
    }};
}

test("manual by default and denial registers nothing", async () => {
    const api = browser(false);
    assert.equal(await enabled(api), false);
    assert.equal(await enable(api), false);
    assert.deepEqual(api.state.scripts, []);
});
test("opt-in is idempotent and opt-out stops open tabs and revokes access", async () => {
    const api = browser(true);
    await enable(api);
    await enable(api);
    assert.equal(await enabled(api), true);
    assert.deepEqual(api.state.scripts, [{ id: "zeroveyl-login", matches: ["http://*/*","https://*/*"],
        js: ["watch.bundle.js"], allFrames: false, persistAcrossSessions: true,
        runAt: "document_end", world: "ISOLATED" }]);
    await disable(api);
    assert.equal(api.state.grant, false);
    assert.deepEqual(api.state.scripts, []);
    assert.deepEqual(api.state.messages, ["zv-stop","zv-stop"]);
});
test("failed registration rolls back the grant", async () => {
    const api = browser(true);
    api.scripting.registerContentScripts = async () => { throw Error("failed"); };
    await assert.rejects(enable(api), /failed/);
    assert.equal(api.state.grant, false);
});
test("permission audit rejects unreviewed workers and grants", () => {
    for (const change of [{ host_permissions: origins }, { optional_host_permissions: ["<all_urls>"] },
        { background: { service_worker: "other.js" } }]) {
        assert.throws(() => checkManifest({ ...manifest, ...change }));
        assert.equal(minimalPermissions({ ...manifest, ...change }), false);
    }
});
const url = "https://desk.test/";
const snapshot = opts => prepareProbe(url, opts)();
const empty = async () => ({});
test("only own top-level web messages qualify", () => {
    const sender = { id: "self", frameId: 0, tab: { id: 42 }, url };
    assert.ok(validSender(sender, "self"));
    for (const change of [{ frameId: 1 }, { id: "x" }, { url: "chrome://settings/" }, { tab: null }]) {
        assert.equal(validSender({ ...sender, ...change }, "self"), false);
    }
});
test("clean and malformed snapshots remain silent", async () => {
    assert.equal(await decide(url, snapshot({}), empty), null);
    assert.equal(await decide(url, { ...snapshot({}), extra: "bad" }, empty), null);
});
test("suspicious address banner requires a password or code hint", async () => {
    const address = "http://127.0.0.1:8080/";
    const check = opts => decide(address, prepareProbe("http://desk.test/",opts)(), empty);
    assert.equal(await check({ password: false }), null);
    assert.equal((await check({})).high, false);
    assert.equal((await check({ password: false, code: true })).high, false);
});
test("a PIN request escalates and excludes raw URL and text", async () => {
    const warning = await decide(url + "?marker=private", snapshot({ title: "private", heading: "Enter your card PIN." }), empty);
    assert.equal(warning.high, true);
    assert.match(warning.reason, /card PIN/);
    assert.doesNotMatch(JSON.stringify(warning), /private/);
});
test("an exact imported match warns without a password field", async () => {
    const { meta, buckets } = await parseList(new File([JSON.stringify([{ url, verified: "yes", online: "yes" }])], "demo.json"));
    const warning = await decide(url, snapshot({ password: false }), async i => ({ meta, hashes: buckets[i] }));
    assert.equal(warning.title, "Reported Phishing");
});
