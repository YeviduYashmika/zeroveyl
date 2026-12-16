// Zeroveyl - String Similarity Tests

import test from "node:test";
import assert from "node:assert/strict";

import {
    levenshteinDistance,
    calculateSimilarity,
    isAdjacentTransposition
} from "../utils/stringSimilarity.js";

test("Identical strings have zero edit distance", () => {
    assert.equal(
        levenshteinDistance("google", "google"), 0
    );
});

test("Detect character insertion", () => {
    assert.equal(
        levenshteinDistance("google", "gooogle"), 1
    );
});

test("Detect character deletion", () => {
    assert.equal(
        levenshteinDistance("microsoft", "microsft"), 1
    );
});

test("Detect character substitution", () => {
    assert.equal(
        levenshteinDistance("paypal", "paypa1"), 1
    );
});

test("Standard Levenshtein treats a swap as two edits", () => {
    assert.equal(
        levenshteinDistance("amazon", "amazno"), 2
    );
});

test("Handle case-insensitive comparison", () => {
    assert.equal(
        levenshteinDistance("Google", "GOOGLE"), 0
    );
});

test("Handle empty string", () => {
    assert.equal(
        levenshteinDistance("", "google"), 6
    );
});

test("Identical strings have full similarity", () => {
    assert.equal(
        calculateSimilarity("paypal", "paypal"), 1
    );
});

test("Calculate normalized similarity correctly", () => {
    const result = calculateSimilarity(
        "paypal", "paypa1"
    );

    assert.ok(Math.abs(result - 5 / 6) < 0.000001);
});

test("Handle two empty strings", () => {
    assert.equal(calculateSimilarity("", ""), 1);
});

test("Detect adjacent character transposition", () => {
    assert.equal(
        isAdjacentTransposition("amazon", "amazno"),
        true
    );
});

test("Reject identical strings as transposition", () => {
    assert.equal(
        isAdjacentTransposition("google", "google"),
        false
    );
});

test("Reject non-adjacent character swaps", () => {
    assert.equal(
        isAdjacentTransposition("abcdef", "fbcdea"),
        false
    );
});

test("Reject different length strings as transposition", () => {
    assert.equal(
        isAdjacentTransposition("google", "gooogle"),
        false
    );
});

test("Reject invalid input types", () => {
    assert.throws(
        () => levenshteinDistance(null, "google"),
        TypeError
    );
});