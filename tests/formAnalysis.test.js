import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inspectForm } from "../lab/formAnalysis.js";

const login = {
    page: "https://portal.test/sign-in",
    fieldTypes: ["email", "password"],
    action: "/session",
    method: "post"
};
const inspect = overrides => inspectForm({ ...login, ...overrides });

test("HTTPS POST and a password alone produce no transport warning", () => {
    const report = inspect({ fieldTypes: ["PASSWORD"], method: "POST" });
    assert.equal(report.status, "no-warning");
    assert.equal(report.targetScheme, "https:");
    assert.deepEqual(report.warnings, []);
});

test("HTTP action on HTTPS and HTTPS action on HTTP have separate findings", () => {
    assert.deepEqual(inspect({ action: "http://portal.test/session" }).warnings, ["HTTP_TARGET"]);
    assert.deepEqual(inspect({ page: "http://portal.test", action: "https://portal.test/session" }).warnings, ["HTTP_PAGE"]);
});

test("relative, empty, omitted and scheme-relative actions inherit HTTP", () => {
    for (const action of ["../session", "", undefined, "//portal.test/end", "/session"]) {
        const report = inspect({ action, page: "http://portal.test/dir/login" });
        assert.deepEqual(report.warnings, ["HTTP_PAGE", "HTTP_TARGET"]);
    }
});

test("GET and an omitted method can expose passwords in URLs even over HTTPS", () => {
    for (const method of ["get", "GET", undefined, ""]) {
        const report = inspect({ method });
        assert.equal(report.method, "GET");
        assert.equal(report.omitted, !method);
        assert.deepEqual(report.warnings, ["GET_PASSWORD"]);
    }
});

test("combined findings remain distinct even with multiple password fields", () => {
    const report = inspect({ fieldTypes: ["password", "password"], page: "http://portal.test/", method: "get" });
    assert.deepEqual(report.warnings, ["HTTP_PAGE", "HTTP_TARGET", "GET_PASSWORD"]);
});

test("a search form is outside the password check", () => {
    const report = inspect({ method: "get", fieldTypes: ["search"] });
    assert.equal(report.status, "no-password");
    assert.deepEqual(report.warnings, []);
});

test("an unknown destination preserves other warnings", () => {
    const report = inspect({ action: null, method: "get" });
    assert.equal(report.status, "warning");
    assert.deepEqual(report.warnings, ["GET_PASSWORD"]);
    assert.deepEqual(report.gaps, ["TARGET"]);
});

test("unsupported schemes, external fixtures and incomplete metadata never imply success", () => {
    for (const action of [null, 17, "https://", "data:,text", "https://outside.invalid",
        "javascript:void(0)", "https://user:secret@portal.test", "a\nb", "x".repeat(2049)]) {
        assert.equal(inspect({ action }).status, "incomplete");
    }
    for (const fieldTypes of [null, [], [{}], ["password", 1], Array(4), Array(65).fill("text")]) {
        assert.equal(inspect({ fieldTypes }).status, "incomplete");
    }
    assert.equal(inspect({ method: "dialog" }).status, "incomplete");
    assert.equal(inspect({ page: "bad" }).status, "incomplete");
    assert.equal(inspectForm(null).status, "incomplete");
});

test("analysis ignores values and returns no URL, query, fragment or field names", () => {
    const report = inspectForm({ ...login, page: "https://hidden.test/private?token=token123#private",
        action: "/secret", get value() { throw new Error("Unexpected value access"); },
        get fields() { throw new Error("Unexpected field access"); } });
    assert.doesNotMatch(JSON.stringify(report), /hidden|private|token123|secret|email/);
});

test("standalone lab contains no credential inputs or form submission controls", () => {
    const html = readFileSync(new URL("../lab/forms.html", import.meta.url), "utf8");
    assert.doesNotMatch(html, /<(input|textarea|form|iframe)\b/i);
    assert.match(html, /form-action 'none'/);
    assert.match(html, /default-src 'none'/);
});
