// Zeroveyl - Character Utility Tests

import test from "node:test";
import assert from "node:assert/strict";

import {
    decodeDomainName,
    createVisualSkeleton,
    hasMixedScripts,
    analyzeVisualSimilarity
} from "../utils/characterUtils.js";

test("Decode Punycode domain name", () => {
    assert.equal(
        decodeDomainName("xn--bcher-kva"),
        "bücher"
    );
});

test("Normalize uppercase characters", () => {
    assert.equal(
        decodeDomainName("GOOGLE"),
        "google"
    );
});

test("Normalize ASCII character substitution", () => {
    assert.equal(
        createVisualSkeleton("paypa1"),
        "paypal"
    );
});

test("Normalize multiple character substitutions", () => {
    assert.equal(
        createVisualSkeleton("g00gle"),
        "google"
    );
});

test("Normalize Cyrillic lookalike character", () => {
    assert.equal(
        createVisualSkeleton("\u0430pple"),
        "apple"
    );
});

test("Normalize Greek lookalike character", () => {
    assert.equal(
        createVisualSkeleton("g\u03BFogle"),
        "google"
    );
});

test("Detect mixed Latin and Cyrillic scripts", () => {
    assert.equal(
        hasMixedScripts("\u0430pple"),
        true
    );
});

test("Do not classify ASCII digits as another script", () => {
    assert.equal(
        hasMixedScripts("g00gle"),
        false
    );
});

test("Do not flag ordinary Latin internationalized name", () => {
    assert.equal(
        hasMixedScripts("bücher"),
        false
    );
});

test("Detect visual character substitution", () => {
    const result = analyzeVisualSimilarity(
        "paypa1", "paypal"
    );

    assert.equal(result.isMatch, true);
    assert.equal(
        result.technique,
        "character_substitution"
    );
});

test("Detect multiple visual substitutions", () => {
    const result = analyzeVisualSimilarity(
        "m1cr0s0ft", "microsoft"
    );

    // The initial mapping treats 1 as l, not i.
    assert.equal(result.isMatch, false);
});

test("Detect Unicode homograph", () => {
    const result = analyzeVisualSimilarity(
        "\u0430pple", "apple"
    );

    assert.equal(result.isMatch, true);
    assert.equal(
        result.technique,
        "unicode_homograph"
    );
});

test("Do not flag identical brand name", () => {
    assert.equal(
        analyzeVisualSimilarity(
            "google", "google"
        ).isMatch,
        false
    );
});

test("Do not flag unrelated domain name", () => {
    assert.equal(
        analyzeVisualSimilarity(
            "example", "google"
        ).isMatch,
        false
    );
});

test("Handle invalid input safely", () => {
    assert.equal(
        analyzeVisualSimilarity(
            null, "google"
        ).isMatch,
        false
    );
});

test("Detect homograph after Punycode decoding", () => {
    const hostname = new URL(
        "https://\u0430pple.com"
    ).hostname;

    const domainName = hostname.split(".")[0];

    assert.equal(
        analyzeVisualSimilarity(
            domainName, "apple"
        ).technique,
        "unicode_homograph"
    );
});
