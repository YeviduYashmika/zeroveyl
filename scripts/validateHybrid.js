import { mkdir, writeFile } from "node:fs/promises";
import { validateHybrid } from "./evaluation/hybridValidation.js";
import { renderHybrid } from "./evaluation/hybridReport.js";

let attempted = false;
globalThis.fetch = async () => {
    attempted = true;
    throw new Error("Offline evaluation");
};

try {
    if (process.argv.length !== 2) throw new Error("This command accepts no input files.");
    const report = await validateHybrid();
    if (attempted) throw new Error("Unexpected network request.");
    const html = renderHybrid(report);
    const folder = new URL("../reports/", import.meta.url);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL("hybrid.json", folder), JSON.stringify(report, null, 2) + "\n");
    await writeFile(new URL("hybrid.html", folder), html);
    console.log("Phase 5.7 |", report.rows.length, "fictional sign-ins | No real-world performance estimate");
    const { url, list, stop, broad } = report.metrics;
    console.table(Object.entries({ "URL and domain": url, "Add demo list": list,
        "Stop only": stop, "Stop or Review": broad }).map(([rule, m]) =>
        ({ rule, caught: m.tp, missed: m.fn, falseAlarms: m.fp, trueNegatives: m.tn, unknown: m.unknown })));
    console.log("Separate list checks on the same cases");
    console.table(report.controls);
    console.log("Open reports/hybrid.html for case explanations. Data saved in reports/hybrid.json.");
} catch (error) {
    console.error("Hybrid validation stopped.", error.message, "Ignore any earlier report.");
    process.exitCode = 1;
}
