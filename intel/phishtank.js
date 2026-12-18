// The feed is data only. Neither importing nor looking up a URL contacts a site.
const DAY = 24 * 60 * 60 * 1000;
const MAX_BYTES = 128 * 1024 * 1024;
const MAX_RECORDS = 250_000;
const encoder = new TextEncoder();

export const listMessages = {
    skipped: "List check skipped on this page.",
    empty: "No list imported. Local rules only.",
    expired: "List expired. Local rules only.",
    unavailable: "List unavailable. Local rules only.",
    miss: "No exact match in the imported list.",
    match: "Exact match in the imported list."
};

// URL.href normalizes IDNs, host case and standard ports. Keep the scheme,
// path, query and fragment so one report cannot flag a whole shared host.
export async function urlHash(input) {
    if (typeof input !== "string" || !/^https?:\/\//i.test(input) ||
        /[\u0000-\u001f\u007f]/.test(input)) return null;

    let url;
    try {
        url = new URL(input);
    } catch {
        return null;
    }
    if (url.username || url.password) return null;

    const buffer = await crypto.subtle.digest("SHA-256", encoder.encode(url.href));
    return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function listState(meta, now = Date.now()) {
    if (meta === undefined) return "empty";
    if (!Number.isSafeInteger(meta?.fileTime) || meta.fileTime <= 0 || meta.fileTime > now ||
        !Number.isSafeInteger(meta.count) || meta.count < 1 || meta.count > MAX_RECORDS) {
        return "unavailable";
    }
    return now - meta.fileTime >= DAY ? "expired" : "ready";
}

export async function parseList(file, now = Date.now()) {
    if (!file?.size || file.size > MAX_BYTES) {
        throw new Error("Choose a nonempty JSON file up to 128 MiB.");
    }
    const fileTime = file.lastModified;
    if (listState({ fileTime, count: 1 }, now) !== "ready") {
        throw new Error("Use a file modified within the last 24 hours. Check your clock.");
    }

    let rows;
    try {
        rows = JSON.parse(await file.text());
    } catch {
        throw new Error("Cannot read this file. Select the uncompressed JSON export.");
    }
    if (!Array.isArray(rows) || !rows.length || rows.length > MAX_RECORDS) {
        throw new Error("Expected a JSON array with 1 to 250,000 records.");
    }

    // Bound the number of simultaneous Web Crypto operations.
    const unique = new Set();
    const batch = 128;
    for (let i = 0; i < rows.length; i += batch) {
        const hashes = await Promise.all(rows.slice(i, i + batch).map(row => {
            if (row?.verified !== "yes" || row.online !== "yes") return null;
            return urlHash(row.url);
        }));
        for (const hash of hashes) {
            if (hash) unique.add(hash);
        }
    }
    if (!unique.size) throw new Error("No eligible verified, online HTTP or HTTPS URLs found.");

    // Read only one of 256 buckets when the popup opens.
    const buckets = Array.from({ length: 256 }, () => []);
    for (const hash of unique) {
        buckets[parseInt(hash.slice(0, 2), 16)].push(hash);
    }
    return { meta: { fileTime, count: unique.size }, buckets };
}

export async function checkList(input, readBucket, now) {
    try {
        const hash = await urlHash(input);
        if (!hash) return "skipped";
        const { meta, hashes } = await readBucket(parseInt(hash.slice(0, 2), 16));
        const state = listState(meta, now);
        if (state !== "ready") return state;
        if (!Array.isArray(hashes)) return "unavailable";
        return hashes.includes(hash) ? "match" : "miss";
    } catch {
        return "unavailable";
    }
}
