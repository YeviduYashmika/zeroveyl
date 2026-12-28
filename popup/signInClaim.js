import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { isOfficialDomain } from "../utils/domainUtils.js";

// Chrome copies only the public keywords into the isolated check. Domain lists
// and all display strings stay in the popup.
export const claimNames = TRUSTED_BRANDS.map(brand => [...brand.keywords]);

export function validClaim(claim, fields) {
    if (!fields) return claim === null;
    if (["none", "conflict", "incomplete"].includes(claim)) return true;
    return !!claim && typeof claim === "object" && !Array.isArray(claim) &&
        Object.keys(claim).sort().join(",") === "brand,source" &&
        Number.isInteger(claim.brand) && claim.brand >= 0 && claim.brand < TRUSTED_BRANDS.length &&
        ["title", "heading", "both"].includes(claim.source);
}

// Called only after validating the entire snapshot. Never show supplied text.
export function describeClaim(claim, hostname) {
    if (claim == null) return null;
    if (claim === "none") return {
        title: "No recognized sign-in claim",
        detail: "The title and first heading did not identify a supported sign-in service."
    };
    if (claim === "incomplete") return {
        title: "Brand check incomplete",
        detail: "Some text was unavailable or outside the supported format. Verify the site independently."
    };
    if (claim === "conflict") return {
        title: "Conflicting sign-in claims",
        detail: "The title and first heading name different services. Verify which service you intended to use.",
        caution: true
    };
    const brand = TRUSTED_BRANDS[claim.brand];
    const where = { title: "Title", heading: "First heading", both: "Title and first heading" }[claim.source];
    const match = isOfficialDomain(hostname, brand.domains);
    const detail = match ?
        "The page host matches a listed domain. This alone cannot verify who runs the page." :
        "The page host is outside the listed domains. The list is limited. Verify the site before signing in.";
    return {
        title: brand.name + (match ? " · Domain match" : " · Domain mismatch"),
        detail: where + " · Listed domains include " + brand.domains.join(", ") + ". " + detail,
        caution: !match
    };
}
