import { listState } from "./phishtank.js";

// Local to the extension origin. No Chrome storage or host permissions needed.
function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("zeroveyl-phishing-list", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("list");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("List database is busy."));
    });
}

async function transaction(mode, operation) {
    const db = await openDatabase();
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction("list", mode);
            tx.onabort = () => reject(tx.error || new Error("List operation aborted."));
            try {
                const result = operation(tx.objectStore("list"));
                tx.oncomplete = () => resolve(result);
            } catch (error) {
                tx.abort();
                reject(error);
            }
        });
    } finally {
        db.close();
    }
}

// Read metadata and hashes in the same transaction, even during replacement.
export async function readBucket(index) {
    const { meta, hashes } = await transaction("readonly", store => ({
        meta: store.get("meta"),
        hashes: index === undefined ? null : store.get(index)
    }));
    return { meta: meta.result, hashes: hashes?.result };
}

// Clearing and writing are atomic. An aborted import leaves the old list intact.
function writeList(store, snapshot) {
    store.clear();
    if (snapshot) {
        store.put(snapshot.meta, "meta");
        snapshot.buckets.forEach((hashes, i) => store.put(hashes, i));
    }
}

export function replaceList(snapshot) {
    return transaction("readwrite", store => writeList(store, snapshot));
}

// Each explicit "Use and follow" gets a fresh ID. Compare and write in one
// transaction so a delayed update cannot undo a manual import or removal.
export async function saveCache(snapshot, id, first = false) {
    const result = await transaction("readwrite", store => {
        const outcome = { saved: false };
        const current = store.get("meta");
        current.onsuccess = () => {
            if (!first && (current.result?.cacheId !== id ||
                current.result.fileTime >= snapshot.meta.fileTime)) return;
            if (listState(snapshot.meta) !== "ready") return;
            try {
                writeList(store, { ...snapshot, meta: { ...snapshot.meta, cacheId: id } });
                outcome.saved = true;
            } catch {
                store.transaction.abort();
            }
        };
        return outcome;
    });
    return result.saved;
}
