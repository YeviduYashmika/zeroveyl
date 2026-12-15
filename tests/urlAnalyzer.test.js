// Zeroveyl - URL Analysis Unit Tests

import test from "node:test";
import assert from "node:assert/strict";
import { analyzeURL } from "../detection/urlAnalyzer.js";

function hasFinding(result, type) {
    return result.findings.some(
        finding => finding.type === type
    );
}

// Test 1: Normal HTTPS website
test("Normal HTTPS website", () => {
    const result = analyzeURL("https://example.com");

    assert.equal(result.status, "analyzed");
    assert.equal(result.riskScore, 0);
    assert.equal(result.findings.length, 0);
});

// Test 2: Insecure HTTP connection
test("Detect insecure HTTP connection", () => {
    const result = analyzeURL("http://example.com");

    assert.ok(hasFinding(result, "INSECURE_PROTOCOL"));
});

// Test 3: IPv4-based website
test("Detect IPv4-based URL", () => {
    const result = analyzeURL("https://192.0.2.10");

    assert.ok(hasFinding(result, "IP_BASED_URL"));
});

// Test 4: IPv6-based website
test("Detect IPv6-based URL", () => {
    const result = analyzeURL("https://[2001:db8::1]");

    assert.ok(hasFinding(result, "IP_BASED_URL"));
});

// Test 5: Excessive URL length
test("Detect unusually long URL", () => {
    const url = "https://example.com/" + "a".repeat(250);
    const result = analyzeURL(url);

    assert.ok(hasFinding(result, "LONG_URL"));
});

// Test 6: Suspicious keywords
test("Detect suspicious URL keywords", () => {
    const result = analyzeURL(
        "https://example.com/verify-account"
    );

    assert.ok(hasFinding(result, "SUSPICIOUS_KEYWORDS"));
});

// Test 7: Misleading user information
test("Detect misleading URL user information", () => {
    const result = analyzeURL(
        "https://paypal.com@example.org"
    );

    assert.ok(hasFinding(result, "URL_USERINFO"));
    assert.equal(result.hostname, "example.org");
});

// Test 8: Excessive subdomains
test("Detect excessive hostname depth", () => {
    const result = analyzeURL(
        "https://a.b.c.d.example.com"
    );

    assert.ok(hasFinding(result, "EXCESSIVE_SUBDOMAINS"));
});

// Test 9: Unusual port
test("Detect non-standard web port", () => {
    const result = analyzeURL(
        "https://example.com:8080"
    );

    assert.ok(hasFinding(result, "UNUSUAL_PORT"));
});

// Test 10: URL obfuscation
test("Detect excessive URL encoding", () => {
    const result = analyzeURL(
        "https://example.com/%61%62%63%64%65"
    );

    assert.ok(hasFinding(result, "URL_OBFUSCATION"));
});

// Test 11: Invalid URL
test("Handle invalid URL safely", () => {
    const result = analyzeURL("not-a-valid-url");

    assert.equal(result.status, "invalid");
    assert.equal(result.riskScore, null);
});

// Test 12: Unsupported protocol
test("Handle unsupported Chrome pages", () => {
    const result = analyzeURL("chrome://settings");

    assert.equal(result.status, "unsupported");
    assert.equal(result.riskScore, null);
});

// Test 13: Maximum internal score
test("Internal risk score must not exceed 100", () => {
    const url =
        "http://user@192.0.2.10:8080/verify/" +
        "%61%62%63%64%65" +
        "a".repeat(250);

    const result = analyzeURL(url);

    assert.ok(result.riskScore >= 0);
    assert.ok(result.riskScore <= 100);
});

// Test 14: Standard HTTPS port
test("Standard HTTPS port should not be flagged", () => {
    const result = analyzeURL(
        "https://example.com:443"
    );

    assert.equal(
        hasFinding(result, "UNUSUAL_PORT"),
        false
    );
});