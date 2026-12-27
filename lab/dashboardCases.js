import { createBatchAssessor, examples, lists, paths, prompts } from "./hybridEvidence.js";
import { guidance } from "./hybridText.js";

export const outcomes = {
    stop: "Stop", review: "Review", normal: "No extra warning", unknown: "Incomplete"
};

// Only three known keys can be transferred to the hybrid lab. Never take a URL.
export function parseCase(hash) {
    if (typeof hash !== "string" || hash.length > 64 || !hash.startsWith("#case=")) return null;
    const keys = hash.slice(6).split("/");
    return keys.length === 3 && [paths, prompts, lists].every((table, i) =>
        Object.hasOwn(table, keys[i])) ? keys : null;
}

export function caseCatalog() {
    const cases = new Map();
    function add(keys, preset = null) {
        const id = keys.join("/");
        if (!cases.has(id)) cases.set(id, { id, keys, preset });
    }
    // The presets are a subset, never ten extra observations.
    for (const [name, ...keys] of examples) add(keys, name);
    for (const path of Object.keys(paths)) {
        for (const prompt of Object.keys(prompts)) {
            for (const mode of Object.keys(lists)) add([path, prompt, mode]);
        }
    }
    return [...cases.values()];
}

async function runCase(item, assess) {
    let report;
    try {
        report = await assess(...item.keys);
        if (!report?.signals || !Object.hasOwn(guidance, report.decision)) report = null;
    } catch {
        // One failed calculation must not drop a row or expose exception text.
        report = null;
    }
    const outcome = report ? guidance[report.decision][0] : "unknown";
    const escalated = outcome === "stop" && report.address === "Low Risk" && report.withList === "Low Risk";
    return { ...item, report, outcome, escalated };
}

export async function runDashboard(assess = createBatchAssessor()) {
    const catalog = caseCatalog();
    const rows = [];
    // Bound parallel list lookups and preserve fixture order across runs.
    for (let i = 0; i < catalog.length; i += 8) {
        const batch = catalog.slice(i, i + 8);
        rows.push(...await Promise.all(batch.map(item => runCase(item, assess))));
    }
    return rows;
}

export function dashboardView(rows, scope, filter) {
    const group = scope === "presets" ? rows.filter(row => row.preset) : rows;
    const counts = { stop: 0, review: 0, normal: 0, unknown: 0 };
    let escalated = 0;
    for (const row of group) {
        counts[row.outcome]++;
        if (row.escalated) escalated++;
    }
    const visible = group.filter(row => filter === "all" ||
        (filter === "escalated" ? row.escalated : row.outcome === filter));
    return { total: group.length, counts, escalated, visible };
}
