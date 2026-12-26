import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assessHybrid, paths, lists, prompts, examples } from "../lab/hybridEvidence.js";
import { assessSignals } from "../lab/pageSignals.js";

const check = (path, prompt = "normal", list = "unrelated") => assessHybrid(path, prompt, list);

test("same address and list, different password recipient", async () => {
    const a = await check("local");
    const b = await check("outside");
    assert.equal(paths.local[1], paths.outside[1]);
    assert.deepEqual([a.address, b.address, a.withList, b.withList], Array(4).fill("Low Risk"));
    assert.deepEqual([a.decision, b.decision], ["routine", "page-stop"]);
    assert.deepEqual(b.signals, assessSignals("routine", "password", "outside"));
});

test("exact list matches take precedence while retaining other warnings", async () => {
    const r = await check("get", "threat", "listed");
    assert.equal(r.address, "Low Risk");
    assert.equal(r.withList, "Reported Phishing");
    assert.equal(r.decision, "listed");
    assert.deepEqual(r.warnings, ["GET_PASSWORD"]);
    assert.equal(r.signals.pressure, "lockout");
});

test("a list entry for login never marks another path or another scheme", async () => {
    for (const path of ["other", "http"]) {
        assert.equal((await check(path, "normal", "listed")).listStatus, "miss");
    }
    assert.equal((await check("other", "normal", "listed")).decision, "routine");
});

test("expired and unavailable lists stay distinct and cannot erase concerns", async () => {
    for (const [key, status] of [["expired", "expired"], ["offline", "unavailable"]]) {
        const baseline = await check("local", "normal", key);
        assert.equal(baseline.listStatus, status);
        assert.equal(baseline.withList, "Unknown");
        assert.equal(baseline.decision, "incomplete");
        assert.equal((await check("local", "pin", key)).decision, "secret");
        assert.equal((await check("outside", "normal", key)).decision, "page-stop");
        assert.equal((await check("http", "normal", key)).withList, "Suspicious");
    }
});

test("one HTTP concern is explained without calling it a list report", async () => {
    const r = await check("http");
    assert.equal(r.address, "Suspicious");
    assert.equal(r.findings.length, 1);
    assert.deepEqual(r.warnings, ["HTTP_PAGE"]);
    assert.equal(r.decision, "transport");
});

test("codes and passwords receive separate exposure guidance", async () => {
    for (const path of ["get", "http"]) {
        const code = await check(path, "expiry");
        assert.equal(code.decision, "code-exposure");
        assert.deepEqual(code.warnings, []);
        assert.equal((await check(path)).decision, "transport");
        assert.equal((await check(path, "help")).decision, "review");
    }
});

test("only the exact password provider route receives the agreement", async () => {
    const a = await check("partner");
    assert.equal(a.signals.identity, "provider");
    assert.equal(a.decision, "routine");
    assert.equal((await check("partner", "expiry")).decision, "page-stop");
    assert.equal((await check("partner", "threat")).decision, "page-stop");
});

test("a same-origin submission cannot rescue a misleading identity", async () => {
    const r = await check("copy");
    assert.equal(r.domain, "access.test");
    assert.equal(r.recipient, "same-origin");
    assert.equal(r.signals.identity, "both-mismatch");
    assert.equal(r.decision, "page-stop");
});

test("independent domain and page conflicts escalate a review", async () => {
    const r = await check("brand", "help");
    assert.equal(r.address, "Suspicious");
    assert.equal(r.signals.result, "review");
    assert.equal(r.signals.pressure, "neutral");
    assert.equal(r.decision, "conflict");
    assert.equal((await check("copy", "help")).decision, "review");
});

test("page pressure can change guidance without changing the address", async () => {
    assert.equal((await check("local", "help")).decision, "routine");
    assert.equal((await check("local", "rushed")).decision, "review");
    assert.equal((await check("local", "threat")).decision, "page-stop");
    assert.equal((await check("local", "expiry")).decision, "code");
});

test("invalid keys fail closed without repeating input", async () => {
    for (const value of [null, undefined, {}, "constructor", "__proto__", ["local"], "private"]) {
        for (let i = 0; i < 3; i++) {
            const args = ["local", "normal", "listed"];
            args[i] = value;
            assert.deepEqual(await assessHybrid(...args), { decision: "incomplete" });
        }
    }
});

test("ten presets reproduce the documented outcomes", async () => {
    const results = await Promise.all(examples.map(([, ...args]) => assessHybrid(...args)));
    assert.deepEqual(results.map(r => r.decision), ["page-stop", "routine", "listed", "routine",
        "routine", "page-stop", "transport", "conflict", "incomplete", "page-stop"]);
});

test("all 192 settings use reserved domains and preserve independent evidence", async () => {
    let count = 0;
    for (const [key, [, page, action]] of Object.entries(paths)) {
        assert.ok(new URL(page).hostname.endsWith(".test"));
        assert.ok(new URL(action, page).hostname.endsWith(".test"));
        for (const prompt of Object.keys(prompts)) {
            const baseline = await check(key, prompt);
            for (const mode of Object.keys(lists)) {
                const r = await check(key, prompt, mode);
                assert.deepEqual(r.signals, baseline.signals);
                assert.deepEqual(r.findings, baseline.findings);
                assert.equal(r.address, baseline.address);
                assert.equal(r.decision === "listed", mode === "listed" && page === lists.listed[1]);
                if (r.decision === "routine") {
                    assert.equal(r.listStatus, "miss");
                    assert.equal(r.address, "Low Risk");
                    assert.equal(r.signals.result, "routine");
                    assert.deepEqual(r.warnings, []);
                }
                count++;
            }
        }
    }
    assert.equal(count, 192);
});

test("lab has no data entry or outbound operations", () => {
    const read = name => readFileSync(new URL("../lab/" + name, import.meta.url), "utf8");
    const html = read("hybrid.html");
    assert.match(html, /default-src 'none'/);
    assert.match(html, /form-action 'none'/);
    assert.doesNotMatch(html, /<(form|input|textarea|iframe|img)\b|contenteditable|https?:\/\//i);
    assert.doesNotMatch(read("hybrid.js") + read("hybridEvidence.js"),
        /innerHTML|fetch\s*\(|XMLHttpRequest|localStorage|indexedDB|chrome\.|sendBeacon/);
});
