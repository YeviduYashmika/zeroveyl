// Run as a separate Node process. Never read the Chrome database, live cache
// or updater credentials. No user-provided input is copied into the reports.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { openAsBlob } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { scenarios } from "./evaluation/cases.js";
import { evaluateRows } from "./evaluation/metrics.js";
import { benchmark, measureBuild } from "./evaluation/benchmark.js";
import { htmlReport, percent } from "./evaluation/report.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const demo = args.length === 0;
let fetchCount = 0;
globalThis.fetch = async () => {
    fetchCount++;
    throw new Error("Network access disabled during evaluation.");
};

async function readPrivateRows(path) {
    if (!path.endsWith(".labels.json")) throw new Error();
    const blob = await openAsBlob(resolve(path));
    if (blob.size > 8 * 1024 * 1024) throw new Error();
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await blob.arrayBuffer()));
}

let step = "Check your Node version and run npm run build.";
try {
    const { version } = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
    const build = await measureBuild(resolve(root, "dist"), version);
    step = "Use one UTF-8 .labels.json array (up to 8 MiB) with both labels and distinct HTTP(S) URLs.";
    if (args.length > 1) throw new Error();
    const result = evaluateRows(demo ? scenarios : await readPrivateRows(args[0]), demo);
    step = "The offline benchmark failed. Run npm test and check your Node version.";
    const { workload, checks } = await benchmark(build.manifest);
    checks["No global fetch calls during local checks and benchmarking"] = fetchCount === 0;
    const ok = Object.values(checks).every(Boolean);
    const report = {
        schema: 1, version, node: process.version, platform: process.platform, arch: process.arch,
        time: new Date().toISOString(), demo, ...result, workload: { ...workload, distBytes: build.bytes }, checks
    };
    step = "Check write access to the reports directory.";
    const dir = resolve(root, "reports");
    await mkdir(dir, { recursive: true });
    const base = resolve(dir, demo ? "evaluation" : "local-evaluation");
    await writeFile(base + ".json", JSON.stringify(report, null, 2) + "\n");
    await writeFile(base + ".html", htmlReport(report));
    const m = result.metrics;
    console.log(demo ? m.total + " simulated scenarios. These results cannot estimate real-world accuracy." :
        "Local labels supplied by the user. Their provenance has not been verified.");
    console.log("Rules only | Classified", m.classified, "of", m.total, "| Unknown", m.unknown);
    console.log("TP", m.tp, "| TN", m.tn, "| FP", m.fp, "| FN", m.fn);
    console.log("Accuracy", percent(m.accuracy), "| Precision", percent(m.precision),
        "| Recall", percent(m.recall), "| F1", percent(m.f1));
    console.log("False positive rate", percent(m.falsePositiveRate), "| False negative rate", percent(m.falseNegativeRate));
    console.log("Fixed workload | Rules p95", workload.rules.p95Ms.toFixed(3),
        "ms | With in-memory list p95", workload.combined.p95Ms.toFixed(3), "ms");
    console.log("Offline privacy checks", Object.values(checks).filter(Boolean).length, "of", Object.keys(checks).length);
    console.log(demo ? "Open reports/evaluation.html" : "Open reports/local-evaluation.html");
    if (!ok) process.exitCode = 1;
} catch {
    // JSON syntax errors and OS messages can include private text or paths.
    console.error("Evaluation stopped. " + step + " Ignore any previous report.");
    process.exitCode = 1;
}
