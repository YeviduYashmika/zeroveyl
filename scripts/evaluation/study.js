import { addressFeatures, featureText } from "../../detection/addressFeatures.js";
import { analyzeBaseline } from "../../detection/analysisEngine.js";
import { classifyRisk } from "../../detection/riskEngine.js";
import { compareRules, validateRows } from "./metrics.js";
import { records, selectSample } from "./uci.js";

export function studyCsv(bytes) {
    // Same source and ordering as the baseline. Reserve ranks 1–5000 per
    // class for regression. Study ranks 5001–7500 without touching later ranks.
    const { sample } = selectSample(records(bytes), 2500, 5000);
    return { ...studyRows(sample), comparison: compareRules(sample) };
}

export function studyRows(rows) {
    validateRows(rows);
    const counts = () => ({ phishing: 0, benign: 0 });
    const features = Object.fromEntries(Object.keys(featureText).map(key => [key, counts()]));
    const total = counts(), skipped = counts(), any = counts(), lowWithFeature = counts();
    const rootHttps = counts();
    for (const { url, label } of rows) {
        total[label]++;
        const parsed = new URL(url);
        if (parsed.protocol === "https:" && parsed.pathname === "/" && !parsed.search && !parsed.hash) {
            rootHttps[label]++;
        }
        const flags = addressFeatures(url);
        if (!flags) { skipped[label]++; continue; }
        if (!flags.length) continue;
        any[label]++;
        if (classifyRisk(analyzeBaseline(url)).level === "low") lowWithFeature[label]++;
        for (const key of flags) features[key][label]++;
    }
    return { total, rootHttps, skipped, features, any, lowWithFeature };
}
