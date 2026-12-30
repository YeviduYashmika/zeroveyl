// Only synthetic strings. No network, browser history, clock-dependent verdicts or imported feeds.
import { performance } from "node:perf_hooks";
import { TRUSTED_BRANDS } from "../../data/trustedBrands.js";

export function inputs() {
    const urls = new Set(["http://127.0.0.1:8080/", "https://localhost/", "chrome://settings/",
        "https://xn--bcher-kva.de/", "https://bücher.de/", "https://desk.test/", "invalid"]);
    for (const { keywords, domains } of TRUSTED_BRANDS) {
        for (const domain of domains) urls.add("https://" + domain + "/");
        for (const word of keywords) {
            const tail = word.slice(1);
            for (const name of [word, tail, word + "z", "z" + tail, word[1] + word[0] + word.slice(2),
                word.replace(/[oal]/, "0"), "а" + tail, "service-" + word, word + "-account"]) {
                urls.add("https://" + name + ".com/");
            }
            urls.add("http://" + word + ".com.desk.co.uk/login");
        }
    }
    for (let i = 0; i < 64; i++) urls.add("https://shop" + i + ".example" + i + ".com/");
    return [...urls];
}

export function measure(analyze, urls) {
    let findings = 0;
    function batch() {
        const start = performance.now();
        for (const url of urls) findings += analyze(url).findings.length;
        return performance.now() - start;
    }
    for (let i = 0; i < 4; i++) batch();
    const times = Array.from({ length: 15 }, batch).sort((a,b) => a - b);
    return { inputs: urls.length, batches: times.length, medianBatchMs: +times[7].toFixed(2),
        medianUsPerInput: +(times[7] * 1000 / urls.length).toFixed(2), findingsAcross19Runs: findings };
}
