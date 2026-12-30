import test from "node:test";
import assert from "node:assert/strict";
import { prepareProbe } from "../scripts/evaluation/pageProbe.js";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { combineAssessment } from "../detection/combinedAssessment.js";

const url = "https://desk.test/";
const analysis = analyzeWebsite(url);
const base = classifyRisk(analysis, "empty");
function check(settings) {
    const snapshot = prepareProbe(url, settings)();
    const result = combineAssessment(base, snapshot, analysis.hostname);
    return { snapshot, result };
}

const requests = [
    ["To continue, enter your debit card PIN.", "pin"],
    ["Please type your credit card PIN!", "pin"],
    ["Enter your 4-digit card PIN to sign in.", "pin"],
    ["To sign in, provide your payment card PIN.", "pin"],
    ["Paste your wallet recovery phrase.", "recovery"],
    ["Please enter your 12-word seed phrase.", "recovery"],
    ["To continue, paste your 24 word recovery phrase.", "recovery"],
    ["Share your wallet’s seed phrase to continue.", "recovery"]
];
const controls = [
    "Never paste your wallet recovery phrase.", "Do not type your credit card PIN!",
    "How to enter your debit card PIN", "Enter your 4-digit code to sign in.",
    "Reset your credit card PIN", "Enter your PIN", "Enter your recovery code.",
    "Paste your invitation code.", "Your wallet’s seed phrase is private.",
    "To continue, enter your one-time code.", "What is a 12-word recovery phrase?",
    "Do not share your wallet’s seed phrase to continue."
];

test("direct requests trigger one secret warning from either source", () => {
    for (const [text, flag] of requests) {
        for (const settings of [{ title: text }, { heading: text }, { heading: text, title: text }]) {
            const { snapshot, result } = check(settings);
            assert.equal(snapshot.passwords.signals[flag], true, text);
            assert.equal(result.level, "high", text);
            assert.equal(result.findings.filter(f => f.type === "PAGE_SECRET").length, 1);
            assert.ok(!JSON.stringify(snapshot).includes(text));
        }
    }
});
test("nearby advice, code requests and mentions remain low in the clean fixture", () => {
    for (const text of controls) assert.equal(check({ title: text, heading: text }).result.level, "low", text);
});
test("code-only controls do not activate title or heading checks", () => {
    for (const [heading] of requests) {
        const { snapshot, result } = check({ password: false, code: true, heading });
        assert.equal(snapshot.passwords.claim, null);
        assert.equal(result.level, "low");
    }
});
test("spacing, case and punctuation normalize without matching extra text", () => {
    assert.equal(check({ heading: "  TO SIGN IN,   paste YOUR 12–word SEED PHRASE! " }).result.level, "high");
    assert.equal(check({ heading: "Paste your wallet recovery phrase only in a trusted app." }).result.level, "low");
});
