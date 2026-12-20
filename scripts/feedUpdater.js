// Node only. No extension, tab, browser history or RDAP access.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseList, listState } from "../intel/phishtank.js";
import { MAX_BYTES } from "../intel/readSnapshot.js";
import { CACHE_LIMIT, encodeCache, readCache } from "../intel/cacheFile.js";

const HOUR = 3_600_000;
const fingerprint = value => value && createHash("sha256").update(value).digest("hex");
const agent = "Zeroveyl/0.4 (+https://github.com/YeviduYashmika/zeroveyl)";

export async function publish(path, contents) {
    const tmp = path + "." + randomUUID() + ".tmp";
    try {
        await writeFile(tmp, contents, { mode: 0o600, flag: "wx" });
        await rename(tmp, path);
    } finally {
        await rm(tmp, { force: true });
    }
}

async function loadState(path) {
    try {
        const state = JSON.parse(await readFile(path, "utf8"));
        if (!Number.isSafeInteger(state.next) || state.next < 0) throw new Error();
        return state;
    } catch (error) {
        if (error.code === "ENOENT") return { next: 0 };
        // Never discard an unreadable rate-limit record and then retry.
        throw new Error("Cannot read update schedule.");
    }
}

export function nextAttempt(header, now) {
    let retry = 0;
    if (header && /^\d+$/.test(header.trim())) {
        retry = Math.min(now + Number(header) * 1000, 8.64e15);
    } else if (header) {
        retry = Date.parse(header) || 0;
    }
    return Math.max(now + HOUR, retry);
}

async function download(response, fileTime) {
    if (!response.body || Number(response.headers.get("content-length")) > MAX_BYTES) {
        await response.body?.cancel();
        throw new Error("Invalid response size.");
    }
    // Bound streamed bytes before creating the File, even without Content-Length.
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
        bytes += chunk.byteLength;
        if (bytes > MAX_BYTES) throw new Error("File too large.");
        chunks.push(chunk);
    }
    return new File(chunks, "snapshot", { lastModified: fileTime });
}

async function cached(path) {
    try {
        if ((await stat(path)).size > CACHE_LIMIT) return null;
        const data = await readFile(path);
        // Check integrity against the local schedule even for an expired file.
        return { digest: fingerprint(data) };
    } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
    }
}

// Pass a fake transport and clock in tests. The only production host is fixed.
export async function updateOnce({ dir, cacheDir = dir, key, request = fetch, clock = Date.now, signal }) {
    if (typeof key !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(key)) {
        throw new Error("Application key required.");
    }
    const endpoint = "https://data.phishtank.com/data/" + key + "/online-valid.json.gz";
    const list = join(cacheDir, "list.zv.json");
    const schedule = join(dir, "schedule.json");
    const lock = join(dir, "updating.lock");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    // A second helper must never bypass the first helper's in-progress check.
    await mkdir(lock, { mode: 0o700 });
    try {
        const state = await loadState(schedule);
        const save = () => publish(schedule, JSON.stringify(state));
        if (state.next > clock()) return { status: "waiting", next: state.next };
        if (cacheDir !== dir) await mkdir(cacheDir, { recursive: true, mode: 0o700 });
        // Persist the minimum wait before contacting the provider, including on errors.
        state.next = clock() + HOUR;
        await save();

        async function ask(method) {
            const response = await request(endpoint, {
                method, redirect: "error", credentials: "omit", cache: "no-store",
                signal: AbortSignal.any([AbortSignal.timeout(90_000), ...(signal ? [signal] : [])]),
                headers: { "User-Agent": agent }
            });
            if (response.status !== 200 || response.redirected) {
                const retry = response.headers.get("retry-after");
                state.next = response.status === 429 && !retry
                    ? clock() + 24 * HOUR : nextAttempt(retry, clock());
                await save();
                await response.body?.cancel();
                return { status: response.status === 429 ? "limited" : "rejected", next: state.next };
            }
            return response;
        }

        const head = await ask("HEAD");
        if (head.status !== 200) return head;
        const tag = fingerprint(head.headers.get("etag"));
        const previous = await cached(list);
        if (tag && tag === state.tag && previous && previous.digest === state.digest) {
            const fresh = listState({ fileTime: state.fileTime, count: 1 }, clock()) === "ready";
            return { status: fresh ? "unchanged" : "expired", next: state.next };
        }
        const response = await ask("GET");
        if (response.status !== 200) return response;
        // Do not reset the age of a stale file by using the time of download.
        const modified = response.headers.get("last-modified");
        const fileTime = Date.parse(modified);
        if (listState({ fileTime, count: 1 }, clock()) !== "ready" ||
            new Date(fileTime).toUTCString() !== modified ||
            (state.fileTime && fileTime < state.fileTime)) {
            await response.body?.cancel();
            return { status: "bad-date", next: state.next };
        }
        const file = await download(response, fileTime);
        const snapshot = await parseList(file, clock());
        const contents = encodeCache(snapshot);
        await readCache(new Blob([contents]), clock());
        const digest = fingerprint(contents);
        if (fileTime === state.fileTime && state.digest !== digest) {
            return { status: "conflict", next: state.next };
        }
        if (digest !== previous?.digest) await publish(list, contents);
        // Store only a digest of the ETag. Do not persist response headers or keys.
        state.tag = fingerprint(response.headers.get("etag"));
        state.digest = digest;
        state.fileTime = fileTime;
        await save();
        return { status: "updated", count: snapshot.meta.count, next: state.next };
    } finally {
        await rmdir(lock);
    }
}
