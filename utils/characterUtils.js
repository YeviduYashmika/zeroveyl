// Zeroveyl - Character Analysis Utilities

import punycode from "punycode/punycode.js";

import {
    ASCII_CONFUSABLES,
    UNICODE_CONFUSABLES
} from "../data/confusableCharacters.js";

// Decode internationalized domain names
export function decodeDomainName(domainName) {

    if (typeof domainName !== "string") {
        return "";
    }

    try {

        return punycode
            .toUnicode(domainName.toLowerCase())
            .toLowerCase()
            .normalize("NFC");

    } catch {

        return domainName.toLowerCase();

    }
}

// Generate a simplified visual representation
export function createVisualSkeleton(input) {

    if (typeof input !== "string") {
        return "";
    }

    const decoded = decodeDomainName(input);

    return Array.from(decoded)
        .map(character =>
            UNICODE_CONFUSABLES[character] ??
            ASCII_CONFUSABLES[character] ??
            character
        )
        .join("");
}

// Detect Latin, Cyrillic and Greek script mixing
export function hasMixedScripts(input) {

    const decoded = decodeDomainName(input);

    const scripts = [
        /\p{Script=Latin}/u,
        /\p{Script=Cyrillic}/u,
        /\p{Script=Greek}/u
    ];

    const detectedScripts = scripts.filter(
        pattern => pattern.test(decoded)
    );

    return detectedScripts.length > 1;
}

// Compare a domain name against a brand keyword
export function analyzeVisualSimilarity(
    domainName,
    brandKeyword
) {

    if (
        typeof domainName !== "string" ||
        typeof brandKeyword !== "string" ||
        !domainName ||
        !brandKeyword
    ) {
        return {
            isMatch: false,
            technique: null,
            mixedScripts: false
        };
    }

    return compareVisualProfiles(visualProfile(domainName), visualProfile(brandKeyword));
}

// Preserve the same normalization order as the individual string checks.
export function visualProfile(name) {
    const decoded = decodeDomainName(name);
    return { decoded, skeleton: createVisualSkeleton(decoded), mixedScripts: hasMixedScripts(decoded) };
}

export function compareVisualProfiles(domain, keyword) {
    const { decoded, mixedScripts } = domain;

    // Identical names are not visual substitutions
    if (
        decoded === keyword.decoded ||
        domain.skeleton !== keyword.skeleton
    ) {
        return {
            isMatch: false,
            technique: null,
            mixedScripts
        };
    }

    const hasUnicodeConfusable =
        Array.from(decoded).some(
            character =>
                Object.hasOwn(
                    UNICODE_CONFUSABLES,
                    character
                )
        );

    return {
        isMatch: true,

        technique: hasUnicodeConfusable
            ? "unicode_homograph"
            : "character_substitution",

        mixedScripts
    };
}
