// Zeroveyl - Threat Classification Engine

export function classifyRisk(analysis) {

    // Handle unavailable or incomplete analysis
    if (!analysis || analysis.status !== "analyzed") {
        return {
            level: "unknown",
            verdict: "Unknown",
            description: "Website security could not be assessed.",
            recommendation: "Proceed carefully.",
            findings: []
        };
    }

    const { riskScore, findings } = analysis;

    // High-risk classification
    if (riskScore >= 60) {
        return {
            level: "high",
            verdict: "High Risk",
            description: "Multiple concerning URL indicators detected.",
            recommendation:
                "Avoid entering sensitive information and leave if unsure.",
            findings
        };
    }

    // Suspicious classification
    if (riskScore >= 30) {
        return {
            level: "suspicious",
            verdict: "Suspicious",
            description: "Potential security concerns detected.",
            recommendation:
                "Verify the website before sharing sensitive information.",
            findings
        };
    }

    // Low-risk classification
    return {
        level: "low",
        verdict: "Low Risk",
        description:
            "No strong phishing indicators detected by URL analysis.",
        recommendation:
            "Browse with normal caution. Website safety is not guaranteed.",
        findings
    };

}