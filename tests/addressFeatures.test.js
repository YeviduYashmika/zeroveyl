import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { addressFeatures as features, featureText } from "../detection/addressFeatures.js";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { selectSample } from "../scripts/evaluation/uci.js";
import { studyRows } from "../scripts/evaluation/study.js";

test("Reject unsuitable preview inputs and keep the existing userinfo warning", () => {
    for (const value of [null, {}, "", "invalid", "chrome://settings", "data:text/plain,a",
        "https://u:p@example.test/login", "https://x.test/\n", "https://x.test/" + "a".repeat(4096)]) {
        assert.equal(features(value), null);
    }
    assert.equal(classifyRisk(analyzeWebsite("https://u:p@example.test/login")).level, "suspicious");
});

test("Host patterns are per label, bounded and deduplicated", () => {
    assert.deepEqual(features("https://node-123456.node-123456.example.test/"), ["digitHeavy"]);
    assert.deepEqual(features("https://a1b2c3.example.test/"), ["alternating"]);
    assert.deepEqual(features("https://one-two-three-four.test/"), ["segmented"]);
    assert.deepEqual(features("https://abc-1234.abc-1234.example.test/20251231"), []);
    assert.deepEqual(features("https://asset-12345.example.test/"), []);
    assert.deepEqual(features("https://a1b2c.example.test/"), []);
});

test("IP addresses, punycode labels and private suffixes do not create host patterns", () => {
    for (const host of ["127.0.0.1", "[::1]", "xn--bcher-kva.de", "loginless.github.io"]) {
        assert.deepEqual(features("https://" + host), []);
    }
    assert.deepEqual(features("https://my-site.github.io/login"), ["pathAction"]);
});

test("Action tokens respect boundaries and avoid brand substrings", () => {
    assert.deepEqual(features("https://pineapple.test/sign-in"), ["pathAction"]);
    assert.deepEqual(features("https://signin.example.test/verification"), ["pathAction", "hostAction"]);
    assert.deepEqual(features("https://catalogin.test/accounting/loginside"), []);
    assert.deepEqual(features("https://paypal.example.test/VERIFY"), ["pathAction", "brandContext"]);
    assert.deepEqual(features("https://login.paypal.com./reset"), ["pathAction", "hostAction"]);
});

test("Decode paths at most twice, preserving malformed escapes safely", () => {
    for (const path of ["/%76erify", "/%2576erify", "/bad%ZZ/%76erify"]) {
        assert.deepEqual(features("https://example.test" + path), ["pathAction", "encodedAction"]);
    }
    assert.deepEqual(features("https://example.test/%252576erify"), []);
    assert.deepEqual(features("https://example.test/login/%20"), ["pathAction"]);
});

test("Redirect parameters separate site boundaries and transport changes", () => {
    const base = "https://app.example.co.uk/?";
    assert.deepEqual(features(base + "next=/ok&url=https://sub.example.co.uk/"), []);
    assert.deepEqual(features(base + "next=http://example.co.uk"), ["plainTarget"]);
    assert.deepEqual(features(base + "NEXT=http%3A%2F%2Fshop.test&next=//shop.test"), ["outsideTarget", "plainTarget"]);
    assert.deepEqual(features("https://one.github.io/?redirect_uri=//two.github.io/"), ["outsideTarget"]);
    assert.deepEqual(features(base + "next=https://example.co.uk.shop.test/"), ["outsideTarget"]);
    assert.deepEqual(features(base + "next=https://[&next=//outside.test"), ["outsideTarget"]);
});

test("Only named navigation inputs are inspected, without nesting, fetching or echoing", () => {
    const base = "https://example.test/";
    assert.deepEqual(features(base + "?search=login&ref=https://else.test/#verify"), []);
    assert.deepEqual(features(base + "?next=javascript:login&url=ftp://x.test"), []);
    assert.deepEqual(features(base + "?next=https://example.test/?next=https://else.test/"), []);
    const flags = features(base + "?url=https://other.test/path?token=SecretValue");
    assert.deepEqual(flags, ["outsideTarget"]);
    assert.doesNotMatch(JSON.stringify(flags.map(k => featureText[k])), /SecretValue|other\.test/);
});

test("A routine login, numbered server and cross-site return do not independently change verdicts", () => {
    for (const url of ["https://example.test/sign-in", "https://node-123456.example.test/status",
        "https://example.test/login?next=https%3A%2F%2Fshop.test%2F"]) {
        const before = analyzeWebsite(url);
        assert.ok(features(url).length);
        assert.deepEqual(analyzeWebsite(url), before);
        assert.equal(classifyRisk(before).level, "low");
    }
});

test("Study ranks are disjoint per class after domain grouping and stable across row order", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
        label: i % 2 ? "benign" : "phishing", url: "https://host" + i + ".test/"
    }));
    rows.push({ label: "benign", url: "https://sub.host1.test/path" });
    const base = selectSample(rows, 2).sample;
    const study = selectSample(rows, 2, 2).sample;
    assert.deepEqual(study, selectSample([...rows].reverse(), 2, 2).sample);
    assert.deepEqual(study.map(r => r.label), ["benign", "benign", "phishing", "phishing"]);
    assert.equal(new Set([...base, ...study].map(r => new URL(r.url).hostname.split(".").slice(-2).join("."))).size, 8);
    assert.throws(() => selectSample(rows, 2, 5), /Too few/);
    for (const offset of [-1, 0.1, NaN]) assert.throws(() => selectSample(rows, 2, offset));
});

test("Overlapping patterns count once per address, and the study releases only counts", () => {
    const result = studyRows([
        { label: "benign", url: "https://example.test/sign-in?token=PrivateText" },
        { label: "benign", url: "https://user:password@skip.test/" },
        { label: "phishing", url: "https://paypal.example.test/%76erify" }
    ]);
    assert.deepEqual(result.skipped, { phishing: 0, benign: 1 });
    assert.deepEqual(result.any, { phishing: 1, benign: 1 });
    assert.deepEqual(result.features.pathAction, result.any);
    assert.equal(result.features.brandContext.phishing, 1);
    assert.equal(result.lowWithFeature.benign, 1);
    assert.doesNotMatch(JSON.stringify(result), /PrivateText|example\.test|skip\.test|password|https:/);
});

test("The CLI refuses an unrecognized input without exposing its path", () => {
    const result = spawnSync(process.execPath, ["scripts/studyFeatures.js", "SecretFileCannotExist.csv"],
        { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Study stopped/);
    assert.doesNotMatch(result.stderr + result.stdout, /SecretFileCannotExist/);
});
