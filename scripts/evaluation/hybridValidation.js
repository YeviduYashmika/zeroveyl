import { assessHybrid, paths, prompts } from "../../lab/hybridEvidence.js";
import { guidance } from "../../lab/hybridText.js";
import { hybridCases } from "./hybridCases.js";
import { summarize } from "./metrics.js";

const modes = ["unrelated", "listed", "expired", "offline"];
const levels = new Map([["Low Risk", "low"], ["Suspicious", "suspicious"],
    ["High Risk", "high"], ["Reported Phishing", "high"], ["Unknown", "unknown"]]);

export function checkCases(cases) {
    const ids = new Set(), settings = new Set(), labels = new Set();
    for (const { id, label, path, prompt, story } of cases) {
        const key = path + "/" + prompt;
        if (typeof id !== "string" || !/^[BP][0-9]{2}$/.test(id) || ids.has(id) ||
            !["benign", "phishing"].includes(label) || id[0] !== label[0].toUpperCase() ||
            typeof path !== "string" || !Object.hasOwn(paths, path) ||
            typeof prompt !== "string" || !Object.hasOwn(prompts, prompt) ||
            settings.has(key) || typeof story !== "string" || !story.trim()) {
            throw new Error("Invalid or repeated hybrid case.");
        }
        ids.add(id);
        settings.add(key);
        labels.add(label);
    }
    if (labels.size !== 2) throw new Error("Both labels are required.");
}

export function hybridLevel(decision, includeReview = false) {
    if (!Object.hasOwn(guidance, decision)) throw new Error("Unexpected hybrid decision.");
    const tone = guidance[decision][0];
    if (tone === "unknown") return "unknown";
    if (tone === "stop" || (includeReview && tone === "review")) return "high";
    if (tone === "normal" || tone === "review") return "low";
    throw new Error("Unexpected guidance category.");
}

function measure(rows, field) {
    return summarize(rows.map(row => ({ label: row.label, level: row[field] })));
}

async function evaluateMode(assess, mode) {
    const rows = [];
    for (const { id, label, path, prompt, story } of hybridCases) {
        const result = await assess(path, prompt, mode);
        const { address, withList, listStatus, decision } = result;
        const expected = { unrelated: "miss", expired: "expired", offline: "unavailable",
            listed: paths[path][1] === "https://portal.test/login" ? "match" : "miss" };
        if (listStatus !== expected[mode] || !levels.has(address) || !levels.has(withList) ||
            (listStatus === "match") !== (decision === "listed")) {
            throw new Error("Unexpected list or verdict state. Check the lab fixtures and Web Crypto.");
        }
        rows.push({
            id, label, path, prompt, story, listStatus, decision,
            url: levels.get(address), list: levels.get(withList),
            stop: hybridLevel(decision), broad: hybridLevel(decision, true)
        });
    }
    return rows;
}

// List changes are paired stress tests on the same cases, never extra examples.
export async function validateHybrid(assess = assessHybrid) {
    checkCases(hybridCases);
    const rows = await evaluateMode(assess, modes[0]);
    const metrics = Object.fromEntries(["url", "list", "stop", "broad"].map(key => [key, measure(rows, key)]));
    const controls = [];
    for (const mode of modes.slice(1)) {
        const varied = await evaluateMode(assess, mode);
        const count = fn => varied.filter(fn).length;
        controls.push({
            mode, total: varied.length, matches: count(r => r.listStatus === "match"),
            listUnknown: count(r => r.list === "unknown"),
            stopUnknown: count(r => r.stop === "unknown"),
            changed: count((r, i) => r.stop !== rows[i].stop),
            lostStops: count((r, i) => rows[i].stop === "high" && r.stop !== "high"),
            addedBenignStops: count((r, i) =>
                r.label === "benign" && rows[i].stop === "low" && r.stop === "high")
        });
    }
    return { protocol: "zeroveyl-hybrid-scenarios-v1", metrics, rows, controls };
}
