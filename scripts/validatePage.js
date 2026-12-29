import { mkdir, writeFile } from "node:fs/promises";
import { validatePages } from "./evaluation/pageValidation.js";
import { renderPageReport } from "./evaluation/pageReport.js";

let attempted = false;
globalThis.fetch = () => {
    attempted = true;
    throw new Error("Offline evaluation");
};

try {
    if (process.argv.length !== 2) throw new Error("This command accepts no arguments.");
    const report = validatePages();
    if (attempted) throw new Error("Unexpected network request.");
    report.environment = `Node ${process.version} · ${process.platform} / ${process.arch}`;
    const folder = new URL("../reports/", import.meta.url);
    const html = renderPageReport(report);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL("page-validation.json", folder), JSON.stringify(report, null, 2) + "\n");
    await writeFile(new URL("page-validation.html", folder), html);
    console.log("Phase 6.8 |", report.rows.length, "fictional cases | Offline");
    const { before, after, performanceMs } = report;
    console.table([["Address", before], ["Address + page", after]].map(([checks, m]) =>
        ({ checks, flaggedPhishing: m.tp, missed: m.fn, falseAlarms: m.fp, trueNegatives: m.tn, unknown: m.unknown })));
    console.log("Simulated calculation in Node.js, milliseconds");
    console.table(Object.entries(performanceMs).map(([stage, t]) =>
        ({ stage, samples: t.samples, median: t.medianMs.toFixed(3), p95: t.p95Ms.toFixed(3) })));
    console.log("Open reports/page-validation.html. Counts and timings are in reports/page-validation.json.");
} catch (error) {
    console.error("Page validation failed.", error.message, "Ignore any earlier report.");
    process.exitCode = 1;
}
