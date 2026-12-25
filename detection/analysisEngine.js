// Zeroveyl - Central Analysis Engine

import { correlateAddress } from "./correlation.js";
import { analyzeURL } from "./urlAnalyzer.js";
import { analyzeDomain } from "./domainAnalyzer.js";

const SEVERITY_PRIORITY = {
    high: 3,
    medium: 2,
    low: 1
};

export function analyzeWebsite(inputURL) {
    return correlateAddress(inputURL, analyzeBaseline(inputURL));
}

// Keep the Phase 4.7 rules available for paired, offline comparisons.
export function analyzeBaseline(inputURL) {

    // Phase 2 - URL analysis
    const urlAnalysis = analyzeURL(inputURL);

    if (urlAnalysis.status !== "analyzed") {
        return {
            status: urlAnalysis.status,
            hostname: null,
            riskScore: null,
            domainInfo: null,
            findings: []
        };
    }

    // Phase 3 - Domain analysis
    const domainAnalysis = analyzeDomain(inputURL);

    // Combine evidence from both engines
    const combinedFindings = [
        ...urlAnalysis.findings.map(finding => ({
            ...finding,
            source: "url"
        })),

        ...domainAnalysis.findings.map(finding => ({
            ...finding,
            source: "domain"
        }))
    ];

    // Remove duplicate finding types
    const uniqueFindings = new Map();

    for (const finding of combinedFindings) {

        const existing = uniqueFindings.get(
            finding.type
        );

        if (
            !existing ||
            finding.score > existing.score
        ) {
            uniqueFindings.set(
                finding.type,
                finding
            );
        }
    }

    const findings = [...uniqueFindings.values()];

    // Avoid counting the same sensitive hostname
    // keywords as independent evidence
    const brandKeywordFinding = findings.find(
        finding =>
            finding.type === "BRAND_KEYWORD_COMBINATION"
    );

    if (brandKeywordFinding) {

        const keywordIndex = findings.findIndex(
            finding =>
                finding.type === "SUSPICIOUS_KEYWORDS"
        );

        if (keywordIndex !== -1) {
            findings.splice(keywordIndex, 1);
        }
    }

    // Prioritize important findings in the UI
    findings.sort(
        (a, b) =>
            (SEVERITY_PRIORITY[b.severity] || 0) -
            (SEVERITY_PRIORITY[a.severity] || 0) ||
            b.score - a.score
    );

    // Calculate combined internal risk
    let riskScore = Math.min(
        findings.reduce(
            (total, finding) => total + finding.score,
            0
        ),
        100
    );

    // Misleading URL user information deserves
    // at least a Suspicious classification
    if (
        findings.some(
            finding => finding.type === "URL_USERINFO"
        )
    ) {
        riskScore = Math.max(riskScore, 30);
    }

    return {
        status: "analyzed",
        hostname: urlAnalysis.hostname,
        riskScore,
        domainInfo: domainAnalysis.domainInfo,
        findings,

        engineStatus: {
            url: urlAnalysis.status,
            domain: domainAnalysis.status
        }
    };
}