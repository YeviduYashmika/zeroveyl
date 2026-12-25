import { analyzeWebsite, analyzeBaseline } from "../../detection/analysisEngine.js";
import { correlateAddress } from "../../detection/correlation.js";
import { classifyRisk } from "../../detection/riskEngine.js";

// Reject duplicates instead of letting repetitions change the measured rates.
export function validateRows(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 10_000) throw new Error("Invalid sample size.");
    const seen = new Set();
    const labels = new Set();
    for (const row of rows) {
        if (!["benign", "phishing"].includes(row?.label) || typeof row.url !== "string" ||
            row.url.length > 4096 || !/^https?:\/\//i.test(row.url) || /[\u0000-\u001f\u007f]/.test(row.url)) {
            throw new Error("Invalid row.");
        }
        const parsed = URL.parse(row.url);
        if (!parsed || seen.has(parsed.href)) throw new Error("Invalid or repeated address.");
        seen.add(parsed.href);
        labels.add(row.label);
    }
    if (labels.size !== 2) throw new Error("Both labels are required.");
}

export function classifyRows(rows) {
    validateRows(rows);
    return rows.map(({ label, url }) => ({
        label,
        level: classifyRisk(analyzeWebsite(url)).level
    }));
}

const ratio = (a, b) => b ? a / b : null;

export function summarize(results) {
    let tp = 0, tn = 0, fp = 0, fn = 0, unknown = 0;
    for (const { label, level } of results) {
        if (!["benign", "phishing"].includes(label)) throw new Error("Invalid label.");
        if (level === "unknown") {
            unknown++;
            continue;
        }
        if (!["suspicious", "high", "low"].includes(level)) throw new Error("Invalid level.");
        const warned = level !== "low";
        if (label === "phishing") {
            if (warned) tp++;
            else fn++;
        } else if (warned) fp++;
        else tn++;
    }
    const classified = tp + tn + fp + fn;
    return {
        total: results.length, classified, unknown, tp, tn, fp, fn,
        coverage: ratio(classified, results.length),
        accuracy: ratio(tp + tn, classified),
        precision: ratio(tp, tp + fp),
        recall: ratio(tp, tp + fn),
        falsePositiveRate: ratio(fp, fp + tn),
        falseNegativeRate: ratio(fn, tp + fn),
        f1: ratio(2 * tp, 2 * tp + fp + fn)
    };
}

// Use the same rows for both engines. Keep labels and verdicts only.
export function compareRules(rows, observe = () => {}) {
    validateRows(rows);
    const before = [], after = [];
    const added = {};
    for (const { url, label } of rows) {
        const base = analyzeBaseline(url);
        const oldLevel = classifyRisk(base).level;
        const analysis = correlateAddress(url, base);
        const level = classifyRisk(analysis).level;
        if (oldLevel !== level && (oldLevel !== "low" || level !== "suspicious")) {
            throw new Error("Unexpected change to an existing verdict.");
        }
        if (oldLevel !== level) {
            const counts = added[analysis.correlation] ??= { phishing: 0, benign: 0 };
            counts[label]++;
        }
        observe(label, level, analysis.findings.length);
        before.push({ label, level: oldLevel });
        after.push({ label, level });
    }
    return { baseline: summarize(before), current: summarize(after), added };
}

// For private input expose only aggregate counts. Demo identifiers map back
// to the numbered positions in cases.js, without printing clickable URLs.
export function evaluateRows(rows, demo = false) {
    const results = classifyRows(rows);
    const metrics = summarize(results);
    if (!demo) return { metrics };
    const groups = new Map();
    const review = [];
    results.forEach((item, i) => {
        const { group } = rows[i];
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(item);
        const outcome = item.level === "unknown" ? "Unknown" :
            item.label === "benign" && item.level !== "low" ? "False alarm" :
            item.label === "phishing" && item.level === "low" ? "Missed" : null;
        if (outcome) review.push({ number: i + 1, group, outcome, level: item.level });
    });
    return {
        metrics, review,
        groups: Array.from(groups, ([name, values]) => ({ name, ...summarize(values) }))
    };
}

export function timing(samples) {
    if (!samples.length || samples.some(n => !Number.isFinite(n) || n < 0)) throw new Error("Invalid timing.");
    const sorted = [...samples].sort((a, b) => a - b);
    const quantile = q => sorted[Math.ceil(q * sorted.length) - 1];
    return { samples: sorted.length, medianMs: quantile(0.5), p95Ms: quantile(0.95) };
}
