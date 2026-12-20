// A one-way bridge from the optional Node updater to the extension.
// The format carries hashes and freshness information, never browsing data.
import { listState } from "./phishtank.js";

const FORMAT = "zeroveyl-hashes-v1";
export const CACHE_LIMIT = 18 * 1024 * 1024;

export function encodeCache(snapshot) {
    const { fileTime, count } = snapshot.meta;
    return JSON.stringify({ format: FORMAT, fileTime, count, hashes: snapshot.buckets.flat() });
}

export async function readCache(file, now = Date.now()) {
    if (!file?.size || file.size > CACHE_LIMIT) throw new Error("Invalid cache size.");
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    const { format, fileTime, count, hashes } = data;
    if (format !== FORMAT || Object.keys(data).length !== 4 ||
        listState({ fileTime, count }, now) !== "ready" ||
        !Array.isArray(hashes) || hashes.length !== count) {
        throw new Error("Invalid or expired cache.");
    }
    const buckets = Array.from({ length: 256 }, () => []);
    for (const hash of hashes) {
        if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) {
            throw new Error("Invalid hash.");
        }
        buckets[parseInt(hash.slice(0, 2), 16)].push(hash);
    }
    if (new Set(hashes).size !== count) throw new Error("Duplicate hash.");
    return { meta: { fileTime, count }, buckets };
}
