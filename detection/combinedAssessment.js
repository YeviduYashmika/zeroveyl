import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { isOfficialDomain } from "../utils/domainUtils.js";

// The caller supplies a fresh address/list assessment (possibly strengthened by
// domain age) and the validated main-frame snapshot. Never add page points to
// the URL score or feed a previous combined result back into these rules.
export function combineAssessment(base, page, hostname) {
    if (!page) return base;
    const p = page.passwords;
    const usable = page.html && p && typeof p === "object";
    const hasPassword = usable && p.fields > 0;
    const signals = usable ? p.signals : {};
    const routes = usable ? p.routes : [];
    const claim = hasPassword ? p.claim : null;
    const brand = claim && typeof claim === "object" ? TRUSTED_BRANDS[claim.brand] : null;
    const mismatch = brand && !isOfficialDomain(hostname, brand.domains);
    const conflict = claim === "conflict";
    const domainClue = mismatch && base.findings.some(f => f.source === "domain" && f.brand === brand.name);
    const secret = hasPassword && (signals.pin || signals.recovery);
    const lockout = hasPassword && signals.pressure === "lockout";
    const urgent = hasPassword && signals.pressure === "urgent";
    const insecurePage = (hasPassword || signals.code) && (page.scheme === "http:" || !page.secure);
    const insecureTarget = routes.some(r => r.scheme === "http:");
    const get = routes.some(r => r.method === "get");
    const exposure = insecurePage || insecureTarget || get;
    const external = routes.some(r => r.relation === "other");
    const lookalike = hasPassword && external && base.findings.find(f =>
        f.source === "domain" && f.type === "POTENTIAL_TYPOSQUATTING" && f.brand);
    // A separate form on the page must not supply evidence about this recipient.
    const externalHTTP = lookalike && routes.some(r => r.relation === "other" && r.scheme === "http:");
    const externalGET = lookalike && routes.some(r => r.relation === "other" && r.method === "get");
    const riskyRecipient = externalHTTP || externalGET;
    const escalateRecipient = lookalike && (riskyRecipient || insecurePage || urgent || mismatch || conflict);
    const partial = !usable || page.ready !== "complete" || claim === "incomplete" ||
        signals.code === null || p.unowned > 0 || routes.includes("unknown");

    const clues = [];
    function add(type, message, severity = "medium") {
        clues.push({ source: "page", type, message, severity });
    }
    if (secret) {
        const requested = signals.pin && signals.recovery ? "a card PIN and a recovery phrase" :
            signals.pin ? "a card PIN" : "a recovery phrase";
        add("PAGE_SECRET", "The sign-in page asks for " + requested + ".", "high");
    }
    if (lockout) add("PAGE_LOCKOUT", "An account lockout threat appears alongside a password field.", "high");
    if (mismatch) add("PAGE_BRAND", brand.name + " is named in a sign-in claim outside its listed domains.");
    if (conflict) add("PAGE_CONFLICT", "The title and heading identify different sign-in services.");
    if (insecurePage) add("PAGE_CONNECTION", "A password field or code hint appears on a page without a secure connection.");
    if (insecureTarget) add("PAGE_HTTP_TARGET", "A password form targets an unencrypted HTTP address.");
    if (get) add("PAGE_GET", "A password form uses GET, which can expose named fields in a URL.");
    if (urgent && (external || mismatch || conflict)) {
        add("PAGE_PRESSURE", external ? "Urgent wording appears with a password form targeting another host." :
            "Urgent wording accompanies the sign-in identity warning.");
    }

    if (lookalike && !urgent) add("PAGE_EXTERNAL", "A password form targets another host.");

    // Keep a verified list finding first. A password-specific warning replaces
    // the generic HTTP clue in this view only. Preserve other address evidence.
    const original = base.findings.filter(f => !(insecurePage && f.type === "INSECURE_PROTOCOL"));
    const findings = base.level === "high" ? [...original, ...clues] : [...clues, ...original];
    const result = { ...base, findings, partial };
    // Rank the headline independently of the evidence list. Direct requests
    // need specific advice even when the address already crossed the threshold.
    const listed = original.some(f => f.type === "PHISHING_LIST_MATCH");
    if (base.level === "high" && (listed || !(secret || lockout))) return result;
    if (secret || lockout) {
        return { ...result, level: "high", verdict: "High Risk", directWarning: true,
            description: secret ? clues[0].message : "A lockout threat pressures you to enter a password.",
            recommendation: secret ? "Do not share a card PIN or recovery phrase. Leave this page." :
                "Do not enter credentials. Open the service from a trusted bookmark." };
    }

    const corroborated = (mismatch || conflict) && (exposure || urgent || domainClue);
    function explainRecipient() {
        const pair = "The domain resembles " + lookalike.brand + " and a password form targets another host.";
        if (insecurePage) return pair + " The page lacks a secure connection.";
        if (externalHTTP) return pair + " An external destination uses unencrypted HTTP.";
        if (externalGET) return pair + " An external form uses GET, which can expose passwords in URLs.";
        if (urgent) return pair + " The page urges immediate action.";
        if (conflict) return pair + " The sign-in names conflict.";
        if (mismatch) return pair + " The sign-in name does not match the domain.";
        return pair + " Verify the recipient before signing in.";
    }
    function explainPair() {
        if (!corroborated) {
            return explainRecipient();
        }
        const identity = conflict ? "The title and heading name different sign-in services." :
            brand.name + " sign-in appears outside its listed domains.";
        const reason = insecurePage ? (page.scheme === "http:" ? "The page uses HTTP." :
            "The page lacks a secure context.") :
            insecureTarget ? "A password form targets HTTP." :
            get ? "A password form uses GET." :
            urgent ? "The page urges you to act quickly." :
            "The address also raises a warning for " + brand.name + ".";
        return identity + " " + reason;
    }
    if (corroborated || escalateRecipient) {
        return { ...result, level: "high", verdict: "High Risk",
            description: explainPair(),
            recommendation: "Do not enter credentials. Open the service from a trusted bookmark." };
    }
    if (clues.length) {
        return { ...result, level: "suspicious", verdict: "Suspicious",
            description: lookalike ? explainRecipient() : clues[0].message,
            recommendation: exposure ? "Do not enter sensitive information here. Use a trusted sign-in page." :
                "Verify the service and recipient independently before signing in." };
    }
    if (base.level !== "low") return result;
    if (partial) {
        return { ...result, level: "unknown", verdict: "Unknown",
            description: "The page check was incomplete. Some sign-in risks could not be assessed.",
            recommendation: "Verify the site independently. Check again if the page is still loading." };
    }
    return { ...result,
        description: "No strong warning from the checks performed. This cannot establish safety.",
        recommendation: signals.code ? "Only use a code for a sign-in you started." :
            external ? "Verify that the other host is intended to receive your information." :
            urgent ? "Pause and verify the site before responding to urgent wording." : base.recommendation };
}
