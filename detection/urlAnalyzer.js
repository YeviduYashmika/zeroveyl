// Zeroveyl - URL Analysis Engine
// Analyzes URLs using rule-based security indicators.

const SUSPICIOUS_KEYWORDS = [
    "login",
    "verify",
    "secure",
    "update",
    "password",
    "confirm",
    "account",
    "urgent",
    "suspended",
    "recover"
];

export function analyzeURL(inputURL) {

    const findings = [];

    function addFinding(type, message, severity, score) {
        findings.push({
            type,
            message,
            severity,
            score
        });
    }

    try {

        const url = new URL(inputURL);

        // Support HTTP and HTTPS websites only
        if (!["http:", "https:"].includes(url.protocol)) {
            return {
                status: "unsupported",
                riskScore: null,
                findings: []
            };
        }

        const hostname = url.hostname
            .toLowerCase()
            .replace(/\.$/, "");

        // 1. Unencrypted connection
        if (url.protocol === "http:") {
            addFinding(
                "INSECURE_PROTOCOL",
                "Website uses an unencrypted HTTP connection.",
                "low",
                10
            );
        }

        // 2. IP-based URL
        const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/;

        const isIPAddress =
            ipv4Pattern.test(hostname) ||
            (hostname.startsWith("[") &&
             hostname.endsWith("]"));

        if (isIPAddress) {
            addFinding(
                "IP_BASED_URL",
                "Website uses an IP address instead of a domain name.",
                "medium",
                20
            );
        }

        // 3. Excessive URL length
        if (url.href.length > 200) {
            addFinding(
                "LONG_URL",
                "Website URL is unusually long.",
                "low",
                10
            );
        }

        // 4. Suspicious keywords
        const searchableText =
            `${hostname} ${url.pathname}`.toLowerCase();

        const matchedKeywords = SUSPICIOUS_KEYWORDS.filter(
            keyword => searchableText.includes(keyword)
        );

        if (matchedKeywords.length > 0) {
            addFinding(
                "SUSPICIOUS_KEYWORDS",
                "Potential phishing-related keywords: " +
                matchedKeywords.join(", "),
                "low",
                10
            );
        }

        // 5. Misleading user information
        if (url.username || url.password) {
            addFinding(
                "URL_USERINFO",
                "URL contains potentially misleading user information.",
                "medium",
                25
            );
        }

        // 6. Excessive hostname depth
        const hostnameLabels = hostname.split(".");

        if (!isIPAddress && hostnameLabels.length > 5) {
            addFinding(
                "EXCESSIVE_SUBDOMAINS",
                "Website has an unusually nested hostname.",
                "low",
                10
            );
        }

        // 7. Non-standard web port
        if (url.port !== "") {
            addFinding(
                "UNUSUAL_PORT",
                "Website uses a non-standard web port.",
                "low",
                5
            );
        }

        // 8. Excessive URL encoding
        const encodedCharacters =
            url.href.match(/%[0-9a-fA-F]{2}/g) || [];

        if (encodedCharacters.length >= 5) {
            addFinding(
                "URL_OBFUSCATION",
                "URL contains multiple encoded characters.",
                "low",
                10
            );
        }

        // Calculate internal risk score
        const riskScore = Math.min(
            findings.reduce(
                (total, finding) => total + finding.score,
                0
            ),
            100
        );

        return {
            status: "analyzed",
            hostname,
            riskScore,
            findings
        };

    } catch {

        return {
            status: "invalid",
            riskScore: null,
            findings: []
        };

    }

}