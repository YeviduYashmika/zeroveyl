import { assessWebsite } from "../detection/assessWebsite.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { urlHash } from "../intel/phishtank.js";
import { inspectForm } from "./formAnalysis.js";
import { interpretSignals, routes } from "./pageSignals.js";

const login = "https://portal.test/login";
const session = "/session";
const fromRoute = key => {
    const [label, host, action] = routes[key];
    return [label, "https://" + host + "/login", action, "POST"];
};

// Display and analysis use the same document and destination for every check.
export const paths = {
    local: fromRoute("local"),
    outside: fromRoute("outside"),
    partner: fromRoute("partner"),
    copy: fromRoute("copy"),
    other: ["Other path", "https://portal.test/other", session, "POST"],
    http: ["HTTP page", "http://portal.test/login", "https://portal.test/session", "POST"],
    get: ["GET form", login, session, "GET"],
    brand: ["Brand in host", "https://paypal.example.test/login", session, "POST"]
};

export const prompts = {
    normal: ["Password", "routine", "password"],
    expiry: ["Expiring code", "expiry", "code"],
    rushed: ["Urgent email", "urgency", "email"],
    threat: ["Lockout threat", "threat", "password"],
    pin: ["Card PIN", "routine", "pin"],
    help: ["Safety advice", "advice", "email"]
};

export const lists = {
    unrelated: ["Unrelated entry", "https://example.test/training"],
    listed: ["Portal login", login],
    expired: ["Expired", login],
    offline: ["Unavailable", null]
};

export const examples = [
    ["Unexpected recipient", "outside", "normal", "unrelated"],
    ["Routine login", "local", "normal", "unrelated"],
    ["Listed login", "local", "normal", "listed"],
    ["Other path", "other", "normal", "listed"],
    ["Partner login", "partner", "normal", "unrelated"],
    ["Partner code", "partner", "expiry", "unrelated"],
    ["HTTP login", "http", "normal", "unrelated"],
    ["Two warning signs", "brand", "help", "unrelated"],
    ["Missing list", "local", "normal", "offline"],
    ["Multiple risks", "copy", "threat", "expired"]
];

// Supply the same bucket interface as the popup. Only one fixed demo URL is indexed.
// The real lookup checks freshness, hashes the page and compares the full hash.
function demoReader(mode) {
    return async index => {
        const entry = lists[mode][1];
        if (!entry) throw new Error("Simulated list outage");
        const hash = await urlHash(entry);
        const fileTime = Date.now() - (mode === "expired" ? 86_400_001 : 0);
        return { meta: { fileTime, count: 1 },
            hashes: parseInt(hash.slice(0, 2), 16) === index ? [hash] : [] };
    };
}

// Priority selects one action. No points are added for repeating the same clue.
function decide(address, list, form, signals) {
    if (list === "match") return "listed";
    if (signals.result === "secret") return "secret";
    if (form.warnings.length) return "transport";
    if (signals.request === "code" && (form.pageScheme === "http:" ||
        form.targetScheme === "http:" || form.method === "GET")) return "code-exposure";
    if (signals.result === "stop") return "page-stop";
    if (address.level === "high") return "address-stop";
    // Require a domain warning plus a separate conflict with the displayed identity.
    if (address.level === "suspicious" && address.findings.some(f => f.source === "domain") &&
        signals.identity === "both-mismatch") return "conflict";
    if (address.level === "suspicious" || signals.result === "review" || form.method === "GET") return "review";
    if (address.level !== "low" || list !== "miss" || signals.result === "incomplete" ||
        form.gaps.length) return "incomplete";
    if (signals.result === "code") return "code";
    return "routine";
}

function checkAddress(page, mode) {
    return assessWebsite(page, demoReader(mode));
}

export function assessHybrid(path, prompt, mode) {
    return inspectCase(path, prompt, mode, checkAddress);
}

// One dashboard refresh, fixed fictional data only. Share pending lookups as
// well as finished ones. Never reuse a form, identity or final decision.
export function createBatchAssessor(onLookup = () => {}) {
    const pending = new Map();
    function lookup(page, mode) {
        const key = JSON.stringify([page, mode]);
        if (!pending.has(key)) {
            onLookup();
            pending.set(key, checkAddress(page, mode));
        }
        return pending.get(key);
    }
    return (path, prompt, mode) => inspectCase(path, prompt, mode, lookup);
}

async function inspectCase(path, prompt, mode, lookup) {
    for (const [table, key] of [[paths, path], [prompts, prompt], [lists, mode]]) {
        if (typeof key !== "string" || !Object.hasOwn(table, key)) return { decision: "incomplete" };
    }
    const [, page, action, method] = paths[path];
    const [, message, request] = prompts[prompt];
    const form = inspectForm({
        page, action, method, title: "Portal Desk | Sign in", heading: "Sign in to Portal Desk",
        fieldTypes: request === "password" ? ["password"] : ["text"]
    });
    const signals = interpretSignals(message, request, form.identity.status);
    const { analysis, assessment, listStatus } = await lookup(page, mode);
    const address = classifyRisk(analysis);
    return {
        decision: decide(address, listStatus, form, signals),
        address: address.verdict, withList: assessment.verdict, listStatus,
        findings: address.findings.map(f => f.message),
        domain: analysis.domainInfo?.registrableDomain ?? null,
        signals, warnings: form.warnings, recipient: form.recipient
    };
}
