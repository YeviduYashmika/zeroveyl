// Zeroveyl - Threat Classification Engine

export function classifyRisk(analysis) {

    // Handle unavailable or incomplete analysis
    if (
        !analysis ||
        analysis.status !== "analyzed" ||
        !Number.isFinite(analysis.riskScore) ||
        !Array.isArray(analysis.findings)
    ) {
        return {
            level: "unknown",
            verdict: "Unknown",

            description:
                "Website security could not be assessed.",

            recommendation:
                "Proceed carefully.",

            findings: []
        };
    }

    const { riskScore, findings } = analysis;

    // High-risk classification
    if (riskScore >= 60) {

        return {
            level: "high",
            verdict: "High Risk",

            description:
                "Strong security warning indicators detected.",

            recommendation:
                "Avoid entering sensitive information. Access the service through a trusted source.",

            findings
        };
    }

    // Suspicious classification
    if (riskScore >= 30) {

        return {
            level: "suspicious",
            verdict: "Suspicious",

            description:
                "Potential phishing or security concerns detected.",

            recommendation:
                "Verify the website identity before sharing sensitive information.",

            findings
        };
    }

    // Low-risk classification
    return {
        level: "low",
        verdict: "Low Risk",

        description:
            "No strong phishing indicators detected by local analysis.",

        recommendation:
            "Browse with normal caution. Website safety is not guaranteed.",

        findings
    };
}