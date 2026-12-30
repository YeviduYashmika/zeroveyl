// Zeroveyl - Domain Analysis Engine

import { TRUSTED_BRANDS } from "../data/trustedBrands.js";

import {
    analyzeBrandIdentity
} from "../utils/brandUtils.js";

import {
    extractDomainInfo,
    isOfficialDomain
} from "../utils/domainUtils.js";

import {
    editMetrics,
    isAdjacentTransposition
} from "../utils/stringSimilarity.js";

import {
    compareVisualProfiles, visualProfile
} from "../utils/characterUtils.js";

// Only bundled keywords live across analyses. Never retain a visited domain.
const keywordProfiles = new Map(TRUSTED_BRANDS.flatMap(brand =>
    brand.keywords.filter(word => word.length >= 5).map(word => [word, visualProfile(word)])));

export function analyzeDomain(inputURL) {

    const findings = [];
    const domainInfo = extractDomainInfo(inputURL);

    if (!domainInfo) {
        return {
            status: "unavailable",
            domainInfo: null,
            findings
        };
    }

    if (
        domainInfo.isIP ||
        !domainInfo.domainName ||
        !domainInfo.isKnownSuffix
    ) {
        return {
            status: "skipped",
            domainInfo,
            findings
        };
    }

    const { hostname, domainName } = domainInfo;

    const candidates = [];
    const profile = visualProfile(domainName);

    for (const brand of TRUSTED_BRANDS) {

    if (isOfficialDomain(hostname, brand.domains)) {
        continue;
    }

    // Analyze brand identity mismatches
    const identityFinding = analyzeBrandIdentity(
        domainInfo,
        brand
    );

    if (identityFinding) {

        candidates.push({
            brand,
            ...identityFinding
        });
    }

    for (const keyword of brand.keywords) {
            if (keyword.length < 5) {
                continue;
            }

            if (domainName === keyword) {
                continue;
            }

            // Visual character analysis
            const visual = compareVisualProfiles(profile, keywordProfiles.get(keyword));

            if (visual.isMatch) {

                candidates.push({
                    brand,
                    type: visual.technique === "unicode_homograph"
                        ? "POTENTIAL_HOMOGRAPH"
                        : "VISUAL_CHARACTER_SUBSTITUTION",

                    technique: visual.technique,

                    message: visual.technique === "unicode_homograph"
                        ? `Domain uses Unicode characters resembling ${brand.name}.`
                        : `Domain uses visually similar characters to ${brand.name}.`,

                    severity: "high",
                    score: 50,
                    priority: 3,
                    similarity: 1,
                    mixedScripts: visual.mixedScripts
                });
            }

            // Existing typosquatting analysis
            if (
                Math.abs(domainName.length - keyword.length) > 1
            ) {
                continue;
            }

            const { distance, similarity } = editMetrics(domainName, keyword);

            const transposition = isAdjacentTransposition(
                domainName,
                keyword
            );

            const isTypo =
                (distance === 1 && similarity >= 0.8) ||
                transposition;

            if (isTypo) {

                candidates.push({
                    brand,
                    type: "POTENTIAL_TYPOSQUATTING",

                    message:
                        `Domain name closely resembles ${brand.name}.`,

                    technique: transposition
                        ? "character_transposition"
                        : "single_character_edit",

                    severity: "medium",
                    score: 35,
                    priority: 1,
                    similarity
                });
            }
        }
    }

    // Prioritize stronger evidence
    candidates.sort(
        (a, b) =>
            b.priority - a.priority ||
            b.similarity - a.similarity
    );

    if (candidates.length > 0) {

        const match = candidates[0];

        // Preserve related evidence without
        // counting the same threat twice
        const relatedTypes = [
            ...new Set(
                candidates
                    .filter(candidate =>
                        candidate.brand.id === match.brand.id
                    )
                    .map(candidate => candidate.type)
            )
        ];

        findings.push({
            type: match.type,
            message: match.message,
            severity: match.severity,
            score: match.score,
            brand: match.brand.name,
            officialDomains: match.brand.domains,
            detectedDomain: domainInfo.registrableDomain,
            technique: match.technique,
            mixedScripts: match.mixedScripts ?? false,
            sensitiveKeywords: match.sensitiveKeywords ?? [],
            relatedTypes
        });
    }

    return {
        status: "analyzed",
        domainInfo,
        findings
    };
}
