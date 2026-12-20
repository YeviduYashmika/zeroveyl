// Exercise the click boundary without Chrome or a live RDAP server.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { setupRegistration } from "../popup/registration.js";

function popup(t, url, respond) {
    const tab = { id: 7, url };
    let current = tab;
    const button = { hidden: true, addEventListener(type, fn) {
        assert.equal(type, "click");
        this.click = fn;
    } };
    const info = {};
    const requests = [];
    const updates = [];
    const analysis = analyzeWebsite(url);
    const environment = {
        document: { getElementById: id => id === "check-age" ? button : info },
        chrome: { tabs: { query: async () => [current] } },
        fetch: async address => {
            requests.push(address);
            return respond();
        }
    };
    for (const [key, value] of Object.entries(environment)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, value });
        t.after(() => {
            if (original) Object.defineProperty(globalThis, key, original);
            else delete globalThis[key];
        });
    }
    setupRegistration(tab, analysis, classifyRisk(analysis), result => updates.push(result));
    return { info, button, requests, updates, navigate() {
        current = { id: tab.id, url: "https://example.org/different" };
    } };
}

const original = "https://www.facedook.com/path?token=secret";
const recent = () => Response.json({
    objectClassName: "domain",
    ldhName: "facedook.com",
    events: [{ eventAction: "registration", eventDate: new Date(Date.now() - 86_400_000).toISOString() }]
});

test("The popup explains the destination and waits for a click", async t => {
    const ui = popup(t, original, recent);
    assert.deepEqual(ui.requests, []);
    assert.equal(ui.button.hidden, false);
    assert.match(ui.info.textContent, /rdap\.verisign\.com/);
    assert.match(ui.info.textContent, /facedook\.com/);
    assert.doesNotMatch(ui.info.textContent, /token|secret/);
    await ui.button.click();
    assert.deepEqual(ui.requests, ["https://rdap.verisign.com/com/v1/domain/facedook.com"]);
    assert.equal(ui.updates[0].level, "high");
    assert.equal(ui.button.hidden, true);
});

test("Shared tenant address has no lookup button or request", t => {
    const ui = popup(t, "https://my-project.github.io/");
    assert.equal(ui.button.hidden, true);
    assert.equal(ui.button.click, undefined);
    assert.deepEqual(ui.requests, []);
});

test("Navigation before clicking prevents a stale request", async t => {
    const ui = popup(t, original, recent);
    ui.navigate();
    await ui.button.click();
    assert.deepEqual(ui.requests, []);
    assert.match(ui.info.textContent, /Page changed/);
});

test("Navigation during a lookup discards the old result", async t => {
    const ui = popup(t, original, () => {
        ui.navigate();
        return recent();
    });
    await ui.button.click();
    assert.equal(ui.requests.length, 1);
    assert.deepEqual(ui.updates, []);
    assert.match(ui.info.textContent, /Page changed/);
});

test("Registry failures leave the original verdict in place", async t => {
    const ui = popup(t, original, () => new Response(null, { status: 429 }));
    await ui.button.click();
    assert.equal(ui.requests.length, 1);
    assert.deepEqual(ui.updates, []);
    assert.match(ui.info.textContent, /limited/);
});
