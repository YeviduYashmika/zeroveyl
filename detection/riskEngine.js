// Zeroveyl - Threat Classification Engine

export const WARNING_SCORE = 30;

export function classifyRisk(analysis, listStatus = "skipped") {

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

    // Independent evidence takes precedence without changing the rule score.
    if (listStatus === "match") {
        return {
            level: "high",
            verdict: "Reported Phishing",
            description: "This exact URL appears in your local phishing list.",
            recommendation: "Leave this page. Open the service from a trusted bookmark.",
            findings: [{
                type: "PHISHING_LIST_MATCH",
                source: "intelligence",
                severity: "high",
                message: "The matching record was marked verified and online in the imported file."
            }, ...findings]
        };
    }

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
    if (riskScore >= WARNING_SCORE) {
        if (analysis.correlation === "HTTP_ACCOUNT_ACTION") {
            return {
                level: "suspicious",
                verdict: "Suspicious",
                description: "This looks like an account page over an unencrypted connection.",
                recommendation: "Do not enter credentials here. Use a trusted HTTPS address.",
                findings
            };
        }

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

    // An expired or failed check must never weaken a local warning.
    if (listStatus === "expired" || listStatus === "unavailable") {
        return {
            level: "unknown",
            verdict: "Unknown",
            description: "Local rules found no strong indicators. The list check was incomplete.",
            recommendation: "Verify the address independently and refresh your list.",
            findings
        };
    }

    // Low-risk classification
    return {
        level: "low",
        verdict: "Low Risk",

        description:
            "The address checks found no strong warning. Page content was not checked.",

        recommendation:
            "Verify the domain before signing in or sharing sensitive information.",

        findings
    };
}