// Offline evaluation only. Lock the ordered sample before running the rules.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { analyzeBaseline, analyzeWebsite } from "../../detection/analysisEngine.js";
import { correlateAddress } from "../../detection/correlation.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { extractDomainInfo } from "../../utils/domainUtils.js";
import { controls } from "./controls.js";
import { summarize, validateRows } from "./metrics.js";
import { csvDigest, records, selectSample } from "./uci.js";

const prior = 7500, size = 5000;
const expected = "009488b498332b94d16bdf595124966df805aebaa58cdf7acc6435f47230192b";

// Guard the historical comparison against later changes to the rule files.
const files = [
    "data/confusableCharacters", "data/sensitiveKeywords", "data/trustedBrands",
    "detection/addressFeatures", "detection/analysisEngine", "detection/correlation",
    "detection/domainAnalyzer", "detection/riskEngine", "detection/urlAnalyzer",
    "utils/brandUtils", "utils/characterUtils", "utils/domainUtils", "utils/stringSimilarity"
];

export function ruleDigest() {
    const hash = createHash("sha256");
    for (const path of files) {
        const source = readFileSync(new URL("../../" + path + ".js", import.meta.url), "utf8");
        hash.update(source.replaceAll("\r\n", "\n")).update("\0");
    }
    return hash.digest("hex");
}

export function splitRanks(ranked, skip, take) {
    const seen = new Set(), sample = [];
    const counts = { phishing: 0, benign: 0 };
    for (const { label, url } of ranked) {
        const domain = extractDomainInfo(url);
        const key = domain?.registrableDomain || domain?.hostname;
        if (!key || seen.has(key)) throw new Error("Missing or repeated domain group.");
        seen.add(key);
        if (!Object.hasOwn(counts, label)) throw new Error("Unexpected label.");
        if (++counts[label] > skip) sample.push({ label, url });
    }
    if (Object.values(counts).some(n => n !== skip + take)) throw new Error("Incomplete split.");
    validateRows(sample);
    return sample;
}

const levelOf = analysis => classifyRisk(analysis).level;
const warned = level => level === "high" || level === "suspicious";

function reason(analysis) {
    if (analysis.correlation === "HTTP_ACCOUNT_ACTION") return "transport";
    if (analysis.findings.some(f => f.brand)) return "brand";
    if (analysis.correlation === "DOMAIN_SHAPE_ACTION") return "shape";
    return "other";
}

function blank() {
    return { transport: 0, brand: 0, shape: 0, other: 0 };
}

export function assessControls() {
    const seen = new Set();
    return controls.map(([name, urls]) => {
        const reasons = blank();
        const predictions = urls.map(url => {
            const key = new URL(url).href;
            if (seen.has(key)) throw new Error("Repeated control.");
            seen.add(key);
            const analysis = analyzeWebsite(url);
            const level = levelOf(analysis);
            if (warned(level)) reasons[reason(analysis)]++;
            return { label: "benign", level };
        });
        const { total, fp, unknown, falsePositiveRate } = summarize(predictions);
        return { name, total, fp, unknown, falsePositiveRate, reasons };
    });
}

export function assessHoldout(rows) {
    validateRows(rows);
    const added = { phishing: blank(), benign: blank() };
    const before = [], after = [], http = [], https = [];
    const reasons = { phishing: blank(), benign: blank() };
    const noFindings = { phishing: 0, benign: 0 };
    const rootHttps = { phishing: 0, benign: 0 };
    const changedToLow = { phishing: 0, benign: 0 };
    for (const { label, url } of rows) {
        const parsed = new URL(url);
        const insecure = parsed.protocol === "http:";
        if (!insecure && parsed.pathname === "/" && !parsed.search && !parsed.hash) rootHttps[label]++;
        const base = analyzeBaseline(url);
        const analysis = correlateAddress(url, base);
        const level = levelOf(analysis);
        const old = levelOf(base);
        if (old !== level) {
            if (old !== "low" || level !== "suspicious") throw new Error("Unexpected rule change.");
            added[label][reason(analysis)]++;
        }
        before.push({ label, level: old });
        const result = { label, level };
        after.push(result);
        (insecure ? http : https).push(result);
        if (level === "low" && !analysis.findings.length) noFindings[label]++;
        if (!warned(level)) continue;
        reasons[label][reason(analysis)]++;
        // Change the scheme in memory only. Never treat the variant as
        // a labeled observation or assume the site supports HTTPS.
        if (insecure && levelOf(analyzeWebsite(url.replace(/^http:/i, "https:"))) === "low") {
            changedToLow[label]++;
        }
    }
    return { baseline: summarize(before), metrics: summarize(after),
        http: summarize(http), https: summarize(https), added, reasons, noFindings, rootHttps, changedToLow };
}

export function validateHoldout(bytes) {
    const rules = ruleDigest();
    const ruleBuild = new Map([
        ["04a02db50b55fb07c24f6bc07b1a89c4f35186aa6b79d0e1ba47d54c8070c839", "4.8 original"],
        ["d06ef2a961e636b636b51631a5211558e9b1c8e7266fea3e71bf91c83fcf9338", "8.4 optimized"]
    ]).get(rules);
    if (!ruleBuild) {
        throw new Error("Unrecognized rule sources.");
    }
    const { sample, audit } = selectSample(records(bytes), prior + size);
    const rows = splitRanks(sample, prior, size);
    const digest = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
    if (digest !== expected) throw new Error("Sample changed.");
    return { dataset: "UCI PhiUSIIL 967", protocol: "zeroveyl-uci-v1", csvDigest, audit,
        firstRank: prior + 1, lastRank: prior + size, priorGroups: sample.length - rows.length,
        ruleBuild, ruleDigest: rules, sampleDigest: digest, ...assessHoldout(rows), controls: assessControls() };
}
