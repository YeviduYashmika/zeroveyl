import { isDeepStrictEqual } from "node:util";
import { analyzeWebsite } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { combineAssessment } from "../../detection/combinedAssessment.js";
import { pageCases } from "./pageCases.js";
import { prepareProbe } from "./pageProbe.js";
import { summarize, validateRows } from "./metrics.js";

const exposure = new Set(["PAGE_CONNECTION", "PAGE_HTTP_TARGET", "PAGE_GET", "HTTP_ACCOUNT_ACTION"]);
const pressure = new Set(["PAGE_LOCKOUT", "PAGE_PRESSURE"]);

// Use the complete inputs to combineAssessment. A verdict or finding list alone
// would incorrectly merge unrelated cases with no warnings. Never export this key.
function observe({ url, settings }) {
    const analysis = analyzeWebsite(url);
    const base = classifyRisk(analysis, "empty");
    const page = prepareProbe(url, settings)();
    const inputs = [base, page, analysis.hostname];
    const result = combineAssessment(...inputs);
    // Each simulated document has its own realm. Compare plain transferable data.
    return { inputs: structuredClone(inputs), result, page };
}

function describe(page, types) {
    const p = page.passwords;
    if (!page.html || !p || typeof p !== "object") return "Page details unavailable";
    if (page.ready !== "complete") return "Page still loading";
    if (p.routes.includes("unknown")) return "Form destination unavailable";
    if (p.unowned) return "Password field without a form";
    if (types.includes("PAGE_LOCKOUT")) return "Lockout threat";
    if (types.includes("PAGE_PRESSURE")) return "Urgency and another warning sign";
    if (types.includes("PAGE_CONNECTION")) return "Insecure page connection";
    if (types.includes("PAGE_HTTP_TARGET")) return "HTTP form destination";
    if (types.includes("PAGE_GET")) return "Password form uses GET";
    if (!p.fields && p.signals.code) return "One-time code only";
    if (p.routes.some(r => r.relation === "other")) return "External recipient";
    if (p.routes.some(r => r.relation === "origin")) return "Same-origin sign-in";
    return "Other page details";
}

function category(types) {
    if (types.length && types.every(type => exposure.has(type))) return "exposure";
    if (types.length && types.every(type => pressure.has(type))) return "pressure";
    return "other";
}

export function reviewPages(cases = pageCases) {
    validateRows(cases);
    const ids = new Set();
    const rows = [], groups = [];
    for (const entry of cases) {
        const { id, label } = entry;
        if (!/^[BP][0-9]{2}$/.test(id) || ids.has(id)) throw new Error("Invalid or repeated case ID.");
        ids.add(id);
        const { inputs, result, page } = observe(entry);
        const { level, partial } = result;
        const types = result.findings.map(f => f.type);
        const outcome = level === "unknown" ? "unknown" :
            label === "phishing" && level === "low" ? "miss" :
            label === "benign" && level !== "low" ? "falseAlarm" : "correct";
        const row = { id, label, level, partial, outcome, evidence: describe(page, types), types };
        if (outcome === "falseAlarm") row.category = category(types);
        rows.push(row);

        let group = groups.find(g => isDeepStrictEqual(g.inputs, inputs));
        if (!group) {
            group = { inputs, level, evidence: row.evidence, benign: [], phishing: [] };
            groups.push(group);
        }
        if (group.level !== level) throw new Error("Identical evidence produced conflicting decisions.");
        group[label].push(id);
    }

    const mixed = groups.filter(g => g.benign.length && g.phishing.length)
        .map(({ level, evidence, benign, phishing }) => ({ level, evidence, benign, phishing }));
    const matched = new Set(mixed.flatMap(g => [...g.benign, ...g.phishing]));
    const issues = rows.filter(r => r.outcome !== "correct").map(r => ({ ...r, matched: matched.has(r.id) }));
    const low = mixed.filter(g => g.level === "low");
    return {
        metrics: summarize(rows), uniqueInputs: groups.length, mixed, issues,
        // Hypothetical changes apply to whole groups and never alter a live decision.
        warnMixedLow: {
            addedPhishing: low.reduce((sum, g) => sum + g.phishing.length, 0),
            addedBenign: low.reduce((sum, g) => sum + g.benign.length, 0)
        },
        decisions: rows.map(({ id, label, level, partial, types }) => ({ id, label, level, partial, types }))
    };
}
