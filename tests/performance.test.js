import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { inputs } from "../scripts/evaluation/performance.js";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { visualProfile, compareVisualProfiles, analyzeVisualSimilarity } from "../utils/characterUtils.js";
import { editMetrics, calculateSimilarity, levenshteinDistance } from "../utils/stringSimilarity.js";

test("Phase 8.3 full URL results stay identical on the frozen workload", () => {
    const urls = inputs();
    assert.equal(urls.length, 301);
    const output = JSON.stringify(urls.map(url => analyzeWebsite(url)));
    // Captured from dev.19 before optimization. Review intentional rule or data changes.
    assert.equal(createHash("sha256").update(output).digest("hex"), "b88288c3ae55f1fea774d22fe5824937c95501c870eb2a84d1ee6da94e785931");
});

test("prepared profiles preserve visual checks across internationalized labels", () => {
    for (const name of ["xn--bcher-kva","bücher","gооgle","PAYPA1","google"]) {
        for (const word of ["google","paypal","bücher"]) {
            assert.deepEqual(compareVisualProfiles(visualProfile(name), visualProfile(word)),
                analyzeVisualSimilarity(name, word));
        }
    }
});

test("edit metrics retain full Unicode lengths and empty-string behavior", () => {
    for (const [a,b] of [["",""],["🙂a","🙂b"],["GOOGLE","google"],["one","two"]]) {
        assert.deepEqual(editMetrics(a,b), { distance: levenshteinDistance(a,b),
            similarity: calculateSimilarity(a,b) });
    }
    assert.deepEqual(editMetrics("🙂a","🙂b"), { distance: 1, similarity: 0.5 });
});

test("repeated analysis does not share mutable findings", () => {
    const url = "https://www.facedook.com/path";
    const first = analyzeWebsite(url);
    const expected = structuredClone(first);
    first.findings.length = 0;
    analyzeWebsite("https://example.com/");
    assert.deepEqual(analyzeWebsite(url), expected);
});
