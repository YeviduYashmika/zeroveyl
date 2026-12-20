import { isAbsolute, join } from "node:path";
import { homedir, tmpdir } from "node:os";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { updateOnce, publish } from "./feedUpdater.js";
import { encodeCache } from "../intel/cacheFile.js";
import { parseList } from "../intel/phishtank.js";

// Chrome can reject files inside protected folders. Keep the user-selected
// hash files separate from private updater state and its retry schedule.
function cacheFolder(source) {
    const root = process.env.ZEROVEYL_CACHE_DIR || join(homedir(), "ZeroveylCache");
    if (!isAbsolute(root)) throw new Error("Use an absolute cache folder.");
    return join(root, source);
}
const hour = 3_600_000;
const record = url => ({ url, verified: "yes", online: "yes" });

// Run the real updater against local responses. No API key or live service.
async function demo() {
    const dir = await mkdtemp(join(tmpdir(), "zeroveyl-demo-"));
    try {
        let now = Date.now();
        const headers = { "Last-Modified": new Date(now).toUTCString(), ETag: '"demo-1"' };
        const body = gzipSync(JSON.stringify([record("https://example.test/training")]));
        let downloads = 0;
        let calls = 0;
        const request = async (_, { method }) => {
            calls++;
            if (calls === 4) return new Response(null, { status: 429, headers: { "Retry-After": "7200" } });
            if (method === "GET") downloads++;
            return new Response(method === "HEAD" ? null : body, { headers });
        };
        for (const expected of ["updated", "unchanged", "limited", "waiting"]) {
            const result = await updateOnce({ dir, key: "demo", request, clock: () => now });
            if (result.status !== expected) throw new Error();
            console.log("Offline check", result.status);
            now += hour;
        }
        if (calls !== 4 || downloads !== 1) throw new Error();
        console.log("Passed. One simulated download. No network requests or changes to your active list.");
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

async function createTestFile(count) {
    const dir = cacheFolder("demo");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const rows = [record("http://127.0.0.1:8080/training"), record("https://example.test/training")];
    const snapshot = await parseList(new File([JSON.stringify(rows.slice(0, count))], "demo"));
    await publish(join(dir, "list.zv.json"), encodeCache(snapshot));
    console.log("Synthetic entries", snapshot.meta.count);
    console.log("Choose cache:", join(dir, "list.zv.json"));
}

const stop = new AbortController();

async function main(args) {
    if (args.length !== 1) throw new Error();
    const [mode] = args;
    if (mode === "--demo") return demo();
    if (mode === "--demo-one" || mode === "--demo-two") {
        return createTestFile(mode === "--demo-one" ? 1 : 2);
    }
    if (!["--once", "--watch"].includes(mode)) throw new Error();
    const key = process.env.ZEROVEYL_PHISHTANK_KEY;
    if (!key) {
        console.error("Live updates need a PhishTank application key. Use --demo for an offline check.");
        process.exitCode = 1;
        return;
    }
    process.once("SIGINT", () => stop.abort());
    const dir = join(homedir(), ".zeroveyl", "phishtank");
    const cacheDir = cacheFolder("phishtank");
    console.log("Live cache:", join(cacheDir, "list.zv.json"));
    console.log("Live PhishTank updates enabled for this process. Press Ctrl+C to stop.");
    do {
        const result = await updateOnce({ dir, cacheDir, key, signal: stop.signal });
        console.log("Update", result.status, "· Next check allowed", new Date(result.next).toISOString());
        if (result.count) console.log("Unique URLs", result.count);
        if (mode === "--once" || !["updated", "unchanged", "limited", "waiting", "expired"].includes(result.status)) {
            if (!["updated", "unchanged", "waiting"].includes(result.status)) process.exitCode = 1;
            return;
        }
        // Avoid the 32-bit timer overflow for long Retry-After values.
        while (Date.now() < result.next) await wait(Math.min(hour, result.next - Date.now()), null, { signal: stop.signal });
    } while (true);
}

try {
    await main(process.argv.slice(2));
} catch {
    // Errors from fetch can contain the endpoint, which contains a private key.
    if (!stop.signal.aborted) {
        console.error("Update stopped. Check the mode, connection, file and local schedule. Use --demo to test offline.");
        process.exitCode = 1;
    }
}
