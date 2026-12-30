import { execFileSync } from "node:child_process";
import { openAsBlob } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { checkBuild } from "./extensionPolicy.js";
import { validateHoldout } from "./evaluation/holdout.js";
import { csvBytes } from "./evaluation/uci.js";
import { validatePages } from "./evaluation/pageValidation.js";
import { counts, evaluate } from "./evaluation/correlation.js";
import { inputs, measure } from "./evaluation/performance.js";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { checked, render } from "./evaluation/finalReport.js";

const root = new URL("../", import.meta.url);
const file = name => new URL("reports/" + name, root);
let attempted = false;
globalThis.fetch = () => { attempted = true; throw Error("Offline evaluation"); };

async function run() {
    if (process.argv.length > 3) throw Error("Provide at most one UCI CSV file");
    const files = checkBuild(fileURLToPath(root));
    let uci = null;
    if (process.argv.length === 3) {
        const input = await openAsBlob(process.argv[2]);
        if (input.size !== csvBytes) throw Error("Unexpected CSV size");
        const { baseline, metrics, ruleBuild, sampleDigest, ruleDigest, csvDigest } =
            validateHoldout(new Uint8Array(await input.arrayBuffer()));
        uci = { baseline, metrics, ruleBuild, sampleDigest, ruleDigest, csvDigest };
    }
    // Run the guarded lab process first. Never continue after a failed audit.
    execFileSync(process.execPath, ["--expose-gc", "scripts/auditLab.js"],
        { cwd: fileURLToPath(root), stdio: "inherit" });
    const lab = JSON.parse(await readFile(file("lab-audit.json"), "utf8"));
    const { before, after, phishing, benign } = validatePages();
    const report = {
        generated: new Date().toISOString(), version: lab.build.version, node: process.version,
        files, privacy: checked(lab.privacy, 8), reliability: checked(lab.reliability, 6),
        uci, pages: { before, after, phishing, benign },
        correlation: counts(evaluate(), "level"), timing: measure(analyzeWebsite, inputs())
    };
    if (attempted) throw Error("Unexpected fetch");
    const html = render(report);
    await writeFile(file("final.json"), JSON.stringify(report, null, 2) + "\n");
    await writeFile(file("final.html"), html);
    console.log(uci ? "UCI holdout included" : "UCI skipped (no CSV provided)");
    console.log("Open reports/final.html and reports/final.json");
}
run().catch(() => {
    console.error("Final evaluation stopped. Check builds, audit and original CSV if supplied. Ignore earlier reports.");
    process.exitCode = 1;
});
