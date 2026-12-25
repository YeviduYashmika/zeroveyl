// Shared pattern checks. Query targets are only examined in the offline study and lab.
import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { extractDomainInfo, isOfficialDomain } from "../utils/domainUtils.js";

export const featureText = Object.freeze({
    digitHeavy: "A host label has at least five digits covering half or more of the label.",
    alternating: "A host label switches between letters and digits at least five times.",
    segmented: "A host label contains at least three hyphens between words or numbers.",
    hostAction: "The host includes an account or sign-in term.",
    pathAction: "The path includes an account or sign-in term.",
    brandContext: "A host label names a brand alongside an account action outside its recognized domains.",
    encodedAction: "Decoding the path reveals an account term hidden by percent encoding.",
    outsideTarget: "A navigation parameter points to a different site. This can occur in normal sign-in flows.",
    plainTarget: "An HTTPS page names an HTTP destination in a navigation parameter."
});

const actions = new Set(["signin", "login", "verify", "verification", "password",
    "reset", "recover", "recovery", "unlock", "account", "authenticate", "validate"]);
const targets = new Set(["redirect", "redirect_uri", "redirect_url", "url", "next",
    "continue", "return", "returnto", "return_url", "returnurl", "destination", "target"]);
const words = text => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function hasAction(tokens) {
    return tokens.some((t, i) => actions.has(t) ||
        ((t === "sign" || t === "log") && tokens[i + 1] === "in"));
}

export function decodePath(path) {
    let decoded = path;
    for (let pass = 0; pass < 2 && decoded.includes("%"); pass++) {
        // Only decode ASCII bytes. A malformed escape cannot erase other evidence.
        decoded = decoded.replace(/%([0-7][a-f0-9])/gi,
            (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    }
    return decoded;
}

function pathFeatures(path, flags) {
    const before = hasAction(words(path));
    if (before || hasAction(words(decodePath(path)))) {
        flags.add("pathAction");
        if (!before) flags.add("encodedAction");
    }
}

export function labelPatterns(label, flags = new Set()) {
    if (!label || label.startsWith("xn--")) return flags;
    const digits = (label.match(/[0-9]/g) || []).length;
    if (digits >= 5 && digits * 2 >= label.length) flags.add("digitHeavy");
    if ((label.match(/[a-z](?=[0-9])|[0-9](?=[a-z])/g) || []).length >= 5) {
        flags.add("alternating");
    }
    if ((label.match(/[a-z0-9]-(?=[a-z0-9])/g) || []).length >= 3) flags.add("segmented");
    return flags;
}

function hostFeatures(info, flags) {
    if (info.isIP || !info.domainName) return;
    // Exclude public suffixes, including private hosting suffixes. Never measure
    // the ASCII encoding of an internationalized label as random-looking text.
    const labels = [...info.subdomain.split("."), info.domainName]
        .filter(label => label && !label.startsWith("xn--"));
    for (const label of labels) labelPatterns(label, flags);
    const tokens = labels.flatMap(words);
    if (hasAction(tokens)) flags.add("hostAction");
    if ((flags.has("hostAction") || flags.has("pathAction")) &&
        TRUSTED_BRANDS.some(brand => brand.keywords.some(k => tokens.includes(k)) &&
            !isOfficialDomain(info.hostname, brand.domains))) flags.add("brandContext");
}

const site = info => info.registrableDomain || info.hostname;

function targetFeatures(url, info, flags) {
    // URLSearchParams decodes once. Inspect named targets only, with no recursion.
    for (const [key, value] of url.searchParams) {
        if (!targets.has(key.toLowerCase()) || !/^(?:https?:)?\/\//i.test(value)) continue;
        let destination;
        try { destination = new URL(value, url); } catch { continue; }
        const other = extractDomainInfo(destination.href);
        if (!other) continue;
        if (site(other) !== site(info)) flags.add("outsideTarget");
        if (url.protocol === "https:" && destination.protocol === "http:") flags.add("plainTarget");
    }
}

export function addressFeatures(input) {
    if (typeof input !== "string" || input.length > 4096 || /[\u0000-\u001f\u007f]/.test(input)) return null;
    const info = extractDomainInfo(input);
    if (!info) return null;
    const url = new URL(input);
    if (url.href.length > 4096 || url.username || url.password) return null;
    const flags = new Set();
    pathFeatures(url.pathname, flags);
    hostFeatures(info, flags);
    targetFeatures(url, info, flags);
    return [...flags];
}
