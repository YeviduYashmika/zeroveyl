// Zeroveyl - Threat Classification Unit Tests

import test from "node:test";
import assert from "node:assert/strict";

import { analyzeURL } from "../detection/urlAnalyzer.js";
import { classifyRisk } from "../detection/riskEngine.js";

// Test 1: Low Risk
test("Classify normal website as Low Risk", () => {
    const analysis = analyzeURL("https://example.com");
    const result = classifyRisk(analysis);

    assert.equal(result.level, "low");
    assert.equal(result.verdict, "Low Risk");
});

// Test 2: Suspicious
test("Classify suspicious URL correctly", () => {
    const analysis = analyzeURL(
        "http://192.0.2.10/verify-account"
    );

    const result = classifyRisk(analysis);

    assert.equal(result.level, "suspicious");
    assert.equal(result.verdict, "Suspicious");
});

// Test 3: High Risk
test("Classify high-risk URL correctly", () => {
    const analysis = analyzeURL(
        "http://paypal.com@192.0.2.10/verify-account"
    );

    const result = classifyRisk(analysis);

    assert.equal(result.level, "high");
    assert.equal(result.verdict, "High Risk");
});

// Test 4: Unknown website
test("Classify unsupported website as Unknown", () => {
    const analysis = analyzeURL("chrome://settings");
    const result = classifyRisk(analysis);

    assert.equal(result.level, "unknown");
});

// Test 5: Missing analysis
test("Handle missing analysis safely", () => {
    const result = classifyRisk(null);

    assert.equal(result.level, "unknown");
});

// Test 6: Legitimate login page
test("Login keyword alone should not cause high risk", () => {
    const analysis = analyzeURL(
        "https://github.com/login"
    );

    const result = classifyRisk(analysis);

    assert.equal(result.level, "low");
});

// Test 7: Explainable results
test("Provide findings and recommended action", () => {
    const analysis = analyzeURL(
        "http://192.0.2.10/verify-account"
    );

    const result = classifyRisk(analysis);

    assert.ok(result.findings.length > 0);
    assert.ok(result.recommendation.length > 0);
    assert.ok(result.description.length > 0);
});

// Test 8: Classification boundaries
test("Verify classification thresholds", () => {
    const cases = [
        [0, "low"],
        [29, "low"],
        [30, "suspicious"],
        [59, "suspicious"],
        [60, "high"],
        [100, "high"]
    ];

    for (const [riskScore, expectedLevel] of cases) {
        const result = classifyRisk({
            status: "analyzed",
            riskScore,
            findings: []
        });

        assert.equal(result.level, expectedLevel);
    }
});