import { isDeepStrictEqual } from "node:util";
import { analyzeWebsite } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { combineAssessment } from "../../detection/combinedAssessment.js";
import { createVerdictSession } from "../../popup/verdictSession.js";
import { pageCases } from "./pageCases.js";
import { prepareProbe } from "./pageProbe.js";
import { summarize, timing, validateRows } from "./metrics.js";

const warned = level => level === "suspicious" || level === "high";

export function comparePages(rows) {
    const summary = key => summarize(rows.map(row => ({ label: row.label, level: row[key] })));
    const before = summary("before"), after = summary("after");
    const byClass = label => {
        const group = rows.filter(row => row.label === label);
        const count = predicate => group.filter(predicate).length;
        return {
            total: group.length,
            added: count(r => !warned(r.before) && warned(r.after)),
            lost: count(r => warned(r.before) && !warned(r.after)),
            raised: count(r => r.before === "suspicious" && r.after === "high"),
            unknown: count(r => r.after === "unknown"),
            partial: count(r => r.partial)
        };
    };
    return { before, after, phishing: byClass("phishing"), benign: byClass("benign") };
}

function address(url) {
    const analysis = analyzeWebsite(url);
    return { analysis, assessment: classifyRisk(analysis, "empty"), listStatus: "empty" };
}

function checkSession(entry, snapshot, expected) {
    let result;
    const session = createVerdictSession(value => { result = value; });
    session.setAddress(entry);
    session.onPage("checked", snapshot);
    if (!isDeepStrictEqual(result, expected)) throw new Error("Popup decision differs.");
    session.onPage("checked", snapshot);
    if (!isDeepStrictEqual(result, expected)) throw new Error("Repeat check changed the result.");
    session.onPage("failed");
    if (!isDeepStrictEqual(result, expected)) throw new Error("Failed retry lost evidence.");
    session.onPage("changed");
    session.onPage("checked", snapshot);
    if (result !== null || session.setAddress(entry)) throw new Error("Stale result accepted.");

    // A separate synthetic list hit checks precedence without influencing the comparison.
    const match = classifyRisk(entry.analysis, "match");
    const listed = combineAssessment(match, snapshot, entry.analysis.hostname);
    if (listed.verdict !== "Reported Phishing" || listed.findings[0]?.type !== "PHISHING_LIST_MATCH") {
        throw new Error("List match lost priority.");
    }
}

const rounds = 20;
export function validatePages() {
    validateRows(pageCases);
    const cases = pageCases.map(c => ({ ...c, probe: prepareProbe(c.url, c.settings) }));
    const rows = cases.map(({ id, url, label, story, probe }) => {
        const entry = address(url);
        const snapshot = probe();
        const result = combineAssessment(entry.assessment, snapshot, entry.analysis.hostname);
        checkSession(entry, snapshot, result);
        return { id, label, story, before: entry.assessment.level, after: result.level,
            partial: result.partial, reasons: result.findings.map(f => f.type) };
    });
    const comparison = comparePages(rows);
    if (comparison.phishing.lost || comparison.benign.lost) throw new Error("Address warning lost.");

    // Paired stages of the same check. Measure the whole operation directly.
    // A complete untimed round precedes the rotating measured rounds.
    const samples = { address: [], page: [], total: [] };
    for (let round = 0; round <= rounds; round++) {
        for (let j = 0; j < cases.length; j++) {
            const i = (j + round) % cases.length;
            const { url, probe } = cases[i];
            const start = performance.now();
            const entry = address(url);
            const split = performance.now();
            const result = combineAssessment(entry.assessment, probe(), entry.analysis.hostname);
            const end = performance.now();
            if (entry.assessment.level !== rows[i].before || result.level !== rows[i].after ||
                result.partial !== rows[i].partial || !isDeepStrictEqual(result.findings.map(f => f.type), rows[i].reasons)) {
                throw new Error("Unstable decision.");
            }
            if (round) {
                samples.address.push(split - start);
                samples.page.push(end - split);
                samples.total.push(end - start);
            }
        }
    }
    const performanceMs = Object.fromEntries(Object.entries(samples).map(([k, values]) => [k, timing(values)]));
    return { ...comparison, rows, rounds, performanceMs };
}
