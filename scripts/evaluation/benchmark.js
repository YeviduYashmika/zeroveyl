import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { analyzeWebsite } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { assessWebsite } from "../../detection/assessWebsite.js";
import { parseList } from "../../intel/phishtank.js";
import { encodeCache } from "../../intel/cacheFile.js";
import { lookupRegistration } from "../../intel/rdap.js";
import { scenarios } from "./cases.js";
import { timing } from "./metrics.js";

const entryCount = 10_000;
const training = "https://example.test/training/";
const localRules = url => classifyRisk(analyzeWebsite(url));

async function syntheticIndex() {
    const rows = Array.from({ length: entryCount }, (_, i) => ({
        url: training + i, verified: "yes", online: "yes"
    }));
    return parseList(new File([JSON.stringify(rows)], "offline.json"));
}

// Alternate which variant runs first to reduce the effect of changing load.
async function measure(read) {
    const rules = [], combined = [];
    const checks = [
        [localRules, rules],
        [url => assessWebsite(url, read), combined]
    ];
    for (let round = 0; round <= 10; round++) {
        for (const [operation, values] of checks) {
            for (const { url } of scenarios) {
                const start = performance.now();
                await operation(url);
                if (round) values.push(performance.now() - start);
            }
        }
        checks.reverse();
    }
    return { rules: timing(rules), combined: timing(combined) };
}

export async function measureBuild(folder, version) {
    const manifest = JSON.parse(await readFile(join(folder, "manifest.json"), "utf8"));
    if (manifest.version_name !== version) throw new Error("Build version mismatch.");
    const files = ["watch.bundle.js", "protection.bundle.js", "manifest.json", "THIRD_PARTY_NOTICES.txt"];
    for (const page of ["popup", "options"]) {
        for (const ext of ["bundle.js", "css", "html"]) files.push(page + "/" + page + "." + ext);
    }
    const sizes = await Promise.all(files.map(async name => (await stat(join(folder, name))).size));
    return { manifest, bytes: sizes.reduce((a, b) => a + b, 0) };
}

export function minimalPermissions(manifest) {
    const permissions = manifest.permissions;
    const absent = key => manifest[key] === undefined ||
        (Array.isArray(manifest[key]) && manifest[key].length === 0);
    const manual = absent("optional_host_permissions") && !manifest.background;
    const optional = JSON.stringify(manifest.optional_host_permissions) === '["http://*/*","https://*/*"]' &&
        JSON.stringify(manifest.background) === '{"service_worker":"protection.bundle.js"}';
    return (manual || optional) && Array.isArray(permissions) && permissions.length === 2 &&
        permissions.includes("activeTab") && permissions.includes("scripting") &&
        ["host_permissions", "content_scripts",
            "optional_permissions", "web_accessible_resources"].every(absent) &&
        !manifest.externally_connectable;
}

async function mockAgeCheck() {
    const { domainInfo } = analyzeWebsite("https://mail.example.com/test?token=private#local");
    const calls = [];
    await lookupRegistration(domainInfo.registrableDomain, async (url, options) => {
        calls.push({ url, options });
        return new Response(null, { status: 404 });
    });
    const first = calls[0];
    return calls.length === 1 && first.url === "https://rdap.verisign.com/com/v1/domain/example.com" &&
        first.options.credentials === "omit" && first.options.redirect === "error" &&
        first.options.referrerPolicy === "no-referrer" && first.options.cache === "no-store";
}

export async function benchmark(manifest) {
    // Same fixed workload even if the user supplied separate labeled cases.
    globalThis.gc();
    const before = process.memoryUsage().heapUsed;
    const started = performance.now();
    const index = await syntheticIndex();
    const importMs = performance.now() - started;
    globalThis.gc();
    const heapDelta = process.memoryUsage().heapUsed - before;
    const cache = encodeCache(index);
    let bucketReads = 0;
    let onlyNumbers = true;
    const read = (...args) => {
        bucketReads++;
        const [number] = args;
        if (args.length !== 1 || !Number.isInteger(number) || number < 0 || number > 255) onlyNumbers = false;
        return { meta: index.meta, hashes: index.buckets[number] };
    };
    const { rules, combined } = await measure(read);
    const hit = await assessWebsite(training + "123", read);
    const miss = await assessWebsite(training + "123/other", read);
    if (index.meta.count !== entryCount || hit.listStatus !== "match" || miss.listStatus !== "miss" ||
        hit.assessment.verdict !== "Reported Phishing") throw new Error("List control failed.");

    return {
        workload: { rules, combined, importMs, heapDelta, entryCount, cacheBytes: Buffer.byteLength(cache) },
        checks: {
            "Built manifest requests activeTab and scripting with optional web access": minimalPermissions(manifest),
            "List reads received one bucket number per call": bucketReads > 0 && onlyNumbers,
            "Synthetic cache contains no sample host or URL scheme": !/example\.test|https?:/i.test(cache),
            "Mock domain-age request used the registrable domain and omitted credentials and referrer": await mockAgeCheck()
        }
    };
}
