import { readCache } from "../intel/cacheFile.js";
import { readBucket, saveCache } from "../intel/store.js";
import { listState } from "../intel/phishtank.js";

export function setupCache({ refresh, clearImport, setBusy }) {
    if (typeof window.showOpenFilePicker !== "function") return () => {};
    const byId = id => document.getElementById(id);
    const choose = byId("choose-cache");
    const follow = byId("follow");
    const stop = byId("stop");
    const message = byId("cache-message");
    byId("cache-panel").hidden = false;
    let session;
    let timer;

    function reset(text = "") {
        clearInterval(timer);
        session = null;
        choose.hidden = false;
        follow.hidden = stop.hidden = true;
        message.textContent = text;
    }

    function busy(value) {
        setBusy(value);
        choose.disabled = follow.disabled = stop.disabled = value;
    }

    choose.addEventListener("click", async () => {
        if (byId("file").disabled) return;
        busy(true);
        try {
            const [handle] = await window.showOpenFilePicker({
                multiple: false,
                types: [{ description: "Zeroveyl cache", accept: { "application/json": [".json"] } }]
            });
            const file = await handle.getFile();
            const snapshot = await readCache(file);
            clearImport();
            session = { handle, snapshot, modified: file.lastModified, size: file.size, id: crypto.randomUUID() };
            choose.hidden = true;
            follow.hidden = stop.hidden = false;
            stop.textContent = "Cancel";
            const { count, fileTime } = snapshot.meta;
            message.textContent = count.toLocaleString() + (count === 1 ? " unique URL hash · " : " unique URL hashes · ") +
                new Date(fileTime).toLocaleString() + ". Use and follow replaces your active list.";
        } catch (error) {
            reset(error.name === "AbortError" ? "" : "Cannot read a fresh Zeroveyl cache. Your list is unchanged.");
        } finally {
            busy(false);
            if (session) follow.focus();
        }
    });

    // Never ask for permission from a timer. A failed read stops the session.
    async function sync(first) {
        const current = session;
        if (!current || current.running || byId("file").disabled) return;
        current.running = true;
        busy(true);
        try {
            if (!first) {
                const { meta } = await readBucket();
                if (meta?.cacheId !== current.id) {
                    reset("List changed elsewhere. Following stopped.");
                    return;
                }
                const file = await current.handle.getFile();
                if (file.lastModified === current.modified && file.size === current.size) {
                    if (listState(meta) !== "ready") {
                        message.textContent = "List expired. Waiting for a newer cache.";
                    }
                    return;
                }
                current.snapshot = await readCache(file);
                current.modified = file.lastModified;
                current.size = file.size;
                if (current.snapshot.meta.fileTime <= meta.fileTime) {
                    message.textContent = "No newer snapshot. Following this file.";
                    return;
                }
            }
            if (!await saveCache(current.snapshot, current.id, first)) {
                reset("The list changed or expired. Check the active list and choose a fresh cache.");
                return;
            }
            follow.hidden = true;
            stop.textContent = "Stop following";
            message.textContent = "Following this file. Reopen the popup to use the latest list.";
            if (first) timer = setInterval(() => sync(false), 60_000);
        } catch {
            reset("Following stopped. Check the file and select it again. Your last saved list is unchanged.");
        } finally {
            current.snapshot = null;
            current.running = false;
            await refresh();
            busy(false);
        }
    }

    follow.addEventListener("click", () => sync(true));
    stop.addEventListener("click", () => reset("File checks off. Your saved list is unchanged."));
    return () => reset();
}
