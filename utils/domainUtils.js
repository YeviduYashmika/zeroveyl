// Zeroveyl - Domain Utilities

import { parse } from "tldts";

// Extract structured domain information
export function extractDomainInfo(inputURL) {

    try {

        const url = new URL(inputURL);

        if (!["http:", "https:"].includes(url.protocol)) {
            return null;
        }

        const hostname = url.hostname
            .toLowerCase()
            .replace(/\.$/, "");

        const parsed = parse(hostname, {
            allowPrivateDomains: true
        });

        return {
            hostname,
            registrableDomain: parsed.domain || null,
            publicSuffix: parsed.publicSuffix || null,
            domainName: parsed.domainWithoutSuffix || null,
            subdomain: parsed.subdomain || "",
            isIP: parsed.isIp === true,
            isPrivateSuffix: parsed.isPrivate === true,
            isIDN: hostname.split(".").some(
                label => label.startsWith("xn--")
            ),
            isKnownSuffix:
                parsed.isIcann === true ||
                parsed.isPrivate === true
        };

    } catch {

        return null;

    }
}

// Normalize hostname for domain comparisons
function normalizeHostname(hostname) {

    if (typeof hostname !== "string") {
        return "";
    }

    return hostname
        .trim()
        .toLowerCase()
        .replace(/\.$/, "");
}

// Check exact domain or proper subdomain relationship
export function isOfficialDomain(hostname, officialDomains) {

    const normalized = normalizeHostname(hostname);

    if (!normalized || !Array.isArray(officialDomains)) {
        return false;
    }

    return officialDomains.some(domain => {

        const official = normalizeHostname(domain);

        if (!official) {
            return false;
        }

        return normalized === official ||
            normalized.endsWith("." + official);

    });

}