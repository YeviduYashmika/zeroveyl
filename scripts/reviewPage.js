import { mkdir, writeFile } from "node:fs/promises";
import { reviewPages } from "./evaluation/pageReview.js";
import { renderPageReview } from "./evaluation/pageReviewReport.js";

let attempted = false;
globalThis.fetch = () => {
    attempted = true;
    throw new Error("Offline review");
};

try {
    if (process.argv.length !== 2) throw new Error("This command accepts no arguments.");
    const report = reviewPages();
    const html = renderPageReview(report);
    if (attempted) throw new Error("Unexpected network request.");
    const folder = new URL("../reports/", import.meta.url);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL("page-review.json", folder), JSON.stringify(report, null, 2) + "\n");
    await writeFile(new URL("page-review.html", folder), html);
    const { metrics, mixed, warnMixedLow } = report;
    console.log("Phase 7.1 |", metrics.total, "fictional cases |", mixed.length, "groups with opposite labels");
    console.log("Missed", metrics.fn, "| False alarms", metrics.fp, "| Unknown", metrics.unknown);
    console.log("What if | Additional phishing warnings", warnMixedLow.addedPhishing,
        "| Additional false alarms", warnMixedLow.addedBenign);
    console.log("Open reports/page-review.html for the review. Data saved in reports/page-review.json.");
} catch (error) {
    console.error("Page review failed.", error.message, "Ignore any previous report.");
    process.exitCode = 1;
}
