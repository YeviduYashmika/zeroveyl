import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectForm } from "../lab/formAnalysis.js";

const original = {
    title: "Portal Desk | Sign in", heading: "Sign in to Portal Desk",
    page: "https://portal.test/login", action: "/session",
    method: "POST", fieldTypes: ["password"]
};
const provider = "https://id.partner.test/session";
const check = overrides => inspectForm({ ...original, ...overrides });
const identity = overrides => check(overrides).identity;

test("both fictional identities match their own registered domains", () => {
    assert.equal(identity({}).status, "aligned");
    const other = identity({ title: "Cedar Mail | Sign in", heading: "Sign in to Cedar Mail",
        page: "https://cedar.test/login", action: "//account.cedar.test/session" });
    assert.equal(other.brand, "Cedar Mail");
    assert.equal(other.expectedDomain, "cedar.test");
    assert.equal(other.status, "aligned");
});

test("one exact phrase suffices with case and whitespace normalization", () => {
    assert.equal(identity({ title: null, heading: "  SIGN in  TO portal desk  " }).status, "aligned");
    assert.equal(identity({ title: " Portal Desk  | Sign in ", heading: null }).status, "aligned");
});

test("article mentions, unknown brands, noisy strings and URLs do not assert identity", () => {
    for (const title of ["Portal Desk", "Portal Desk | Sign in help", "How to sign in to Portal Desk",
        "Sign in to Portal Desks", "Sign in to Unlisted", "portal.test", " ".repeat(161) + original.title,
        null, 4, {}]) {
        assert.equal(identity({ title, heading: "Welcome" }).status, "no-claim");
    }
    assert.equal(inspectForm(null).identity.status, "no-claim");
});

test("conflicting title and heading do not select a winner even on the provider route", () => {
    const item = identity({ action: provider, heading: "Sign in to Cedar Mail" });
    assert.equal(item.status, "conflict");
    assert.equal(item.brand, null);
});

test("a matching recipient cannot authenticate an unrelated page", () => {
    const item = identity({ page: "https://elsewhere.test/", action: "https://portal.test/session" });
    assert.equal(item.status, "page-mismatch");
    assert.equal(item.recipient, "match");
});

test("a misleading host can be same-origin with HTTPS POST and still contradict the claim", () => {
    const item = check({ page: "https://portal.test.access.test/login" });
    assert.equal(item.recipient, "same-origin");
    assert.equal(item.status, "no-warning");
    assert.equal(item.identity.status, "both-mismatch");
});

test("a matching page cannot approve an unrelated recipient", () => {
    for (const action of ["https://access.test/session", "//portal.test.access.test/", "//myportal.test/",
        "//access.test/?next=portal.test"]) {
        assert.equal(identity({ action }).status, "recipient-mismatch");
    }
});

test("a domain match is independent of connection and method warnings", () => {
    const item = check({ page: "http://portal.test/login", method: "get" });
    assert.equal(item.identity.status, "aligned");
    assert.deepEqual(item.warnings, ["HTTP_PAGE", "HTTP_TARGET", "GET_PASSWORD"]);
});

test("the expected provider applies only to the configured brand and route", () => {
    assert.equal(identity({ action: provider }).status, "provider");
    const other = check({ action: provider, title: "Cedar Mail | Sign in", heading: "Sign in to Cedar Mail" });
    assert.equal(other.recipient, "expected-external");
    assert.equal(other.identity.status, "both-mismatch");
    assert.equal(identity({ action: provider + "?extra=1" }).status, "recipient-mismatch");
});

test("GET removes the provider exception and retains the exposure warning", () => {
    const item = check({ action: provider, method: "GET" });
    assert.equal(item.identity.status, "recipient-mismatch");
    assert.deepEqual(item.warnings, ["GET_PASSWORD"]);
});

test("unknown target is incomplete on a matching page and preserves a known mismatch", () => {
    assert.equal(identity({ action: null }).status, "incomplete");
    const item = identity({ action: null, page: "https://other.test/login" });
    assert.equal(item.status, "page-mismatch");
    assert.equal(item.recipient, "unknown");
});

test("ineligible addresses cannot produce an identity match", () => {
    for (const page of ["data:,test", "https://example.org/", "https://me@portal.test/", null]) {
        assert.equal(identity({ page }).status, "incomplete");
    }
});

test("an ordinary search still skips password checks even with a brand mismatch", () => {
    const item = check({ page: "https://other.test/search", method: "get", fieldTypes: ["search"] });
    assert.equal(item.status, "no-password");
    assert.equal(item.identity.status, "both-mismatch");
    assert.deepEqual(item.warnings, []);
});

test("only known catalog information appears in identity output", () => {
    const item = inspectForm({ ...original, heading: "personal heading", page: "https://private.test/hidden",
        action: "https://recipient.test/session?key=privateData", get value() { throw new Error("Read value"); } });
    assert.equal(item.identity.brand, "Portal Desk");
    assert.doesNotMatch(JSON.stringify(item), /personal|heading|private|hidden|recipient\.test|key=|Sign in/);
});
