import { TRUSTED_BRANDS } from "../data/trustedBrands.js";

// Exact page origins only. These entries grant no permission or score exemption.
const providers = new Map([
    ["https://accounts.google.com", "google"],
    ["https://login.microsoftonline.com", "microsoft"],
    ["https://login.live.com", "microsoft"],
    ["https://appleid.apple.com", "apple"],
    ["https://github.com", "github"]
]);

// Only a fresh, validated page snapshot can supply context. The inspector
// deliberately does not send the receiving hostname or any field values.
export function providerContext(origin, page, assessment) {
    const p = page?.passwords;
    if (!p?.fields) return null;
    if (p.routes.some(route => route.relation === "other")) {
        return { kind: "review", title: "Different receiving host",
            detail: "A password form targets another host. Verify that the service authorized this recipient." };
    }
    if (p.routes.some(route => route.relation === "host")) {
        return { kind: "review", title: "Different receiving origin",
            detail: "The hostname matches but the scheme or port differs. Check which service receives the password." };
    }
    if (assessment.level !== "low" || assessment.partial ||
        assessment.findings.some(f => f.type !== "SUSPICIOUS_KEYWORDS" || f.severity !== "low") ||
        !page.html || page.ready !== "complete" || !page.secure || page.scheme !== "https:" ||
        p.forms !== 1 || p.routes.length !== 1 || p.unowned || p.signals.code !== false ||
        p.signals.pressure !== "none" || p.signals.pin || p.signals.recovery) return null;
    const route = p.routes[0];
    if (route.relation !== "origin" || route.scheme !== "https:" || route.method !== "post") return null;
    const brand = TRUSTED_BRANDS[p.claim?.brand];
    if (!brand || providers.get(origin) !== brand.id) return null;
    return { kind: "context", title: brand.name + " sign-in context",
        detail: "The named service and exact page origin match. The form defaults to same-origin HTTPS POST. This cannot verify the page or your sign-in request." };
}
