// At most one joint finding can raise a low score to Suspicious.
import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { isOfficialDomain } from "../utils/domainUtils.js";
import { decodePath, labelPatterns } from "./addressFeatures.js";
import { WARNING_SCORE } from "./riskEngine.js";

const accountTerm = /^(?:log-?in|sign-?in|verify|verification|password|reset-password|unlock)$/i;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

function combination(info, url) {
    // Restrict path evidence to a dedicated first segment. A documentation
    // reference, query parameter or fragment is not an account endpoint.
    const first = decodePath(url.pathname).split("/")[1] || "";
    const endpoint = accountTerm.test(first.replace(/\.(?:html?|php|aspx?)$/i, ""));
    const labels = info.subdomain.split(".").filter(Boolean);
    const hostAction = labels.some(label => accountTerm.test(label));

    if (endpoint || hostAction) {
        // The broader token matches stay in the lab. Require a whole label.
        const brand = TRUSTED_BRANDS.find(entry =>
            entry.keywords.some(word => labels.includes(word)) &&
            !isOfficialDomain(info.hostname, entry.domains));
        if (brand) {
            return {
                type: "BRAND_SUBDOMAIN_ACTION",
                source: "domain",
                brand: brand.name,
                officialDomains: brand.domains,
                message: `The subdomain names ${brand.name} outside its recognized domains. The ${endpoint ? "path" : "host"} suggests an account action.`
            };
        }
    }
    if (!endpoint) return null;

    // A transport warning says nothing about the operator's intent.
    if (url.protocol === "http:") {
        return {
            type: "HTTP_ACCOUNT_ACTION",
            source: "url",
            message: "This HTTP address suggests an account action. The connection is unencrypted."
        };
    }

    // Count shape once and only on the registrable label. Infrastructure names,
    // private hosting tenants and Punycode encodings often look machine-generated.
    const label = info.domainName;
    if (info.isPrivateSuffix || !label || label.startsWith("xn--") || uuid.test(label)) return null;
    const shape = labelPatterns(label);
    const mixed = shape.has("alternating") ||
        (shape.has("digitHeavy") && /[a-z]\d|\d[a-z]/.test(label));
    const segmentedAction = shape.has("segmented") && label.split("-").some(t => accountTerm.test(t));
    if (!mixed && !segmentedAction) return null;
    return {
        type: "DOMAIN_SHAPE_ACTION",
        source: "url",
        message: mixed
            ? "The domain has an unusual mix of letters and digits, and the path suggests an account action."
            : "The domain has several hyphens and an account term. The path also suggests an account action."
    };
}

export function correlateAddress(input, base) {
    const info = base.domainInfo;
    if (base.status !== "analyzed" || base.riskScore >= WARNING_SCORE ||
        !info?.registrableDomain || info.isIP || typeof input !== "string" ||
        input.length > 4096 || /[\u0000-\u001f\u007f]/.test(input)) return base;
    const url = new URL(input);
    if (url.username || url.password || url.href.length > 4096) return base;

    const match = combination(info, url);
    if (!match) return base;
    // Replace the generic evidence already explained by the joint finding.
    // Keep other clues, and use only the points needed to reach the threshold.
    const remaining = base.findings.filter(f => f.type !== "SUSPICIOUS_KEYWORDS" &&
        !(match.type === "HTTP_ACCOUNT_ACTION" && f.type === "INSECURE_PROTOCOL"));
    const otherPoints = remaining.reduce((sum, finding) => sum + finding.score, 0);
    const finding = { ...match, severity: "medium", score: WARNING_SCORE - otherPoints };
    return { ...base, correlation: match.type, riskScore: WARNING_SCORE, findings: [finding, ...remaining] };
}
