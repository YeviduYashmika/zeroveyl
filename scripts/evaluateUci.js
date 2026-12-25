// Development task only. The caller supplies the original UCI CSV locally.
import { openAsBlob } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { csvBytes, evaluateCsv } from "./evaluation/uci.js";
import { renderUci, rate } from "./evaluation/uciReport.js";

let attempts = 0;
globalThis.fetch = async () => {
    attempts++;
    throw new Error("Offline evaluation");
};

async function run() {
    if (process.argv.length !== 3) throw new Error();
    const file = await openAsBlob(process.argv[2]);
    if (file.size !== csvBytes) throw new Error();
    const report = evaluateCsv(new Uint8Array(await file.arrayBuffer()));
    if (attempts) throw new Error();
    const output = new URL("../reports/", import.meta.url);
    await mkdir(fileURLToPath(output), { recursive: true });
    await writeFile(new URL("uci.json", output), JSON.stringify(report, null, 2) + "\n");
    await writeFile(new URL("uci.html", output), renderUci(report));
    const m = report.metrics;
    console.log("UCI PhiUSIIL | Frozen sample | URL and domain rules only");
    console.log("Phase 4.7 warnings | Phishing", report.baseline.tp, "| Benign", report.baseline.fp);
    console.log("Phase 4.8 results");
    console.log("Phishing warnings", m.tp, "of 5000 | Missed", m.fn);
    console.log("Benign warnings", m.fp, "of 5000 | Unknown", m.unknown);
    console.log("Recall", rate(m.recall), "| False positive rate", rate(m.falsePositiveRate),
        "| Balanced sample accuracy", rate(m.accuracy));
    console.log("New warnings by reason");
    console.table(report.added);
    console.log("Open reports/uci.html for limitations and sampling details.");
}

try {
    await run();
} catch {
    // Never echo a path, parser exception, partial record or URL.
    console.error("Evaluation stopped. Supply the original UCI 967 CSV to npm run evaluate:uci -- <file>.");
    console.error("Check the file checksum and reports folder permissions. Ignore any earlier report.");
    process.exitCode = 1;
}
