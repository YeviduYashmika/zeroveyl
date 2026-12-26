import { extractDomainInfo } from "../utils/domainUtils.js";

// Fixed teaching examples, independent of the extension's real brand list.
const brands = [
    { id: "portal", name: "Portal Desk", domain: "portal.test" },
    { id: "cedar", name: "Cedar Mail", domain: "cedar.test" }
];

// Only recognize a whole sign-in phrase. An article mentioning a product,
// a URL and an unrelated substring do not assert this login page's identity.
function claim(text) {
    if (typeof text !== "string" || text.length > 160) return null;
    const line = text.trim().replace(/\s+/g, " ").toLowerCase();
    return brands.find(({ name }) => {
        const brand = name.toLowerCase();
        return line === "sign in to " + brand || line === brand + " | sign in";
    }) ?? null;
}

function compare(url, domain) {
    const actual = url && extractDomainInfo(url.href)?.registrableDomain;
    return !actual ? "unknown" : actual === domain ? "match" : "mismatch";
}

// The caller supplies parsed fixture URLs and the independently computed
// Phase 5.2 relationship. A label in the form cannot grant a provider exception.
export function compareIdentity(title, heading, page, target, relationship) {
    const a = claim(title);
    const b = claim(heading);
    const brand = a ?? b;
    if (!brand || (a && b && a !== b)) {
        return { status: brand ? "conflict" : "no-claim", brand: null,
            page: "unknown", recipient: "unknown" };
    }
    const from = compare(page, brand.domain);
    const provider = brand.id === "portal" && from === "match" && relationship === "expected-external";
    const to = provider ? "provider" : compare(target, brand.domain);
    let status = "aligned";
    if (from === "mismatch") status = to === "mismatch" ? "both-mismatch" : "page-mismatch";
    else if (to === "mismatch") status = "recipient-mismatch";
    else if (from === "unknown" || to === "unknown") status = "incomplete";
    else if (provider) status = "provider";
    // Return only known catalog metadata and categories, never supplied text.
    return { status, brand: brand.name, expectedDomain: brand.domain, page: from, recipient: to };
}
