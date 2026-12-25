// Local development only. Never print a path, address, query or error payload.
import { openAsBlob } from "node:fs";
import { csvBytes } from "./evaluation/uci.js";
import { studyCsv } from "./evaluation/study.js";

let attempted = false;
globalThis.fetch = async () => { attempted = true; throw new Error("Offline study"); };

try {
    if (process.argv.length !== 3) throw new Error();
    const file = await openAsBlob(process.argv[2]);
    if (file.size !== csvBytes) throw new Error();
    const report = studyCsv(new Uint8Array(await file.arrayBuffer()));
    if (attempted) throw new Error();
    console.log("Phase 4.8 | UCI development sample | Ranks 5001–7500 per class");
    console.table({ total: report.total, rootHttps: report.rootHttps, skipped: report.skipped,
        ...report.features, any: report.any, lowWithFeature: report.lowWithFeature });
    console.log("Counts overlap. Only selected combinations can raise a warning.");
    const { baseline, current } = report.comparison;
    console.table({
        "4.7 warnings": { phishing: baseline.tp, benign: baseline.fp },
        "4.8 warnings": { phishing: current.tp, benign: current.fp }
    });
    console.log("New warnings by reason");
    console.table(report.comparison.added);
    console.log("lowWithFeature counts Phase 4.7 Low Risk results with one or more experimental features.");
    console.log("Review the mix of HTTPS homepages before interpreting the legitimate column.");
} catch {
    console.error("Study stopped. Provide the original UCI 967 CSV to npm run study:features -- <file>.");
    process.exitCode = 1;
}
