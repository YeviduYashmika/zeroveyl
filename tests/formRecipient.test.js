import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectForm } from "../lab/formAnalysis.js";

const page = "https://portal.test/login";
const provider = "https://id.partner.test/session";
const inspect = (action, overrides = {}) => inspectForm({
    page, action, fieldTypes: ["password"], method: "POST", ...overrides
});

test("same origin covers relative paths, missing actions and normalized default ports", () => {
    for (const action of ["", undefined, "../account", "//PORTAL.test:443/session", "?return=other.test"]) {
        assert.equal(inspect(action).recipient, "same-origin");
    }
});

test("a non-default port or a protocol change creates a separate origin on the same host", () => {
    assert.equal(inspect("https://portal.test:8443/").recipient, "same-host");
    const result = inspect("http://portal.test/session");
    assert.equal(result.recipient, "same-host");
    assert.deepEqual(result.warnings, ["HTTP_TARGET"]);
});

test("subdomains and sibling hosts can share a registrable domain", () => {
    const target = "https://id.portal.test/session";
    assert.equal(inspect(target).recipient, "same-domain");
    assert.equal(inspect(target, { page: "https://app.portal.test/" }).recipient, "same-domain");
});

test("a different HTTPS domain triggers review independently of the transport result", () => {
    const report = inspect("https://access.test/session");
    assert.equal(report.recipient, "external");
    assert.equal(report.status, "no-warning");
    assert.deepEqual(report.warnings, []);
});

test("only the exact fictional provider route qualifies after URL normalization", () => {
    assert.equal(inspect(provider).recipient, "expected-external");
    assert.equal(inspect("//ID.PARTNER.TEST:443/session").recipient, "expected-external");
    for (const action of [provider + "?extra=1", provider + "#extra", provider + "/",
        "https://id.partner.test:8443/session", "https://other.partner.test/session",
        "https://id.partner.test.access.test/session", "http://id.partner.test/session"]) {
        assert.equal(inspect(action).recipient, "external");
    }
});

test("the fixture agreement cannot be transferred to a different source, method or form type", () => {
    for (const overrides of [{ page: page + "/extra" }, { page: "https://other.test/login" },
        { page: "http://portal.test/login" }, { method: "GET" }, { method: undefined },
        { fieldTypes: ["search"] }, { fieldTypes: null }]) {
        assert.equal(inspect(provider, overrides).recipient, "external");
    }
    assert.equal(inspect("https://other.test/", { expected: true }).recipient, "external");
});

test("the original domain in another site's subdomain is identified at label boundaries", () => {
    for (const target of ["portal.test.access.test", "a.portal.test.b.access.test"]) {
        assert.equal(inspect("https://" + target + "/session").recipient, "embedded-domain");
    }
    for (const target of ["myportal.test.access.test", "portal.testing.access.test", "access.test/portal.test"]) {
        assert.equal(inspect("https://" + target).recipient, "external");
    }
});

test("query text cannot make a same-origin form appear external or prove the recipient is expected", () => {
    assert.equal(inspect("/login?next=" + provider).recipient, "same-origin");
    assert.equal(inspect("https://access.test/?ref=" + page).recipient, "external");
});

test("HTTP and GET warnings survive a cross-domain result", () => {
    const result = inspect("http://access.test/s", { page: "http://portal.test/", method: "get" });
    assert.equal(result.recipient, "external");
    assert.deepEqual(result.warnings, ["HTTP_PAGE", "HTTP_TARGET", "GET_PASSWORD"]);
});

test("missing or rejected addresses never gain a recipient match", () => {
    for (const action of [null, "file:///demo", "https://id.partner.test@access.test/", "https://example.org/"]) {
        assert.equal(inspect(action).recipient, "unknown");
    }
    const result = inspect(null, { method: "GET" });
    assert.equal(result.recipient, "unknown");
    assert.deepEqual(result.warnings, ["GET_PASSWORD"]);
    assert.equal(inspect(provider, { page: "invalid" }).recipient, "unknown");
});

test("recipient analysis remains separate from password checks on search forms", () => {
    const result = inspect("https://access.test/results", { method: "GET", fieldTypes: ["search"] });
    assert.equal(result.status, "no-password");
    assert.equal(result.recipient, "external");
});

test("recipient output omits the original host, path, query, fragment and field values", () => {
    const report = inspectForm({
        page, method: "post", fieldTypes: ["password"], action: "https://elsewhere.test/private?token=secret#hidden",
        get value() { throw new Error("Unexpected value read"); }
    });
    assert.equal(report.recipient, "external");
    assert.doesNotMatch(JSON.stringify(report), /portal|elsewhere|private|token|secret|hidden/);
});
