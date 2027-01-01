import { readSnapshot } from "../popup/pageCheck.js";
import { combineAssessment } from "../detection/combinedAssessment.js";
import { assessWebsite } from "../detection/assessWebsite.js";

export function validSender(sender, extensionId) {
    return sender.id === extensionId && sender.frameId === 0 && Number.isInteger(sender.tab?.id) &&
        /^https?:\/\//.test(sender.url ?? "");
}

export async function decide(url, snapshot, read) {
    const page = readSnapshot([{ frameId: 0, result: snapshot }], new URL(url).protocol);
    if (!page) return null;
    const { assessment, analysis } = await assessWebsite(url, read);
    const result = combineAssessment(assessment, page, analysis.hostname);
    const login = page.passwords?.fields > 0 || page.passwords?.signals?.code;
    if (result.level !== "high" && !(login && result.level === "suspicious")) return null;
    return {
        high: result.level === "high", title: result.verdict, host: analysis.hostname,
        reason: result.description, action: result.recommendation,
        details: result.findings.map(f => f.message)
    };
}
