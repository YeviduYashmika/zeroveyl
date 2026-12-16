// Zeroveyl - Combined Analysis Engine Tests

import test from "node:test";
import assert from "node:assert/strict";

import {
    analyzeWebsite
} from "../detection/analysisEngine.js";

import {
    classifyRisk
} from "../detection/riskEngine.js";

test("Analyze normal website successfully", () => {

    const result = analyzeWebsite(
        "https://example.com"
    );

    assert.equal(result.status, "analyzed");
    assert.equal(result.findings.length, 0);

    assert.equal(
        classifyRisk(result).level,
        "low"
    );
});

test("Preserve registrable domain information", () => {

    const result = analyzeWebsite(
        "https://login.amazon.co.uk"
    );

    assert.equal(
        result.domainInfo.registrableDomain,
        "amazon.co.uk"
    );
});

test("Classify potential typosquatting as Suspicious", () => {

    const result = analyzeWebsite(
        "https://gooogle.com"
    );

    assert.equal(
        classifyRisk(result).level,
        "suspicious"
    );
});

test("Classify visual substitution as Suspicious", () => {

    const result = analyzeWebsite(
        "https://g00gle.com"
    );

    assert.equal(
        classifyRisk(result).level,
        "suspicious"
    );
});

test("Classify misleading subdomain as High Risk", () => {

    const result = analyzeWebsite(
        "https://paypal.com.example.org"
    );

    assert.equal(
        classifyRisk(result).level,
        "high"
    );
});

test("Combine URL and domain evidence", () => {

    const result = analyzeWebsite(
        "http://g00gle.com"
    );

    assert.ok(
        result.findings.some(
            finding => finding.source === "url"
        )
    );

    assert.ok(
        result.findings.some(
            finding => finding.source === "domain"
        )
    );

    assert.equal(
        classifyRisk(result).level,
        "high"
    );
});

test("Avoid overlapping brand keyword evidence", () => {

    const result = analyzeWebsite(
        "https://paypal-login.com"
    );

    assert.ok(
        result.findings.some(
            finding =>
                finding.type === "BRAND_KEYWORD_COMBINATION"
        )
    );

    assert.equal(
        result.findings.some(
            finding =>
                finding.type === "SUSPICIOUS_KEYWORDS"
        ),
        false
    );

    assert.equal(
        classifyRisk(result).level,
        "suspicious"
    );
});

test("Preserve consolidated domain evidence", () => {

    const result = analyzeWebsite(
        "https://paypa1.com"
    );

    const domainFindings = result.findings.filter(
        finding => finding.source === "domain"
    );

    assert.equal(domainFindings.length, 1);

    assert.ok(
        domainFindings[0].relatedTypes.includes(
            "POTENTIAL_TYPOSQUATTING"
        )
    );
});

test("Prioritize high severity findings", () => {

    const result = analyzeWebsite(
        "http://g00gle.com"
    );

    assert.equal(
        result.findings[0].severity,
        "high"
    );
});

test("Combined internal risk cannot exceed 100", () => {

    const result = analyzeWebsite(
        "http://user@g00gle.com:8080/verify-account/" +
        "a".repeat(250)
    );

    assert.equal(result.riskScore, 100);
});

test("Misleading user information is at least Suspicious", () => {

    const result = analyzeWebsite(
        "https://paypal.com@example.org"
    );

    assert.equal(
        classifyRisk(result).level,
        "suspicious"
    );
});

test("Preserve URL analysis when domain analysis is skipped", () => {

    const result = analyzeWebsite(
        "http://127.0.0.1/verify-account"
    );

    assert.equal(result.status, "analyzed");

    assert.equal(
        result.engineStatus.domain,
        "skipped"
    );

    assert.equal(
        classifyRisk(result).level,
        "suspicious"
    );
});

test("Unsupported browser page remains Unknown", () => {

    const result = analyzeWebsite(
        "chrome://settings"
    );

    assert.equal(
        classifyRisk(result).level,
        "unknown"
    );
});

test("Invalid URL remains Unknown", () => {

    const result = analyzeWebsite("invalid-url");

    assert.equal(
        classifyRisk(result).level,
        "unknown"
    );
});

test("Recognized brand login remains Low Risk", () => {

    const result = analyzeWebsite(
        "https://github.com/login"
    );

    assert.equal(
        classifyRisk(result).level,
        "low"
    );
});

test("Reject malformed risk assessment", () => {

    const result = classifyRisk({
        status: "analyzed",
        riskScore: NaN,
        findings: []
    });

    assert.equal(result.level, "unknown");
});