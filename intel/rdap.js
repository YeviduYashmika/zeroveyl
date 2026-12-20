// A bundled IANA bootstrap map avoids an extra network request on each lookup.
import { parse } from "tldts";
import registry from "../data/rdapServers.json" with { type: "json" };

const services = new Map();
for (const [base, names] of registry.services) {
    for (const tld of names) services.set(tld, base);
}

// Only accept the registrable ASCII domain produced by the local engine.
// A private suffix tenant (e.g. example.github.io) has no separate registry date.
export function registrationTarget(domain) {
    if (typeof domain !== "string" || !domain || domain.length > 253) return null;
    const labels = domain.split(".");
    if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
        return null;
    }
    const parsed = parse(domain, { allowPrivateDomains: true, extractHostname: false });
    if (!parsed.isIcann || parsed.isPrivate || parsed.domain !== domain) return null;
    const base = services.get(labels.at(-1));
    if (!base?.startsWith("https://")) return null;
    return { domain, registry: new URL(base).hostname, url: base + "domain/" + domain };
}

// Require an explicit timezone. Date.parse alone normalizes invalid calendar days.
function timestamp(text) {
    if (typeof text !== "string") return NaN;
    const parts = /^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(text);
    if (!parts) return NaN;
    const [, year, month, day] = parts.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day) return NaN;
    return Date.parse(text);
}

// RFC 9083. Use only the domain object's initial registration event.
// An update, renewal, contact creation or expiration date has another meaning.
export function parseRegistration(data, domain, now = Date.now()) {
    if (data?.objectClassName !== "domain" || typeof data.ldhName !== "string" ||
        data.ldhName.toLowerCase().replace(/\.$/, "") !== domain ||
        !Array.isArray(data.events) || !Number.isFinite(now)) return null;

    const events = data.events.filter(event => event?.eventAction === "registration");
    if (events.length !== 1) return null;
    const registered = timestamp(events[0].eventDate);
    if (!Number.isFinite(registered) || registered > now || registered < 0) return null;
    return {
        registeredOn: new Date(registered).toISOString().slice(0, 10),
        days: Math.floor((now - registered) / 86_400_000)
    };
}

async function readRecord(response) {
    const limit = 512 * 1024;
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (!["application/rdap+json", "application/json"].includes(type) ||
        Number(response.headers.get("content-length")) > limit || !response.body) {
        await response.body?.cancel();
        return null;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let text = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > limit) {
                await reader.cancel();
                return null;
            }
            text += decoder.decode(value, { stream: true });
        }
        return JSON.parse(text + decoder.decode());
    } finally {
        reader.releaseLock();
    }
}

// Called only from the popup's explicit "Check domain age" button.
// No referrals, registrar links, fallback providers, automatic retries or storage.
export async function lookupRegistration(domain, request = globalThis.fetch) {
    const target = registrationTarget(domain);
    if (!target) return { status: "unsupported" };

    try {
        const response = await request(target.url, {
            method: "GET",
            mode: "cors",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            redirect: "error",
            cache: "no-store",
            headers: { Accept: "application/rdap+json, application/json" },
            signal: AbortSignal.timeout(5000)
        });
        if (response.status === 429) return { status: "limited" };
        if (response.status !== 200 || response.redirected) return { status: "unavailable" };
        const age = parseRegistration(await readRecord(response), domain);
        return age ? { status: "found", ...age } : { status: "unavailable" };
    } catch (error) {
        return { status: error?.name === "TimeoutError" ? "timeout" : "unavailable" };
    }
}
