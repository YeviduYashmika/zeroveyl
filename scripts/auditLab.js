import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Isolated CLI process. Guard before importing the lab, even for calls caught
// by the detector. This is a set of probes, not a general network sandbox.
let network = 0, storage = 0;
for (const name of ["fetch", "WebSocket", "XMLHttpRequest", "EventSource", "WebTransport"]) {
    Object.defineProperty(globalThis, name, { value: function blocked() {
        network++;
        throw new Error("Offline lab audit");
    } });
}
for (const name of ["localStorage", "sessionStorage", "indexedDB", "caches"]) {
    Object.defineProperty(globalThis, name, { get() {
        storage++;
        throw new Error("Storage disabled for audit");
    } });
}

let step = "Use npm run audit:lab with no arguments and Node.js 24.";
try {
    if (process.argv.length !== 2 || typeof globalThis.gc !== "function") throw new Error();
    step = "Run npm run build and npm run build:lab with the installed dependencies.";
    const { inspectBuild, measureLab } = await import("./evaluation/labAudit.js");
    const { renderLabAudit } = await import("./evaluation/labAuditReport.js");
    const root = fileURLToPath(new URL("../", import.meta.url));
    const { privacy, ...build } = await inspectBuild(root);
    step = "Run npm test and check the lab fixtures.";
    const { reliability, workload } = await measureLab();
    privacy["No calls to guarded network globals in the audit process"] = network === 0;
    privacy["No reads of guarded browser storage globals in the audit process"] = storage === 0;
    const report = { schema: 1, node: process.version, platform: process.platform, arch: process.arch,
        build, privacy, reliability, workload };
    const html = renderLabAudit(report);
    const json = JSON.stringify(report, null, 2) + "\n";
    step = "Unexpected report content. Check the aggregate fields.";
    if (/https?:\/\/|\.test\b|ZV_PRIVATE_MARKER|ZV_HIDDEN_ERROR/i.test(json + html)) throw new Error();
    step = "Check write access to the reports folder.";
    const dir = join(root, "reports");
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "lab-audit.json"), json);
    await writeFile(join(dir, "lab-audit.html"), html);
    console.log("Phase 5.8 | Offline lab |", workload.cases, "cases |", workload.rounds, "paired rounds");
    for (const [name, group] of [["Privacy", privacy], ["Reliability", reliability]]) {
        const passed = Object.values(group).filter(Boolean).length;
        console.log(name, passed, "of", Object.keys(group).length);
        for (const [label, ok] of Object.entries(group)) {
            if (!ok) {
                console.error("REVIEW |", label);
                process.exitCode = 1;
            }
        }
    }
    console.log("Address and list checks per refresh | Independent", workload.cases,
        "| Shared", [...new Set(workload.lookups)].join(", "));
    console.log("Dashboard median | Independent", workload.independent.medianMs.toFixed(2),
        "ms | Shared", workload.shared.medianMs.toFixed(2), "ms");
    console.log("Individual assessment p95", workload.single.p95Ms.toFixed(3), "ms");
    console.log("Open reports/lab-audit.html for memory, scope and limitations.");
} catch {
    console.error("Lab audit stopped.", step, "Ignore any earlier report.");
    process.exitCode = 1;
}
