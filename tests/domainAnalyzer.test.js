// Zeroveyl - Domain Analysis Tests

import test from "node:test";
import assert from "node:assert/strict";

import { analyzeDomain } from "../detection/domainAnalyzer.js";

function getTypoFinding(result) {

    return result.findings.find(
        finding =>
            finding.type === "POTENTIAL_TYPOSQUATTING" ||
            finding.relatedTypes?.includes(
                "POTENTIAL_TYPOSQUATTING"
            )
    );
}

test("Detect Google character insertion", () => {

    const result = analyzeDomain(
        "https://gooogle.com"
    );

    assert.equal(
        getTypoFinding(result)?.brand, "Google"
    );
});

test("Detect Microsoft character deletion", () => {

    const result = analyzeDomain(
        "https://microsft.com"
    );

    assert.equal(
        getTypoFinding(result)?.brand, "Microsoft"
    );
});

test("Detect PayPal character substitution", () => {

    const result = analyzeDomain(
        "https://paypa1.com"
    );

    assert.equal(
        getTypoFinding(result)?.brand, "PayPal"
    );
});

test("Detect Amazon character transposition", () => {

    const result = analyzeDomain(
        "https://amazno.com"
    );

    const finding = getTypoFinding(result);

    assert.equal(finding?.brand, "Amazon");

    assert.equal(
        finding?.technique,
        "character_transposition"
    );
});

test("Do not flag official Google domain", () => {

    const result = analyzeDomain(
        "https://google.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Do not flag official PayPal subdomain", () => {

    const result = analyzeDomain(
        "https://login.paypal.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Do not flag official Amazon regional domain", () => {

    const result = analyzeDomain(
        "https://amazon.co.uk"
    );

    assert.equal(result.findings.length, 0);
});

test("Do not flag unrelated normal domain", () => {

    const result = analyzeDomain(
        "https://example.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Skip IP-based website", () => {

    const result = analyzeDomain(
        "http://127.0.0.1"
    );

    assert.equal(result.status, "skipped");
    assert.equal(result.findings.length, 0);
});

test("Handle unsupported protocol", () => {

    const result = analyzeDomain(
        "chrome://settings"
    );

    assert.equal(result.status, "unavailable");
});

test("Handle invalid URL safely", () => {

    const result = analyzeDomain("invalid-url");

    assert.equal(result.status, "unavailable");
});

test("Provide explainable domain findings", () => {

    const result = analyzeDomain(
        "https://paypa1.com"
    );

    const finding = getTypoFinding(result);

    assert.ok(finding);
    assert.ok(finding.message.length > 0);
    assert.ok(finding.officialDomains.includes("paypal.com"));

    assert.equal(
        finding.detectedDomain,
        "paypa1.com"
    );
});

test("Skip fuzzy matching for short brand keywords", () => {

    const result = analyzeDomain(
        "https://dh1.com"
    );

    assert.equal(result.findings.length, 0);
});




test("Detect multiple ASCII character substitutions", () => {

    const result = analyzeDomain(
        "https://g00gle.com"
    );

    const finding = result.findings.find(
        item =>
            item.type === "VISUAL_CHARACTER_SUBSTITUTION"
    );

    assert.equal(finding?.brand, "Google");
});

test("Detect Cyrillic Unicode homograph", () => {

    const result = analyzeDomain(
        "https://\u0430pple.com"
    );

    const finding = result.findings.find(
        item => item.type === "POTENTIAL_HOMOGRAPH"
    );

    assert.equal(finding?.brand, "Apple");
    assert.equal(finding?.mixedScripts, true);
});

test("Detect Greek Unicode homograph", () => {

    const result = analyzeDomain(
        "https://g\u03BFogle.com"
    );

    const finding = result.findings.find(
        item => item.type === "POTENTIAL_HOMOGRAPH"
    );

    assert.equal(finding?.brand, "Google");
});

test("Avoid duplicate findings for related evidence", () => {

    const result = analyzeDomain(
        "https://paypa1.com"
    );

    assert.equal(result.findings.length, 1);

    assert.ok(
        result.findings[0].relatedTypes.includes(
            "POTENTIAL_TYPOSQUATTING"
        )
    );

    assert.equal(
        result.findings[0].type,
        "VISUAL_CHARACTER_SUBSTITUTION"
    );
});

test("Do not flag unrelated internationalized domain", () => {

    const result = analyzeDomain(
        "https://bücher.de"
    );

    assert.equal(result.findings.length, 0);
});

test("Do not flag recognized official Apple domain", () => {

    const result = analyzeDomain(
        "https://apple.com"
    );

    assert.equal(result.findings.length, 0);
});


test("Detect exact brand name on unrelated domain", () => {

    const result = analyzeDomain(
        "https://paypal.net"
    );

    assert.equal(
        result.findings[0]?.type,
        "BRAND_DOMAIN_MISMATCH"
    );

    assert.equal(
        result.findings[0]?.brand,
        "PayPal"
    );
});

test("Detect brand with login keyword", () => {

    const result = analyzeDomain(
        "https://paypal-login.com"
    );

    assert.equal(
        result.findings[0]?.type,
        "BRAND_KEYWORD_COMBINATION"
    );
});

test("Detect concatenated brand impersonation", () => {

    const result = analyzeDomain(
        "https://googleverify.com"
    );

    assert.equal(
        result.findings[0]?.brand,
        "Google"
    );

    assert.equal(
        result.findings[0]?.type,
        "BRAND_KEYWORD_COMBINATION"
    );
});

test("Detect misleading PayPal subdomain", () => {

    const result = analyzeDomain(
        "https://paypal.com.example.org"
    );

    assert.equal(
        result.findings[0]?.type,
        "MISLEADING_SUBDOMAIN"
    );

    assert.equal(
        result.findings[0]?.detectedDomain,
        "example.org"
    );
});

test("Detect deeply nested misleading subdomain", () => {

    const result = analyzeDomain(
        "https://login.google.com.example.org"
    );

    assert.equal(
        result.findings[0]?.brand,
        "Google"
    );

    assert.equal(
        result.findings[0]?.type,
        "MISLEADING_SUBDOMAIN"
    );
});

test("Avoid false positive from pineapple domain", () => {

    const result = analyzeDomain(
        "https://pineapple.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Preserve sensitive keyword evidence", () => {

    const result = analyzeDomain(
        "https://secure-paypal-login.com"
    );

    const finding = result.findings[0];

    assert.ok(
        finding.sensitiveKeywords.includes("secure")
    );

    assert.ok(
        finding.sensitiveKeywords.includes("login")
    );
});

test("Do not flag official Microsoft login domain", () => {

    const result = analyzeDomain(
        "https://login.microsoftonline.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Do not flag official Google account domain", () => {

    const result = analyzeDomain(
        "https://accounts.google.com"
    );

    assert.equal(result.findings.length, 0);
});

test("Detect short brand with sensitive keyword", () => {

    const result = analyzeDomain(
        "https://dhl-tracking-login.com"
    );

    assert.equal(
        result.findings[0]?.brand,
        "DHL"
    );

    assert.equal(
        result.findings[0]?.type,
        "BRAND_KEYWORD_COMBINATION"
    );
});
