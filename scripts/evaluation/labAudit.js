import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { build } from "esbuild";
import { inspectForm } from "../../lab/formAnalysis.js";
import { assessHybrid, createBatchAssessor, lists, paths } from "../../lab/hybridEvidence.js";
import { caseCatalog, parseCase, runDashboard } from "../../lab/dashboardCases.js";
import { minimalPermissions, measureBuild } from "./benchmark.js";
import { timing } from "./metrics.js";

const pages = ["forms", "signals", "hybrid", "dashboard"];
const policy = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

// Check the known local template, not arbitrary HTML or third-party pages.
export function checkTemplate(name, html) {
    const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
    return pages.includes(name) &&
        html.includes('<meta http-equiv="Content-Security-Policy" content="' + policy + '">') &&
        scripts.length === 1 && scripts[0] === '<script src="' + name + '.bundle.js">' &&
        !/<(?:form|input|textarea|iframe|object|embed|base|link|img|video|audio)\b|contenteditable|https?:\/\/|\b(?:href|src)\s*=\s*["']?\/\//i.test(html);
}

export function checkBundle(source) {
    return source.length > 0 && !/\b(?:fetch|localStorage|sessionStorage|indexedDB|sendBeacon|WebSocket|XMLHttpRequest|EventSource|WebTransport|caches)\b|document\.cookie|chrome\./i.test(source);
}

export function checkManifest(manifest) {
    return manifest.manifest_version === 3 && minimalPermissions(manifest) &&
        !manifest.externally_connectable && !manifest.web_accessible_resources?.length;
}

export function reservedFixtures() {
    const reserved = url => ["http:", "https:"].includes(url.protocol) &&
        url.hostname.endsWith(".test") && !url.username && !url.password;
    return Object.values(paths).every(([, page, action]) =>
        reserved(new URL(page)) && reserved(new URL(action, page))) &&
        Object.values(lists).every(([, entry]) => entry === null || reserved(new URL(entry)));
}

// Synthetic markers identify accidental echoing. Reading a value is itself a failure.
export function probeForm(inspect = inspectForm) {
    let touched = false;
    const marker = "ZV_PRIVATE_MARKER";
    const form = { page: "https://portal.test/" + marker + "?q=" + marker,
        action: "/session#" + marker, method: "POST", fieldTypes: ["password"],
        title: marker, heading: marker,
        get value() { touched = true; return marker; },
        get values() { touched = true; return [marker]; }
    };
    const result = inspect(form);
    return !touched && result?.status === "no-warning" && result.password === true &&
        !JSON.stringify(result).includes(marker);
}

export async function inspectBuild(root) {
    const read = name => readFile(join(root, name), "utf8");
    const { version } = JSON.parse(await read("package.json"));
    const { manifest, bytes } = await measureBuild(join(root, "dist"), version);
    const sourceManifest = JSON.parse(await read("manifest.json"));
    // Match the existing build:lab flags. Do not write or execute the checked bundles.
    const built = await build({ absWorkingDir: root, entryPoints: pages.map(p => "lab/" + p + ".js"),
        bundle: true, platform: "browser", format: "iife", target: "chrome120", minify: true,
        legalComments: "eof", outdir: "lab", entryNames: "[name].bundle", write: false, logLevel: "silent" });
    const assets = await Promise.all(pages.map(async name => {
        const file = join(root, "lab", name + ".bundle.js");
        const bundle = await readFile(file);
        const expected = built.outputFiles.find(f => f.path === file);
        if (!expected || !bundle.equals(expected.contents)) throw new Error("Rebuild the lab.");
        return { bytes: bundle.length, html: checkTemplate(name, await read("lab/" + name + ".html")),
            js: checkBundle(bundle.toString("utf8")) };
    }));
    return { version, extensionBytes: bytes, labBytes: assets.reduce((n, a) => n + a.bytes, 0),
        privacy: {
            "Source and built manifests agree and request activeTab and scripting with optional web access": isDeepStrictEqual(manifest, sourceManifest) && checkManifest(manifest),
            "Four lab pages use the expected local script and restrictive content policy": assets.every(a => a.html),
            "Rebuilt lab bundles contain none of the checked network or storage API names": assets.every(a => a.js),
            "All hybrid page, destination and list hosts use reserved test domains": reservedFixtures(),
            "Form probe ignored value getters and omitted synthetic private markers": probeForm(),
            "Case links accept known keys and reject extra text or raw addresses":
                caseCatalog().every(r => isDeepStrictEqual(parseCase("#case=" + r.id), r.keys)) &&
                parseCase("#case=local/normal/listed?private") === null && parseCase("#case=https://portal.test") === null
        }
    };
}

export function timeSummary(samples) {
    const { medianMs, p95Ms } = timing(samples);
    return { samples: samples.length, medianMs, p95Ms, minMs: Math.min(...samples), maxMs: Math.max(...samples) };
}

export function checkRows(rows) {
    const catalog = caseCatalog();
    return rows.length === 192 && catalog.length === rows.length && rows.every((row, i) => {
        const [path, , mode] = catalog[i].keys;
        const expected = { unrelated: "miss", offline: "unavailable", expired: "expired",
            listed: paths[path][1] === lists.listed[1] ? "match" : "miss" };
        return row.id === catalog[i].id && row.report?.listStatus === expected[mode] &&
            (row.report.decision === "listed") === (expected[mode] === "match");
    });
}

export async function checkRecovery(reference) {
    const message = "ZV_HIDDEN_ERROR";
    let calls = 0;
    const assess = createBatchAssessor();
    const failed = await runDashboard((...keys) => {
        if (++calls === 1) throw new Error(message);
        return assess(...keys);
    });
    return failed[0].outcome === "unknown" && failed[0].report === null &&
        !JSON.stringify(failed).includes(message) && isDeepStrictEqual(failed.slice(1), reference.slice(1)) &&
        isDeepStrictEqual(await runDashboard(), reference);
}

export async function measureLab() {
    const reference = await runDashboard(assessHybrid);
    const warm = await runDashboard();
    const catalog = caseCatalog();
    const times = { single: [], independent: [], shared: [] };
    const rounds = 7;
    let same = isDeepStrictEqual(warm, reference);
    let valid = checkRows(reference);
    const lookups = [];
    let maxConcurrent = 0;
    const expectedReads = new Set(catalog.map(({ keys: [path, , mode] }) =>
        JSON.stringify([paths[path][1], mode]))).size;

    for (const [i, item] of catalog.entries()) {
        const start = performance.now();
        const report = await assessHybrid(...item.keys);
        times.single.push(performance.now() - start);
        same &&= isDeepStrictEqual(report, reference[i].report);
    }

    // Do verification outside the measured intervals. Alternate execution order.
    globalThis.gc();
    const before = process.memoryUsage().heapUsed;
    for (let round = 0; round < rounds; round++) {
        const order = round % 2 ? ["shared", "independent"] : ["independent", "shared"];
        for (const variant of order) {
            let reads = 0;
            const assess = variant === "shared" ? createBatchAssessor(() => reads++) : assessHybrid;
            const start = performance.now();
            const rows = await runDashboard(assess);
            times[variant].push(performance.now() - start);
            if (variant === "shared") lookups.push(reads);
            same &&= isDeepStrictEqual(rows, reference);
            valid &&= checkRows(rows);
        }
    }
    globalThis.gc();
    const after = process.memoryUsage().heapUsed;
    const peakRssBytes = process.resourceUsage().maxRSS * 1024;
    let active = 0, calls = 0;
    const batched = createBatchAssessor();
    const observed = await runDashboard(async (...keys) => {
        calls++;
        maxConcurrent = Math.max(maxConcurrent, ++active);
        try { return await batched(...keys); } finally { active--; }
    });
    const preserved = reference.filter(row => row.keys[2] === "unrelated" && row.outcome === "stop");
    const reliability = {
        "All single and repeated results agree with independent checks": same && isDeepStrictEqual(observed, reference),
        "All 192 cases have the expected list status and order": valid,
        "Every measured refresh performs one address check per distinct page and list setting": expectedReads === 20 && lookups.every(n => n === expectedReads),
        "The dashboard runs at most eight case assessments at once": calls === 192 && maxConcurrent > 0 && maxConcurrent <= 8,
        "A failed case stays incomplete, hides error text and recovers on refresh": await checkRecovery(reference),
        "List expiry and outages retain every stop seen on a list miss": preserved.length > 0 &&
            preserved.every(({ keys: [path, prompt] }) => ["expired", "offline"].every(mode =>
                reference.some(row => row.id === [path, prompt, mode].join("/") && row.outcome === "stop")))
    };
    return { reliability, workload: {
        cases: catalog.length, rounds, expectedReads, lookups, maxConcurrent, before, after, peakRssBytes,
        single: timeSummary(times.single), independent: timeSummary(times.independent), shared: timeSummary(times.shared)
    } };
}
