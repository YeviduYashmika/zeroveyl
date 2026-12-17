// Zeroveyl - Brand Identity Utilities

import {
    SENSITIVE_KEYWORDS
} from "../data/sensitiveKeywords.js";

import {
    isOfficialDomain
} from "./domainUtils.js";

// Detect sensitive words attached to a brand name
export function findBrandSensitiveKeywords(
    domainName,
    brandKeyword
) {

    if (
        typeof domainName !== "string" ||
        typeof brandKeyword !== "string" ||
        !domainName ||
        !brandKeyword
    ) {
        return [];
    }

    const domain = domainName.toLowerCase();
    const brand = brandKeyword.toLowerCase();

    const matches = new Set();

    for (const keyword of SENSITIVE_KEYWORDS) {

        const combinations = [
            `${brand}-${keyword}`,
            `${keyword}-${brand}`,
            `${brand}${keyword}`,
            `${keyword}${brand}`
        ];

        if (combinations.includes(domain)) {
            matches.add(keyword);
        }
    }

    // Handle additional hyphen-separated words
    const tokens = domain.split("-");

    if (tokens.includes(brand)) {

        for (const token of tokens) {

            if (SENSITIVE_KEYWORDS.includes(token)) {
                matches.add(token);
            }
        }
    }

    return [...matches];
}

// Detect official domain names embedded
// inside unrelated subdomains
export function hasMisleadingSubdomain(
    subdomain,
    officialDomains
) {

    if (
        typeof subdomain !== "string" ||
        !subdomain ||
        !Array.isArray(officialDomains)
    ) {
        return false;
    }

    const normalized = subdomain.toLowerCase();

    return officialDomains.some(domain => {

        const official = domain.toLowerCase();

        return (
            "." + normalized + "."
        ).includes(
            "." + official + "."
        );
    });
}

// Analyze brand identity mismatches
export function analyzeBrandIdentity(
    domainInfo,
    brand
) {

    if (
        !domainInfo ||
        !brand ||
        !domainInfo.domainName ||
        domainInfo.isIP ||
        !domainInfo.isKnownSuffix
    ) {
        return null;
    }

    const {
        hostname,
        domainName,
        subdomain
    } = domainInfo;

    // Recognized domain for this specific brand
    if (isOfficialDomain(hostname, brand.domains)) {
        return null;
    }

    // Strong evidence: official domain embedded
    // within an unrelated subdomain
    if (
        hasMisleadingSubdomain(
            subdomain,
            brand.domains
        )
    ) {

        return {
            type: "MISLEADING_SUBDOMAIN",

            message:
                `A recognized ${brand.name} domain appears inside an unrelated subdomain.`,

            severity: "high",
            score: 60,
            priority: 5,
            similarity: 1,
            technique: "misleading_subdomain"
        };
    }

    // Exact brand name on an unrecognized domain
    if (brand.keywords.includes(domainName)) {

        return {
            type: "BRAND_DOMAIN_MISMATCH",

            message:
                `Domain uses the ${brand.name} name but does not match our recognized brand domains.`,

            severity: "medium",
            score: 35,
            priority: 2,
            similarity: 1,
            technique: "exact_brand_mismatch"
        };
    }

    // Brand combined with sensitive keywords
    for (const keyword of brand.keywords) {

        const sensitiveWords =
            findBrandSensitiveKeywords(
                domainName,
                keyword
            );

        if (sensitiveWords.length > 0) {

            return {
                type: "BRAND_KEYWORD_COMBINATION",

                message:
                    `Domain combines ${brand.name} with sensitive keywords: ${sensitiveWords.join(", ")}.`,

                severity: "high",
                score: 50,
                priority: 4,
                similarity: 1,
                technique: "brand_keyword_combination",
                sensitiveKeywords: sensitiveWords
            };
        }
    }

    return null;
}
