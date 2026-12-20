// A provisional rule for the development build. A new domain alone is weak
// evidence. Age can reinforce an existing brand warning, never certify safety.
export const RECENT_DAYS = 30;

export function applyDomainAge(assessment, days) {
    if (!Number.isSafeInteger(days) || days < 0 || days >= RECENT_DAYS ||
        assessment.level !== "suspicious") return assessment;

    const identity = assessment.findings.find(f => f.source === "domain" && f.brand);
    if (!identity) return assessment;

    return {
        ...assessment,
        level: "high",
        verdict: "High Risk",
        description: `A recently registered domain may be impersonating ${identity.brand}.`,
        recommendation: "Avoid entering sensitive information. Open the service from a trusted bookmark.",
        findings: [{
            type: "RECENT_DOMAIN_WITH_BRAND_WARNING",
            source: "registration",
            severity: "high",
            message: `Registered within the last ${RECENT_DAYS} days, alongside a brand impersonation warning.`
        }, ...assessment.findings]
    };
}
