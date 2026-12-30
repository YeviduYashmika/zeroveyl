import { test } from "node:test";
import assert from "node:assert/strict";
import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { applyDomainAge } from "../detection/domainAge.js";
import { combineAssessment } from "../detection/combinedAssessment.js";
import { createVerdictSession } from "../popup/verdictSession.js";

const claimFor = id => ({ brand: TRUSTED_BRANDS.findIndex(b => b.id === id), source: "heading" });
const github = claimFor("github");
const post = { relation: "origin", scheme: "https:", method: "post" };
const other = { ...post, relation: "other" };
const http = { ...other, scheme: "http:" };
const get = { ...post, method: "get" };

function page({ scheme = "https:", secure = true, ready = "complete", claim = "none",
    routes = [post], signals = {}, unowned = 0 } = {}) {
    const fields = routes.length + unowned;
    return { html: true, ready, scheme, secure, passwords: {
        fields, forms: routes.length, unowned, routes, claim: fields ? claim : null,
        signals: { pressure: "none", pin: false, recovery: false, code: false, ...signals }
    } };
}

function address(url = "https://portal.test/", listStatus = "skipped") {
    const analysis = analyzeWebsite(url);
    return { analysis, assessment: classifyRisk(analysis, listStatus), listStatus };
}

const base = address();
const recent = address("https://www.facedook.com/path");
const secret = page({ signals: { recovery: true } });
const combine = (snapshot, entry = base) =>
    combineAssessment(entry.assessment, snapshot, entry.analysis.hostname);
const types = result => result.findings.map(f => f.type);

test("opening the popup keeps the independent assessment, and page checks never mutate it", () => {
    const original = structuredClone(base);
    assert.equal(combine(null), base.assessment);
    assert.equal(combine(secret).level, "high");
    assert.deepEqual(base, original);
    assert.equal(combine(page()).level, "low");
    assert.doesNotMatch(combine(page()).description, /not checked/);
});

test("a secure other host, code hint, or urgency alone is informational", () => {
    for (const snapshot of [page({ routes: [other] }), page({ routes: [], signals: { code: true } }),
        page({ signals: { pressure: "urgent" } }), page({ routes: [{ ...post, relation: "host" }] })]) {
        assert.equal(combine(snapshot).level, "low");
        assert.deepEqual(types(combine(snapshot)), []);
    }
    assert.equal(combine(page({ routes: [other], signals: { pressure: "urgent" } })).level, "suspicious");
});

test("HTTP, an insecure context and GET each warn, with one finding per category", () => {
    const duplicate = combine(page({ routes: [get, get, http, http] }));
    assert.equal(duplicate.level, "suspicious");
    assert.deepEqual(types(duplicate), ["PAGE_HTTP_TARGET", "PAGE_GET"]);
    assert.equal(combine(page({ secure: false })).level, "suspicious");
    assert.equal(combine(page({ secure: false, routes: [] })).level, "low");
    assert.equal(combine(page({ secure: false, routes: [], signals: { code: true } })).level, "suspicious");
});

test("loopback HTTP keeps IP and port findings and replaces only the generic HTTP finding", () => {
    const local = address("http://127.0.0.1:8080/signals");
    const result = combine(page({ scheme: "http:", routes: [], unowned: 1 }), local);
    assert.equal(result.level, "suspicious");
    assert.deepEqual(types(result), ["PAGE_CONNECTION", "IP_BASED_URL", "UNUSUAL_PORT"]);
    assert.ok(types(local.assessment).includes("INSECURE_PROTOCOL"));
});

test("sign-in claims distinguish official subdomains, embedded names and conflicting services", () => {
    const snapshot = page({ claim: github });
    assert.equal(combine(snapshot, address("https://accounts.github.com/")).level, "low");
    assert.equal(combine(snapshot, address("https://github.com.access.test/")).level, "suspicious");
    assert.equal(combine(page({ claim: "conflict" })).level, "suspicious");
    assert.equal(combine(page({ claim: github, routes: [other] })).level, "suspicious");
});

test("identity warnings need supporting evidence for escalation", () => {
    for (const claim of [github, "conflict"]) {
        for (const routes of [[get], [http]]) assert.equal(combine(page({ claim, routes })).level, "high");
        const result = combine(page({ claim, signals: { pressure: "urgent" } }));
        assert.equal(result.level, "high");
        assert.ok(types(result).includes("PAGE_PRESSURE"));
    }
    assert.equal(combine(page({ claim: claimFor("facebook") }), recent).level, "high");
    assert.equal(combine(page({ claim: github }), recent).level, "suspicious");
});

