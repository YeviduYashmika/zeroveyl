import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { applyDomainAge } from "../detection/domainAge.js";
import { registrationTarget, parseRegistration, lookupRegistration } from "../intel/rdap.js";
import bootstrap from "../data/rdapServers.json" with { type: "json" };

const now = Date.parse("2026-12-20T12:00:00Z");
const name = "example.com";
const event = (eventDate, eventAction = "registration") => ({ eventAction, eventDate });
const record = (...events) => ({ objectClassName: "domain", ldhName: "EXAMPLE.COM", events });
const fixture = record(event("2026-12-17T12:00:00Z"));
const response = (data = fixture) => Response.json(data, {
    headers: { "Content-Type": "application/rdap+json; charset=utf-8" }
});
const assess = (input, status) => classifyRisk(analyzeWebsite(input), status);

test("Registry map uses unique TLDs and HTTPS without credentials or queries", () => {
    const keys = new Set();
    for (const [base, tlds] of bootstrap.services) {
        const url = new URL(base);
        assert.equal(url.protocol, "https:");
        assert.equal(url.username + url.password + url.port + url.search + url.hash, "");
        assert.ok(url.pathname.endsWith("/"));
        for (const tld of tlds) {
            assert.equal(keys.has(tld), false);
            keys.add(tld);
        }
    }
    assert.ok(keys.has("com"));
});

test("Route directly to the registry for a multi-label public suffix", () => {
    const info = analyzeWebsite("https://sub.example.co.uk/app").domainInfo;
    assert.equal(registrationTarget(info.registrableDomain).url,
        "https://rdap.nominet.uk/uk/domain/example.co.uk");
});

test("Support international names via ASCII domain normalization", () => {
    const info = analyzeWebsite("https://bücher.com/path").domainInfo;
    assert.equal(registrationTarget(info.registrableDomain).domain, "xn--bcher-kva.com");
});

test("Reject local, private, unsupported or non-registrable names before network access", async () => {
    let calls = 0;
    for (const domain of [undefined, null, "", "localhost", "127.0.0.1", "[::1]", "x.test",
        "co.uk", "example.com.lk", "tenant.github.io", "tenant.blogspot.com", "login.example.com",
        "https://example.com", "user@example.com", "example.com?data", "example.com/path",
        "a..com", "-host.com", "x".repeat(64) + ".com", "example.kg"]) {
        const result = await lookupRegistration(domain, () => { calls++; });
        assert.equal(result.status, "unsupported", String(domain));
    }
    assert.equal(calls, 0);
});

test("Read only the top-level registration date for the requested domain", () => {
    const data = record(event("2026-12-20T00:00:00Z", "last changed"), ...fixture.events,
        event("2028-12-20T00:00:00Z", "expiration"));
    data.entities = [{ events: [event("2000-01-01T00:00:00Z")] }];
    assert.deepEqual(parseRegistration(data, name, now), { days: 3, registeredOn: "2026-12-17" });
});

test("UTC conversion crosses midnight and counts only completed days", () => {
    const data = record(event("2026-12-20T01:30:00.000+05:30"));
    assert.deepEqual(parseRegistration(data, name, now), { days: 0, registeredOn: "2026-12-19" });
});

test("Reject records with the wrong object class, name or shape", () => {
    for (const data of [null, [], {}, { ...fixture, objectClassName: "entity" },
        { ...fixture, ldhName: "example.com.other.net" }, { ...fixture, events: null }]) {
        assert.equal(parseRegistration(data, name, now), null);
    }
});

test("A registry update, expiration or reregistration alone cannot establish age", () => {
    for (const action of ["last changed", "expiration", "reregistration", "transfer"]) {
        assert.equal(parseRegistration(record(event("2025-01-01T00:00:00Z", action)), name, now), null);
    }
});

test("Skip missing and conflicting registration dates", () => {
    assert.equal(parseRegistration(record(), name, now), null);
    assert.equal(parseRegistration(record(...fixture.events, event("2000-01-01T00:00:00Z")), name, now), null);
});

