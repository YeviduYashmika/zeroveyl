import { analyzeWebsite } from "./analysisEngine.js";
import { classifyRisk } from "./riskEngine.js";
import { checkList } from "../intel/phishtank.js";

// A busy database must not keep a local warning off the screen indefinitely.
async function boundedLookup(input, readBucket, timeoutMs) {
    let timer;
    try {
        const timeout = new Promise(resolve => {
            timer = setTimeout(() => resolve("unavailable"), timeoutMs);
        });
        return await Promise.race([checkList(input, readBucket), timeout]);
    } finally {
        clearTimeout(timer);
    }
}

// Keep the existing rules independent of the optional, asynchronous list.
export async function assessWebsite(input, readBucket, timeoutMs = 1500) {
    const analysis = analyzeWebsite(input);
    const listStatus = analysis.status === "analyzed"
        ? await boundedLookup(input, readBucket, timeoutMs)
        : "skipped";
    const assessment = classifyRisk(analysis, listStatus);
    return { analysis, assessment, listStatus };
}
