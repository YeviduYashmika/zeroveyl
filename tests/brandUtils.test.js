// Zeroveyl - Brand Utility Tests

import test from "node:test";
import assert from "node:assert/strict";

import {
    findBrandSensitiveKeywords,
    hasMisleadingSubdomain,
    analyzeBrandIdentity
} from "../utils/brandUtils.js";

import {
    extractDomainInfo
} from "../utils/domainUtils.js";

import {
    TRUSTED_BRANDS
} from "../data/trustedBrands.js";

const paypal = TRUSTED_BRANDS.find(
    brand => brand.id === "paypal"
);

test("Detect hyphenated brand keyword combination", () => {

    assert.deepEqual(
        findBrandSensitiveKeywords(
            "paypal-login", "paypal"
        ),
        ["login"]
    );
});

test("Detect concatenated brand keyword combination", () => {

    assert.deepEqual(
        findBrandSensitiveKeywords(
            "paypalverify", "paypal"
        ),
        ["verify"]
    );
});

test("Detect sensitive keyword before brand", () => {

    assert.deepEqual(
        findBrandSensitiveKeywords(
            "securepaypal", "paypal"
        ),
        ["secure"]
    );
});

test("Detect multiple sensitive keywords", () => {

    const result = findBrandSensitiveKeywords(
        "secure-paypal-login",
        "paypal"
    );

    assert.ok(result.includes("secure"));
    assert.ok(result.includes("login"));
});

test("Reject unrelated substring matches", () => {

    assert.deepEqual(
        findBrandSensitiveKeywords(
            "pineapple", "apple"
        ),
        []
    );
});

test("Reject brand without sensitive keywords", () => {

    assert.deepEqual(
        findBrandSensitiveKeywords(
            "applewood", "apple"
        ),
        []
    );
});

test("Detect misleading official domain in subdomain", () => {

    assert.equal(
        hasMisleadingSubdomain(
            "login.paypal.com",
            ["paypal.com"]
        ),
        true
    );
});

test("Reject partial domain boundary matches", () => {

    assert.equal(
        hasMisleadingSubdomain(
            "notpaypal.com",
            ["paypal.com"]
        ),
        false
    );
});

test("Handle empty subdomain safely", () => {

    assert.equal(
        hasMisleadingSubdomain(
            "",
            ["paypal.com"]
        ),
        false
    );
});

test("Detect exact brand domain mismatch", () => {

    const result = analyzeBrandIdentity(
        extractDomainInfo("https://paypal.net"),
        paypal
    );

    assert.equal(
        result?.type,
        "BRAND_DOMAIN_MISMATCH"
    );
});

test("Detect brand combined with sensitive keyword", () => {

    const result = analyzeBrandIdentity(
        extractDomainInfo(
            "https://paypal-login.com"
        ),
        paypal
    );

    assert.equal(
        result?.type,
        "BRAND_KEYWORD_COMBINATION"
    );
});

test("Do not flag recognized official domain", () => {

    const result = analyzeBrandIdentity(
        extractDomainInfo(
            "https://login.paypal.com"
        ),
        paypal
    );

    assert.equal(result, null);
});

test("Handle missing domain information", () => {

    assert.equal(
        analyzeBrandIdentity(null, paypal),
        null
    );
});

test("Detect misleading subdomain identity", () => {

    const result = analyzeBrandIdentity(
        extractDomainInfo(
            "https://paypal.com.example.org"
        ),
        paypal
    );

    assert.equal(
        result?.type,
        "MISLEADING_SUBDOMAIN"
    );
});
