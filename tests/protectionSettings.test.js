import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { origins } from "../protection/access.js";

let sequence = 0;
async function setup(t, granted = [], fail = false) {
    const nodes = {};
    const event = () => ({ addEventListener(type, fn) { this.fire = fn; }, addListener(fn) { this.fire = fn; } });
    const api = {
        permissions: {
            onAdded: event(), onRemoved: event(),
            contains: async () => origins.every(o => granted.includes(o)),
            getAll: async () => {
                if (fail) throw Error("Unavailable");
                return { origins: granted };
            },
            request: async () => { api.requests++; return false; },
            remove: async () => { granted = []; }
        },
        requests: 0,
        tabs: { query: async () => [] },
        scripting: { getRegisteredContentScripts: async () => [] }
    };
    globalThis.chrome = api;
    globalThis.window = event();
    globalThis.document = { getElementById(id) {
        return nodes[id] = { dataset: {}, ...event() };
    }};
    t.after(() => {
        delete globalThis.chrome;
        delete globalThis.window;
        delete globalThis.document;
    });
    await import("../protection/settings.js?case=" + ++sequence);
    await tick();
    return { api, mode: nodes.mode, button: nodes.protection, state: nodes["protection-state"] };
}

test("Opening settings requests no access and declining keeps manual mode", async t => {
    const { api, button, state, mode } = await setup(t);
    assert.equal(api.requests, 0);
    await button.fire();
    assert.equal(api.requests, 1);
    assert.equal(mode.textContent, "Off");
    assert.match(state.textContent, /declined/);
});

test("Partial access offers cleanup without requesting more access", async t => {
    const { api, button, mode } = await setup(t, [origins[0]]);
    assert.equal(mode.textContent, "Incomplete");
    await button.fire();
    assert.equal(mode.textContent, "Off");
    assert.equal(api.requests, 0);
});

test("Retry after an API error only rechecks access", async t => {
    const { api, button, mode } = await setup(t, [], true);
    assert.equal(mode.textContent, "Unknown");
    api.permissions.getAll = async () => ({ origins: [] });
    await button.fire();
    assert.equal(mode.textContent, "Off");
    assert.equal(api.requests, 0);
});

test("Permission changes refresh the indicator without reloading settings", async t => {
    const { api, mode } = await setup(t, origins);
    api.scripting.getRegisteredContentScripts = async () => [{}];
    await api.permissions.onAdded.fire();
    assert.equal(mode.textContent, "On");
    await api.permissions.remove();
    await api.permissions.onRemoved.fire();
    assert.equal(mode.textContent, "Incomplete");
});