test("lockout and explicit secret requests raise warnings even with incomplete metadata", () => {
    for (const signals of [{ pin: true }, { recovery: true }, { pressure: "lockout" }]) {
        const result = combine(page({ claim: "incomplete", signals }));
        assert.equal(result.level, "high");
        assert.equal(result.partial, true);
    }
    const result = combine(page({ signals: { pressure: "lockout", pin: true, recovery: true, code: true } }));
    assert.deepEqual(types(result), ["PAGE_SECRET", "PAGE_LOCKOUT"]);
    assert.match(result.description, /card PIN and a recovery phrase/);
});

test("missing scope prevents a new low verdict without erasing earlier warnings", () => {
    for (const snapshot of [{ ...page(), html: false, passwords: null }, { ...page(), passwords: "limit" },
        { ...page(), passwords: "unavailable" }, page({ ready: "loading" }), page({ unowned: 1 }),
        page({ claim: "incomplete" }), page({ routes: ["unknown"] }), page({ signals: { code: null } })]) {
        assert.equal(combine(snapshot).level, "unknown");
        assert.equal(combine(snapshot, recent).level, "suspicious");
    }
});

test("an incomplete list check stays unknown until a concrete warning is found", () => {
    for (const status of ["expired", "unavailable"]) {
        const entry = address(undefined, status);
        assert.equal(combine(page(), entry).level, "unknown");
        assert.equal(combine(page({ routes: [http] }), entry).level, "suspicious");
        assert.equal(combine(secret, entry).level, "high");
    }
});

test("exact list matches keep their label, recommendation and first finding", () => {
    const match = address(undefined, "match");
    for (const snapshot of [page(), secret, page({ routes: [get] })]) {
        const result = combine(snapshot, match);
        assert.equal(result.verdict, "Reported Phishing");
        assert.equal(result.recommendation, match.assessment.recommendation);
        assert.equal(types(result)[0], "PHISHING_LIST_MATCH");
    }
    assert.ok(types(combine(secret, match)).includes("PAGE_SECRET"));
});

function session() {
    const renders = [];
    const controller = createVerdictSession((result, analysis, status, scope) =>
        renders.push({ result, hostname: analysis?.hostname, status, scope }));
    return { ...controller, last: () => renders.at(-1), renders };
}

test("a snapshot received during list lookup cannot overwrite a later exact match", () => {
    const ui = session();
    ui.onPage("checked", secret);
    assert.equal(ui.renders.length, 0);
    ui.setAddress(address(undefined, "match"));
    assert.equal(ui.last().status, "match");
    assert.equal(ui.last().result.verdict, "Reported Phishing");
    assert.deepEqual(types(ui.last().result), ["PHISHING_LIST_MATCH", "PAGE_SECRET"]);
});

test("domain age and page results commute and repeated checks never stack findings", () => {
    const aged = applyDomainAge(recent.assessment, 1);
    const a = session(), b = session();
    for (const ui of [a, b]) ui.setAddress(recent);
    a.onPage("checked", secret);
    a.setAge(aged);
    b.setAge(aged);
    b.onPage("checked", secret);
    b.onPage("checked", secret);
    assert.deepEqual(a.last(), b.last());
    assert.deepEqual(types(a.last().result), ["RECENT_DOMAIN_WITH_BRAND_WARNING", "POTENTIAL_TYPOSQUATTING", "PAGE_SECRET"]);
    b.onPage("checked", page());
    assert.equal(b.last().result.level, "high");
    assert.equal(types(b.last().result).includes("PAGE_SECRET"), false);
});

test("failed and incomplete retries keep a stronger warning until a full recheck", () => {
    const ui = session();
    ui.setAddress(base);
    ui.onPage("failed");
    assert.equal(ui.last().result, base.assessment);
    assert.match(ui.last().scope, /Address result shown/);
    ui.onPage("checked", secret);
    for (const event of ["pending", "failed", "checked"]) {
        ui.onPage(event, event === "checked" ? { ...page(), passwords: "limit" } : null);
        assert.equal(ui.last().result.level, "high");
        assert.match(ui.last().scope, /Previous/);
    }
    ui.onPage("checked", page());
    assert.equal(ui.last().result.level, "low");
    assert.match(ui.last().scope, /Address result was Low Risk/);
});

test("navigation invalidates page evidence and blocks late list, age and page updates", () => {
    for (const ready of [true, false]) {
        const ui = session();
        if (ready) ui.setAddress(base);
        ui.onPage("checked", secret);
        ui.onPage("changed");
        const count = ui.renders.length;
        assert.equal(ui.setAddress(recent), false);
        ui.setAge(applyDomainAge(recent.assessment, 1));
        ui.onPage("checked", page());
        assert.equal(ui.renders.length, count);
        assert.equal(ui.last().result, null);
        assert.equal(ui.last().scope, "Page changed");
    }
});

