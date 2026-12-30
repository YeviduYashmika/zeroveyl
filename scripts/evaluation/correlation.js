import { analyzeWebsite } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { combineAssessment } from "../../detection/combinedAssessment.js";
import { prepareProbe } from "./pageProbe.js";

// The two cohorts model intent. No label enters the detector.
// Address strings exercise suffix rules in memory. The DOM uses reserved hosts.
const profiles = [
    ["A", "microsift", "phishing"],
    ["B", "amazun", "legitimate"],
    ["C", "orchard", "phishing"],
    ["D", "meadow", "legitimate"]
];
const variants = [
    ["External provider", { action: "https://partner.test/session" }],
    ["Sibling host", { action: "https://id.desk.test/session" }],
    ["Same host", {}],
    ["Port change", { action: "https://desk.test:8443/session" }],
    ["Unreadable destination", { unreadable: true }],
    ["Unowned field", { unowned: true }],
    ["External GET", { action: "https://partner.test/session", method: "get" }],
    ["External with “Act now”", { action: "https://partner.test/session", title: "Act now" }]
];

export function evaluate(combine = combineAssessment) {
    return profiles.flatMap(([group, label, intent]) => variants.map(([scenario, settings], i) => {
        const analysis = analyzeWebsite("https://" + label + ".com/");
        const base = classifyRisk(analysis, "empty");
        const page = prepareProbe("https://desk.test/", settings)();
        const result = combine(base, page, analysis.hostname);
        return { id: group + (i + 1), scenario, intent, address: base.level,
            relation: page.passwords.routes[0]?.relation ?? "unresolved",
            level: result.level, partial: result.partial };
    }));
}

export function compare(rows, baseline) {
    const keys = new Set(rows.map(r => r.id));
    if (keys.size !== rows.length || Object.keys(baseline).length !== rows.length ||
        rows.some(r => !Object.hasOwn(baseline, r.id))) throw new Error("Baseline IDs differ");
    return rows.map(r => ({ ...r, previous: baseline[r.id] }));
}

export function counts(rows, key) {
    return ["phishing", "legitimate"].map(intent => {
        const group = rows.filter(r => r.intent === intent);
        const count = level => group.filter(r => r[key] === level).length;
        return { intent, total: group.length, warnings: count("high") + count("suspicious"),
            high: count("high"), low: count("low"), unknown: count("unknown") };
    });
}
