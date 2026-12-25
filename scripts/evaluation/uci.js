// Read the pinned UCI export as text. Never open or print addresses from it.
import { createHash } from "node:crypto";
import { extractDomainInfo } from "../../utils/domainUtils.js";
import { scenarios } from "./cases.js";
import { validateRows, summarize } from "./metrics.js";
import { analyzeWebsite } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";

export const csvBytes = 56_854_345;
export const csvDigest = "a236549cd369cd80bd478ff8e1779cbf44c58d5c3f79f7a51a1adbed7d06d1c6";
const digest = text => createHash("sha256").update(text).digest("hex");
const order = (a, b) => (a.rank > b.rank) - (a.rank < b.rank);

// This particular CSV has one physical line per record, no commas in the
// filename field and an unquoted final label. URLs can contain quoted commas.
// Ignore the intervening columns including HTML features and page titles.
export function decodeLine(line) {
    const field = /^[^,"\r\n]+,(?:"((?:[^"]|"")*)"|([^",]*)),/.exec(line);
    const label = /,([01])$/.exec(line);
    if (!field || !label) throw new Error("Unexpected record structure.");
    return {
        url: field[1] === undefined ? field[2] : field[1].replaceAll('""', '"'),
        label: label[1] === "0" ? "phishing" : "benign"
    };
}

export function* records(bytes) {
    if (bytes.length !== csvBytes || digest(bytes) !== csvDigest) throw new Error("Unexpected CSV.");
    const lines = new TextDecoder("utf8", { fatal: true }).decode(bytes).split("\r\n");
    if (!lines[0].startsWith("FILENAME,URL,") || !lines[0].endsWith(",label")) throw new Error("Unexpected CSV header.");
    for (let i = 1; i < lines.length; i++) {
        if (i === lines.length - 1 && !lines[i]) break;
        yield decodeLine(lines[i]);
    }
}

function groupFor(url) {
    const info = extractDomainInfo(url);
    return info?.registrableDomain || info?.hostname;
}

export function selectSample(rows, size = 5000, offset = 0) {
    if (!Number.isSafeInteger(size) || size < 1 || !Number.isSafeInteger(offset) || offset < 0) {
        throw new Error("Invalid sample range.");
    }
    const blocked = new Set(scenarios.map(s => groupFor(s.url)));
    const unique = new Map();
    const audit = { benign: 0, phishing: 0, invalid: 0, repeatedRows: 0,
        conflictingAddresses: 0, demoOverlap: 0, otherGroupMembers: 0 };
    for (const { label, url } of rows) {
        if (!["benign", "phishing"].includes(label)) throw new Error("Unexpected label.");
        audit[label]++;
        const parsed = typeof url === "string" && /^https?:\/\//i.test(url) &&
            url.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(url) && URL.parse(url);
        if (!parsed || parsed.href.length > 4096) {
            audit.invalid++;
            continue;
        }
        const address = parsed.href;
        if (unique.has(address)) {
            audit.repeatedRows++;
            if (unique.get(address) !== label) unique.set(address, null);
        } else unique.set(address, label);
    }
    const groups = new Map();
    for (const [url, label] of unique) {
        if (!label) { audit.conflictingAddresses++; continue; }
        const group = groupFor(url);
        if (!group) throw new Error("Missing group.");
        if (blocked.has(group)) { audit.demoOverlap++; continue; }
        // Choose a representative independently of the verdict and label.
        const rank = digest("zeroveyl-uci-v1/url/" + url);
        const previous = groups.get(group);
        if (previous) audit.otherGroupMembers++;
        if (!previous || rank < previous.rank) groups.set(group, { rank, url, label });
    }
    const pools = { phishing: [], benign: [] };
    for (const [group, { url, label }] of groups) {
        pools[label].push({ rank: digest("zeroveyl-uci-v1/group/" + group), url, label });
    }
    audit.eligibleBenign = pools.benign.length;
    audit.eligiblePhishing = pools.phishing.length;
    if (Math.min(audit.eligibleBenign, audit.eligiblePhishing) < offset + size) throw new Error("Too few groups.");
    const sample = [pools.benign, pools.phishing].flatMap(pool =>
        pool.sort(order).slice(offset, offset + size).map(({ label, url }) => ({ label, url })));
    return { sample, audit };
}

export function evaluateCsv(bytes) {
    const { sample, audit } = selectSample(records(bytes));
    if (audit.benign !== 134850 || audit.phishing !== 100945) throw new Error("Unexpected UCI label counts.");
    // Only these 10,000 addresses reach the detector. No list or RDAP calls.
    validateRows(sample);
    const signals = { phishing: [0, 0, 0], benign: [0, 0, 0] };
    const predictions = sample.map(({ url, label }) => {
        const analysis = analyzeWebsite(url);
        signals[label][Math.min(analysis.findings.length, 2)]++;
        return { label, level: classifyRisk(analysis).level };
    });
    const metrics = summarize(predictions);
    const slices = {};
    for (const [name, test] of [
        ["HTTP", u => u.protocol === "http:"],
        ["HTTPS", u => u.protocol === "https:"],
        ["Root only", u => u.pathname === "/" && !u.search && !u.hash],
        ["Additional URL components", u => u.pathname !== "/" || u.search || u.hash]
    ]) {
        slices[name] = summarize(predictions.filter((_, i) => test(new URL(sample[i].url))));
    }
    return { dataset: "UCI PhiUSIIL 967", protocol: "zeroveyl-uci-v1", csvDigest, audit, metrics, slices, signals };
}