test("Reject invalid calendar, timezone-free and future dates", () => {
    for (const value of [null, "no date", "2026-12-17", "2026-02-29T12:00:00Z",
        "2026-04-31T00:00:00Z", "2026-12-20T24:00:00Z", "2026-01-01T00:00:00",
        "2026-12-20T12:00:01Z"]) {
        assert.equal(parseRegistration(record(event(value)), name, now), null, String(value));
    }
    assert.ok(parseRegistration(record(event("2024-02-29T12:00:00Z")), name, now));
});

test("Only the registrable domain is sent in one credential-free request", async () => {
    const info = analyzeWebsite("https://private.example.com:8443/account?token=hidden#id").domainInfo;
    const calls = [];
    const result = await lookupRegistration(info.registrableDomain, async (url, init) => {
        calls.push({ url, init });
        return response(record(event("1995-08-14T04:00:00Z")));
    });
    assert.equal(result.status, "found");
    assert.equal(result.registeredOn, "1995-08-14");
    assert.equal(calls.length, 1);
    const [{ url, init }] = calls;
    assert.equal(url, "https://rdap.verisign.com/com/v1/domain/example.com");
    assert.equal(init.method, "GET");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.mode, "cors");
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.body, undefined);
});

test("Rate limiting returns a neutral result with no retry", async () => {
    let calls = 0;
    const result = await lookupRegistration(name, async () => {
        calls++;
        return new Response(null, { status: 429 });
    });
    assert.deepEqual(result, { status: "limited" });
    assert.equal(calls, 1);
});

test("Timeout and network errors preserve the local result", async () => {
    const late = await lookupRegistration(name, () => { throw new DOMException("", "TimeoutError"); });
    const offline = await lookupRegistration(name, () => { throw new Error("offline"); });
    assert.deepEqual(late, { status: "timeout" });
    assert.deepEqual(offline, { status: "unavailable" });
});

test("Reject wrong domains, redirects, bad content and HTTP errors", async () => {
    for (const result of [response({ ...fixture, ldhName: "other.org" }), new Response("<html>error</html>"),
        new Response("{", { headers: { "Content-Type": "application/json" } }),
        new Response(null, { status: 404 }), new Response(null, { status: 503 }),
        Response.redirect("https://example.org/")]) {
        assert.deepEqual(await lookupRegistration(name, async () => result), { status: "unavailable" });
    }
});

test("Cap RDAP downloads even without a content length", async () => {
    const huge = response({ ...fixture, extra: "x".repeat(512 * 1024) });
    assert.equal((await lookupRegistration(name, () => huge)).status, "unavailable");
    const declared = response();
    declared.headers.set("content-length", "9999999");
    assert.equal((await lookupRegistration(name, () => declared)).status, "unavailable");
});

test("A recent domain alone stays Low Risk under the existing rules", () => {
    const result = assess("https://example.com");
    assert.equal(result.level, "low");
    assert.strictEqual(applyDomainAge(result, 1), result);
});

test("An existing typo warning plus recent registration becomes High Risk", () => {
    const local = assess("https://facedook.com");
    const updated = applyDomainAge(local, 3);
    assert.equal(local.level, "suspicious");
    assert.equal(updated.level, "high");
    assert.match(updated.description, /Facebook/);
    assert.equal(updated.findings[0].source, "registration");
    assert.deepEqual(updated.findings.slice(1), local.findings);
    assert.equal(updated.riskScore, undefined);
});

test("The provisional age rule stops at 30 full days", () => {
    const local = assess("https://facedook.com");
    assert.equal(applyDomainAge(local, 0).level, "high");
    assert.equal(applyDomainAge(local, 29).level, "high");
    for (const days of [30, 365, -1, null, undefined, NaN, 2.5, "1"]) {
        assert.strictEqual(applyDomainAge(local, days), local);
    }
});

test("Do not escalate an unrelated local warning based on age", () => {
    const local = assess("https://user@example.com/");
    assert.equal(local.level, "suspicious");
    assert.strictEqual(applyDomainAge(local, 2), local);
});

test("Preserve reported phishing, high risk and unknown verdicts", () => {
    const matched = assess("https://facedook.com", "match");
    assert.equal(matched.verdict, "Reported Phishing");
    for (const local of [matched, assess("https://paypal.com.example.org"),
        assess("chrome://settings"), assess("https://example.com", "expired")]) {
        assert.strictEqual(applyDomainAge(local, 1), local);
        assert.strictEqual(applyDomainAge(local, 3650), local);
    }
});
