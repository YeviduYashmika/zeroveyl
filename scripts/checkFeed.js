// Offline validation, using the extension's importer and exact-match lookup.
// Never print parser exceptions, local paths, URLs, hashes or raw feed rows.
import { openAsBlob } from "node:fs";
import { stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { parseList, listState } from "../intel/phishtank.js";

function demoFile() {
    const rows = Array.from({ length: 10000 }, (_, i) => ({
        url: "https://example.test/training/" + i, verified: "yes", online: "yes"
    }));
    rows.push(rows[0], { ...rows[1], verified: "no" }, { ...rows[2], online: "no" });
    return new File([gzipSync(JSON.stringify(rows))], "demo.json.gz");
}

async function localFile(path) {
    const info = await stat(path);
    if (!info.isFile()) throw new Error();
    const data = await openAsBlob(path);
    return new File([data], "snapshot", { lastModified: Math.trunc(info.mtimeMs) });
}

async function run(args) {
    if (args.length !== 1) {
        console.error('Run npm run check:feed -- --demo or npm run check:feed -- "<local file>"');
        return 1;
    }
    const demo = args[0] === "--demo";
    const file = demo ? demoFile() : await localFile(args[0]);
    console.log(demo ? "Synthetic demo · reserved .test addresses" : "Local file · origin unverified");
    const started = performance.now();
    let snapshot;
    try {
        snapshot = await parseList(file);
    } catch (error) {
        console.error("Check stopped. " + error.message);
        return 1;
    }
    const { meta, report } = snapshot;
    if (listState(meta) !== "ready") {
        console.error("File expired during validation. Obtain a fresh snapshot.");
        return 1;
    }
    console.log("Format", report.format);
    console.log("Expanded bytes", report.bytes);
    console.log("Total rows", report.rows);
    console.log("Skipped rows", report.skipped);
    console.log("Duplicate eligible rows", report.duplicates);
    console.log("Unique URLs", meta.count);
    console.log("Sample exact-match check passed");
    console.log("Validation time (ms)", Math.round(performance.now() - started));
    console.log("No sites visited. Your extension list has not changed.");
    return 0;
}

try {
    process.exitCode = await run(process.argv.slice(2));
} catch {
    console.error("Unable to read the local file. Check the path and permissions.");
    process.exitCode = 1;
}