test("brand typo plus a secure external POST stays suspicious without changing the address", () => {
    const before = structuredClone(recent);
    const result = combine(page({ routes: [other, other] }), recent);
    assert.equal(result.level, "suspicious");
    assert.match(result.description, /Facebook.*another host/);
    assert.equal(types(result).filter(t => t === "PAGE_EXTERNAL").length, 1);
    assert.ok(types(result).includes("POTENTIAL_TYPOSQUATTING"));
    assert.deepEqual(recent, before);
    assert.equal(combine(page(), recent).level, "suspicious");
});

test("port changes, unknown routes and unowned fields do not establish another host", () => {
    for (const routes of [[{ ...post, relation: "host" }], ["unknown"], []]) {
        const result = combine(page({ routes, unowned: routes.length ? 0 : 1 }), recent);
        assert.equal(result.level, "suspicious");
        assert.ok(!types(result).includes("PAGE_EXTERNAL"));
    }
});

test("stronger messages take priority and pressure already describes the host", () => {
    const check = signals => combine(page({ routes: [other], signals }), recent);
    assert.match(check({ pin: true }).description, /card PIN/);
    assert.match(check({ pressure: "lockout" }).description, /lockout/);
    const urgent = check({ pressure: "urgent" });
    assert.equal(urgent.level, "high");
    assert.ok(types(urgent).includes("PAGE_PRESSURE"));
    assert.ok(!types(urgent).includes("PAGE_EXTERNAL"));
});

test("identity explanations name the evidence that raised the warning", () => {
    for (const [options, reason] of [
        [{ scheme: "http:", secure: true }, /page uses HTTP/],
        [{ secure: false }, /secure context/],
        [{ routes: [http] }, /targets HTTP/],
        [{ routes: [get] }, /uses GET/],
        [{ signals: { pressure: "urgent" } }, /quickly/]
    ]) {
        const result = combine(page({ claim: github, ...options }));
        assert.match(result.description, /GitHub/);
        assert.match(result.description, reason);
    }
    assert.match(combine(page({ claim: "conflict", routes: [get] })).description, /different sign-in services.*GET/);
    assert.match(combine(page({ claim: claimFor("facebook") }), recent).description, /address.*Facebook/);
});

test("a second warning on the external route or page still escalates a typo", () => {
    for (const options of [
        { routes: [http] }, { routes: [{ ...other, method: "get" }] },
        { secure: false }, { scheme: "http:" }, { claim: github }, { claim: "conflict" }
    ]) {
        assert.equal(combine(page({ routes: [other], ...options }), recent).level, "high");
    }
});

test("an unrelated form cannot turn a secure recipient into a risky one", () => {
    for (const route of [get, { ...http, relation: "host" }, "unknown"]) {
        const result = combine(page({ routes: [other, route] }), recent);
        assert.equal(result.level, "suspicious");
        assert.ok(types(result).includes("PAGE_EXTERNAL"));
        assert.equal(result.partial, route === "unknown");
    }
});

test("a fresh secure POST clears the prior escalation without clearing the warning", () => {
    assert.equal(combine(page({ routes: [http] }), recent).level, "high");
    const fresh = combine(page({ routes: [other] }), recent);
    assert.equal(fresh.level, "suspicious");
    assert.ok(!types(fresh).includes("PAGE_HTTP_TARGET"));
    assert.match(fresh.description, /Verify the recipient/);
});

test("direct warnings outrank registration evidence without changing the address", () => {
    const aged = applyDomainAge(recent.assessment, 1);
    const before = structuredClone(aged);
    const check = signals => combineAssessment(aged, page({ signals }), recent.analysis.hostname);
    assert.match(check({ pressure: "lockout" }).description, /lockout/);
    assert.match(check({ pressure: "lockout", recovery: true }).description, /recovery phrase/);
    assert.equal(check({}).description, aged.description);
    assert.deepEqual(aged, before);
});

test("external HTTP and GET are explained independently across forms", () => {
    const check = routes => combine(page({ routes }), recent).description;
    assert.match(check([http, get]), /unencrypted HTTP/);
    assert.doesNotMatch(check([http, get]), /GET/);
    const externalGet = { ...other, method: "get" };
    assert.match(check([externalGet, { ...http, relation: "host" }]), /GET/);
    assert.doesNotMatch(check([externalGet]), /HTTP/);
    assert.equal(check([externalGet, http]), check([http, externalGet]));
});
