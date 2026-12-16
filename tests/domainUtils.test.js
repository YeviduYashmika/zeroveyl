// Zeroveyl - Domain Utility Tests

import test from "node:test";
import assert from "node:assert/strict";

import {
    extractDomainInfo,
    isOfficialDomain
} from "../utils/domainUtils.js";

test("Extract normal registrable domain", () => {
    const result = extractDomainInfo(
        "https://www.google.com"
    );

    assert.equal(result.registrableDomain, "google.com");
    assert.equal(result.domainName, "google");
    assert.equal(result.subdomain, "www");
});

test("Handle UK multi-level public suffix", () => {
    const result = extractDomainInfo(
        "https://login.amazon.co.uk"
    );

    assert.equal(result.registrableDomain, "amazon.co.uk");
    assert.equal(result.publicSuffix, "co.uk");
});

test("Handle Sri Lankan multi-level public suffix", () => {
    const result = extractDomainInfo(
        "https://mail.example.com.lk"
    );

    assert.equal(result.registrableDomain, "example.com.lk");
    assert.equal(result.publicSuffix, "com.lk");
});

test("Extract actual domain from misleading hostname", () => {
    const result = extractDomainInfo(
        "https://paypal.com.example.org"
    );

    assert.equal(result.registrableDomain, "example.org");
    assert.equal(result.subdomain, "paypal.com");
});

test("Handle private public suffix", () => {
    const result = extractDomainInfo(
        "https://project.github.io"
    );

    assert.equal(result.registrableDomain, "project.github.io");
    assert.equal(result.publicSuffix, "github.io");
});

test("Recognize IPv4 address", () => {
    const result = extractDomainInfo(
        "http://127.0.0.1"
    );

    assert.equal(result.isIP, true);
    assert.equal(result.registrableDomain, null);
});

test("Recognize internationalized domain", () => {
    const result = extractDomainInfo(
        "https://bücher.de"
    );

    assert.equal(result.isIDN, true);
});

test("Reject invalid URL", () => {
    assert.equal(
        extractDomainInfo("invalid-url"),
        null
    );
});

test("Reject unsupported protocol", () => {
    assert.equal(
        extractDomainInfo("chrome://settings"),
        null
    );
});

test("Recognize exact official domain", () => {
    assert.equal(
        isOfficialDomain("paypal.com", ["paypal.com"]),
        true
    );
});

test("Recognize proper official subdomain", () => {
    assert.equal(
        isOfficialDomain("login.paypal.com", ["paypal.com"]),
        true
    );
});

test("Reject misleading brand subdomain", () => {
    assert.equal(
        isOfficialDomain(
            "paypal.com.example.org",
            ["paypal.com"]
        ),
        false
    );
});

test("Reject misleading domain prefix", () => {
    assert.equal(
        isOfficialDomain("notpaypal.com", ["paypal.com"]),
        false
    );
});

test("Handle uppercase hostname and trailing dot", () => {
    assert.equal(
        isOfficialDomain("PAYPAL.COM.", ["paypal.com"]),
        true
    );
});