import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { caseCatalog, dashboardView, outcomes, parseCase, runDashboard } from "../lab/dashboardCases.js";
import { assessHybrid, examples } from "../lab/hybridEvidence.js";
import { guidance } from "../lab/hybridText.js";

const all = await runDashboard();

test("presets occur once at the start of the full catalog", () => {
    const catalog = caseCatalog();
    assert.equal(catalog.length, 192);
    assert.equal(new Set(catalog.map(row => row.id)).size, 192);
    assert.deepEqual(catalog.filter(r => r.preset).map(r => [r.preset, ...r.keys]), examples);
    assert.deepEqual(catalog.slice(0, 10).map(r => r.preset), examples.map(r => r[0]));
});

test("every dashboard case reopens with its original three keys", () => {
    for (const row of all) assert.deepEqual(parseCase("#case=" + row.id), row.keys);
});

test("malformed links and external input never supply settings", () => {
    for (const hash of [undefined, null, {}, [], "", "#case=outside/normal", "#case=local/normal/expired/foo",
        "#case=__proto__/normal/listed", "#case=local/toString/expired", "#case=local/pin/constructor",
        "#case=local/pin/%6ffline", "#case=https://example.test/", "#case=local/pin/offline?extra",
        "#case=" + "a".repeat(200)]) assert.equal(parseCase(hash), null);
});

test("all combinations keep distinct outcomes and add up", () => {
    const v = dashboardView(all, "all", "all");
    assert.equal(v.total, 192);
    assert.deepEqual(v.counts, { stop: 137, review: 34, normal: 7, unknown: 14 });
    assert.equal(Object.values(v.counts).reduce((a,b) => a+b), v.total);
    for (const row of all) assert.equal(row.outcome, guidance[row.report.decision][0]);
});

test("presets are a subset with independent counts", () => {
    const v = dashboardView(all, "presets", "all");
    assert.equal(v.total, 10);
    assert.deepEqual(v.counts, { stop: 6, review: 0, normal: 3, unknown: 1 });
    assert.equal(v.escalated, 2);
    assert.deepEqual(v.visible, all.slice(0, 10));
});

test("the escalation filter excludes list hits and incomplete checks", () => {
    const v = dashboardView(all, "all", "escalated");
    assert.equal(v.escalated, 29);
    assert.equal(v.visible.length, 29);
    assert.deepEqual(v.visible, all.filter(r => r.report.address === "Low Risk" &&
        r.report.withList === "Low Risk" && r.outcome === "stop"));
    for (const row of v.visible) assert.equal(row.report.listStatus, "miss");
});

test("filters only change visible cases, including a zero-result selection", () => {
    for (const scope of ["presets", "all"]) {
        const base = dashboardView(all, scope, "all");
        for (const filter of Object.keys(outcomes)) {
            const view = dashboardView(all, scope, filter);
            assert.deepEqual(view.counts, base.counts);
            assert.equal(view.visible.length, base.counts[filter]);
            assert.ok(view.visible.every(row => row.outcome === filter));
        }
    }
    assert.deepEqual(dashboardView(all, "presets", "review").visible, []);
});

test("a single failed assessment leaves the other 191 intact and hides error text", async () => {
    let calls = 0;
    const rows = await runDashboard(async (...keys) => {
        if (++calls === 1) throw Error("private-example");
        return assessHybrid(...keys);
    });
    assert.equal(rows[0].outcome, "unknown");
    assert.equal(rows[0].report, null);
    assert.equal(rows[0].escalated, false);
    assert.doesNotMatch(JSON.stringify(rows[0]), /private-example/);
    assert.deepEqual(rows.slice(1), all.slice(1));
});

test("unknown decisions are incomplete, never routine", async () => {
    const rows = await runDashboard(async () => ({ decision: "constructor", signals: {} }));
    assert.equal(dashboardView(rows, "all", "unknown").visible.length, 192);
});

test("list outages cannot clear a stronger page warning", () => {
    const row = all.find(r => r.preset === "Multiple risks");
    assert.equal(row.report.listStatus, "expired");
    assert.equal(row.outcome, "stop");
    assert.equal(row.escalated, false);
    assert.equal(all.find(r => r.preset === "Missing list").outcome, "unknown");
});

test("bounded parallel work keeps results in catalog order", async () => {
    let peak = 0, active = 0;
    const rows = await runDashboard(async () => {
        peak = Math.max(peak, ++active);
        await Promise.resolve();
        active--;
        return null;
    });
    assert.ok(peak > 0 && peak <= 8);
    assert.deepEqual(rows.map(r => r.id), caseCatalog().map(r => r.id));
});

test("dashboard is local and has no text input, persistent store or network API", () => {
    const read = name => readFileSync(new URL("../lab/" + name, import.meta.url), "utf8");
    const html = read("dashboard.html");
    assert.match(html, /default-src 'none'/);
    assert.match(html, /form-action 'none'/);
    assert.doesNotMatch(html, /<(form|input|textarea|iframe|img)\b|contenteditable|https?:\/\//i);
    assert.doesNotMatch(read("dashboard.js") + read("dashboardCases.js"),
        /innerHTML|fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|chrome\.|sendBeacon/);
});
