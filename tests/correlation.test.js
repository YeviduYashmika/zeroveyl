import test from "node:test";
import assert from "node:assert/strict";
import { analyzeBaseline, analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { applyDomainAge } from "../detection/domainAge.js";
import { assessWebsite } from "../detection/assessWebsite.js";
import { compareRules } from "../scripts/evaluation/metrics.js";
import { scenarios } from "../scripts/evaluation/cases.js";

const brand = "https://paypal.example.test/verify";
const mixed = "https://a1b2c3.test/login";
const insecure = "http://example.test/login";
const verdict = url => classifyRisk(analyzeWebsite(url));

test("A dedicated account endpoint and an unrelated exact brand label warn together", () => {
    const result = analyzeWebsite(brand);
    assert.equal(classifyRisk(analyzeBaseline(brand)).level, "low");
    assert.equal(result.correlation, "BRAND_SUBDOMAIN_ACTION");
    assert.equal(result.findings[0].brand, "PayPal");
    assert.ok(result.findings[0].officialDomains.includes("paypal.com"));
    assert.equal(classifyRisk(result).level, "suspicious");
    assert.equal(verdict("https://login.paypal.example.org/").level, "suspicious");
});

test("Account endpoints are case insensitive and support up to two ASCII decoding passes", () => {
    for (const path of ["Verify", "%76erify", "%2576erify", "login.php", "SIGN-IN/next"]) {
        assert.equal(verdict("https://paypal.example.test/" + path).level, "suspicious");
    }
    for (const path of ["%252576erify", "docs/login", "verify-news", "verification-guide", "bad%zz"]) {
        assert.equal(verdict("https://paypal.example.test/" + path).level, "low");
    }
});

test("Mixed characters or segmented labels need corroborating account activity", () => {
    for (const url of [mixed, "https://box123456.test/password", "https://verify-my-access-now.test/verify"]) {
        assert.equal(analyzeWebsite(url).correlation, "DOMAIN_SHAPE_ACTION");
        assert.equal(verdict(url).level, "suspicious");
    }
    for (const url of ["https://a1b2c3.test/", "https://a1b2c3-x-y-z.test/",
        "https://news-and-events-today.test/login", "https://a1b2c3.test/docs/verify"]) {
        assert.equal(verdict(url).level, "low");
    }
});

test("HTTP plus an account action explains unsafe transport without claiming a list match", () => {
    assert.equal(verdict("http://example.test/").level, "low");
    assert.equal(verdict("https://example.test/login").level, "low");
    const result = verdict(insecure);
    assert.equal(result.verdict, "Suspicious");
    assert.match(result.recommendation, /HTTPS/);
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0].type, "HTTP_ACCOUNT_ACTION");
});

test("Common legitimate services, SSO returns and documentation have no new warnings", () => {
    const controls = [
        "https://paypal.paypal.com/verify", "https://login.microsoftonline.com/",
        "https://accounts.google.com/signin", "https://pineapple.example.test/verify",
        "https://docs.example.test/accounts/login", "http://example.test/docs/login",
        "https://shop.test/login?next=https%3A%2F%2Fother.test%2F",
        "https://example.test/sign-in?redirect_uri=http://localhost/",
        "https://paypal.example.test/?next=/login#verify",
        "https://example.test/search?q=paypal+login",
        "https://example.test/%76erify", "https://node-123456.example.test/login",
        "https://a1b2c3.github.io/login", "https://bücher.de/login",
        "https://550e8400-e29b-41d4-a716-446655440000.test/login",
        "https://events-2026-10-15.test/login"
    ];
    for (const url of controls) {
        assert.equal(verdict(url).level, "low", url);
        assert.deepEqual(analyzeWebsite(url), analyzeBaseline(url));
    }
});

test("Several overlapping clues yield one warning and do not compound into High Risk", () => {
    const result = analyzeWebsite("http://paypal.a1b2c3.test:8080/login/verify");
    assert.equal(result.riskScore, 30);
    assert.equal(result.findings.reduce((n, f) => n + f.score, 0), result.riskScore);
    assert.deepEqual(result.findings.map(f => f.type),
        ["BRAND_SUBDOMAIN_ACTION", "INSECURE_PROTOCOL", "UNUSUAL_PORT"]);
    assert.equal(classifyRisk(result).level, "suspicious");
});

test("Phase 4.7 warnings, unsupported pages and credential-bearing addresses are preserved", () => {
    for (const url of ["chrome://settings", "invalid", "https://user@paypal.example.test/verify",
        "https://paypal.com.example.org/verify", "http://g00gle.com/login",
        "https://paypal-login.com/verify", "http://127.0.0.1/login", brand + "?q=" + "a".repeat(4096)]) {
        assert.deepEqual(analyzeWebsite(url), analyzeBaseline(url));
    }
});

test("New evidence survives an unavailable list while exact matches take precedence", async () => {
    const { assessment } = await assessWebsite(brand, async () => { throw new Error(); });
    assert.equal(assessment.level, "suspicious");
    const match = classifyRisk(analyzeWebsite(brand), "match");
    assert.equal(match.verdict, "Reported Phishing");
    assert.equal(match.findings[0].type, "PHISHING_LIST_MATCH");
    assert.equal(match.findings[1].type, "BRAND_SUBDOMAIN_ACTION");
    assert.equal(classifyRisk(analyzeWebsite(mixed), "expired").level, "suspicious");
});

test("Only a real brand finding qualifies for the optional recent-domain escalation", () => {
    assert.equal(applyDomainAge(verdict(brand), 3).level, "high");
    assert.equal(applyDomainAge(verdict(brand), 30).level, "suspicious");
    assert.equal(applyDomainAge(verdict(mixed), 3).level, "suspicious");
    assert.equal(applyDomainAge(verdict(insecure), 3).level, "suspicious");
});

test("Scoring ignores return targets and does not expose URL secrets or request data", t => {
    const blocked = t.mock.method(globalThis, "fetch", () => { throw new Error(); });
    const result = analyzeWebsite(brand + "?next=https://other.test/privateKey#SecretValue");
    assert.deepEqual(result, analyzeWebsite(brand));
    assert.doesNotMatch(JSON.stringify(result), /privateKey|SecretValue|other\.test/);
    assert.equal(blocked.mock.callCount(), 0);
});

test("Paired evaluation reconciles gains and false alarms, without printing addresses", () => {
    const report = compareRules([
        { url: brand, label: "phishing" },
        { url: mixed, label: "benign" },
        { url: "https://example.test/login", label: "benign" }
    ]);
    assert.equal(report.baseline.tp, 0);
    assert.equal(report.baseline.fp, 0);
    assert.equal(report.current.tp, 1);
    assert.equal(report.current.fp, 1);
    assert.equal(report.added.DOMAIN_SHAPE_ACTION.benign, 1);
    assert.equal(report.added.BRAND_SUBDOMAIN_ACTION.phishing, 1);
    assert.doesNotMatch(JSON.stringify(report), /\.test|https:/);
});

test("The original teaching scenarios retain all existing warnings", () => {
    for (const { url } of scenarios) {
        const prior = classifyRisk(analyzeBaseline(url));
        if (prior.level !== "low") assert.deepEqual(verdict(url), prior);
    }
});
