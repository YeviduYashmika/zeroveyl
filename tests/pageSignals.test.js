import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assessSignals, pressureOf, messages, requests, routes, scenarios } from "../lab/pageSignals.js";

test("routine HTTPS sign-in has no added page signal", () => {
    assert.deepEqual(assessSignals("routine", "password", "local"), {
        result: "routine", pressure: "neutral", request: "password", identity: "aligned"
    });
});

test("a code lifetime is distinct from a lockout threat", () => {
    assert.equal(pressureOf(messages.expiry[1]), "neutral");
    assert.equal(pressureOf(" ACT NOW   or your account will be locked! "), "lockout");
    assert.equal(assessSignals("expiry", "code", "local").result, "code");
});

test("pressure alone invites review without declaring phishing", () => {
    assert.equal(assessSignals("urgency", "email", "local").result, "review");
    assert.equal(assessSignals("threat", "email", "local").result, "review");
});

test("a deadline with an account threat and a sign-in secret warrants a stop", () => {
    for (const kind of ["password", "code"]) {
        assert.equal(assessSignals("threat", kind, "local").result, "stop");
    }
});

test("advice about a PIN or recovery phrase is not itself a request", () => {
    assert.equal(assessSignals("advice", "email", "local").result, "routine");
    assert.equal(assessSignals("advice", "password", "local").result, "routine");
});

test("a PIN or recovery request takes priority across all routes and messages", () => {
    for (const kind of ["pin", "recovery"]) {
        for (const route of Object.keys(routes)) {
            for (const message of Object.keys(messages)) {
                assert.equal(assessSignals(message, kind, route).result, "secret");
            }
        }
    }
});

test("a misleading same-origin sign-in retains the page identity warning", () => {
    const report = assessSignals("routine", "password", "copy");
    assert.equal(report.identity, "both-mismatch");
    assert.equal(report.result, "stop");
});

test("a one-time code going elsewhere keeps recipient and timing separate", () => {
    const report = assessSignals("expiry", "code", "outside");
    assert.equal(report.pressure, "neutral");
    assert.equal(report.identity, "recipient-mismatch");
    assert.equal(report.result, "stop");
});

test("only the configured password route qualifies for the provider agreement", () => {
    assert.equal(assessSignals("routine", "password", "partner").identity, "provider");
    assert.equal(assessSignals("routine", "code", "partner").result, "stop");
    assert.equal(assessSignals("threat", "password", "partner").result, "stop");
});

test("pressure and an unexpected recipient combine without a password", () => {
    assert.equal(assessSignals("routine", "email", "outside").result, "review");
    assert.equal(assessSignals("urgency", "email", "outside").result, "stop");
});

test("combined risks preserve all three explanations", () => {
    assert.deepEqual(assessSignals("threat", "pin", "outside"), {
        result: "secret", pressure: "lockout", request: "pin", identity: "recipient-mismatch"
    });
});

test("unknown messages and invalid keys never default to routine", () => {
    for (const text of [null, {}, "Never act now to continue.", "a".repeat(161)]) {
        assert.equal(pressureOf(text), "unknown");
    }
    for (const key of [null, "constructor", "__proto__", "private-string", ["email"]]) {
        assert.deepEqual(assessSignals("routine", key, "local"), { result: "incomplete" });
        assert.equal(assessSignals(key, "password", "local").result, "incomplete");
        assert.equal(assessSignals("routine", "password", key).result, "incomplete");
    }
});

test("presets are distinct and all 100 settings return bounded categories", () => {
    const keys = new Set(scenarios.map(row => row.slice(1).join("/")));
    assert.equal(keys.size, 10);
    let count = 0;
    for (const message of Object.keys(messages)) {
        for (const request of Object.keys(requests)) {
            for (const route of Object.keys(routes)) {
                const item = assessSignals(message, request, route);
                assert.ok(["routine", "review", "code", "secret", "stop"].includes(item.result));
                assert.doesNotMatch(JSON.stringify(item), /https?:|\.test|Portal Desk/);
                count++;
            }
        }
    }
    assert.equal(count, 100);
});

test("the exercise provides no data entry, submission or remote resources", () => {
    const html = readFileSync(new URL("../lab/signals.html", import.meta.url), "utf8");
    assert.doesNotMatch(html, /<(input|form|textarea|iframe|img)\b|contenteditable|https?:\/\//i);
    assert.match(html, /default-src 'none'/);
    assert.match(html, /form-action 'none'/);
});
