import { openAsBlob } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { validateHoldout } from "./evaluation/holdout.js";
import { renderHoldout } from "./evaluation/holdoutReport.js";
import { csvBytes } from "./evaluation/uci.js";
import { rate } from "./evaluation/uciReport.js";

let attempted = false;
globalThis.fetch = async () => {
    attempted = true;
    throw new Error("Offline evaluation");
};

try {
    if (process.argv.length !== 3) throw new Error();
    const file = await openAsBlob(process.argv[2]);
    if (file.size !== csvBytes) throw new Error();
    const report = validateHoldout(new Uint8Array(await file.arrayBuffer()));
    if (attempted) throw new Error();
    const html = renderHoldout(report);
    const folder = new URL("../reports/", import.meta.url);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL("holdout.json", folder), JSON.stringify(report, null, 2) + "\n");
    await writeFile(new URL("holdout.html", folder), html);
    const { baseline, metrics: m, added, controls } = report;
    console.log("Phase 4.9 | UCI holdout | Ranks 7501-12500 per class | URL and domain rules");
    console.log("Phase 4.7 warnings | Phishing", baseline.tp, "| Benign", baseline.fp);
    console.log("Phase 4.8 warnings | Phishing", m.tp, "| Benign", m.fp, "| Missed", m.fn, "| Unknown", m.unknown);
    console.log("Recall", rate(m.recall), "| False positive rate", rate(m.falsePositiveRate));
    console.log("Additional warnings by reason");
    console.table(added);
    console.log("Separate fictional controls | All assumed benign");
    console.table(controls.map(({ name, total, fp, reasons }) => ({ name, total, warnings: fp, ...reasons })));
    console.log("Open reports/holdout.html for limitations and sampling details.");
} catch {
    console.error("Validation stopped. Check the original UCI 967 CSV, Phase 4.8 source files and output permissions.");
    console.error("Run npm run validate:holdout -- <file> with the locked dependencies. Ignore any earlier report.");
    process.exitCode = 1;
}
