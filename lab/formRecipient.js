import { extractDomainInfo } from "../utils/domainUtils.js";

// Only the lab's preconfigured example has this agreement. A form cannot
// declare itself an expected partner. No real identity providers are listed.
function matchesExample(page, target, method, password) {
    return password === true && method === "POST" &&
        page.href === "https://portal.test/login" &&
        target.href === "https://id.partner.test/session";
}

// Inputs are URL objects from the lab's .test-only parser. Return categories
// without disclosing addresses, paths, field values or query parameters.
export function compareRecipient(page, target, method, password) {
    if (!page || !target) return "unknown";
    if (page.origin === target.origin) return "same-origin";
    if (page.hostname === target.hostname) return "same-host";

    const from = extractDomainInfo(page.href)?.registrableDomain;
    const to = extractDomainInfo(target.href)?.registrableDomain;
    if (!from || !to) return "unknown";
    if (from === to) return "same-domain";
    if (matchesExample(page, target, method, password)) return "expected-external";

    // Compare complete labels in the destination subdomain only. A familiar
    // string in a path, query or longer label is insufficient evidence.
    const subdomain = target.hostname.slice(0, -(to.length + 1));
    if (("." + subdomain + ".").includes("." + from + ".")) return "embedded-domain";
    return "external";
}
