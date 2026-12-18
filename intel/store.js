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
export function replaceList(snapshot) {
    return transaction("readwrite", store => {
        store.clear();
        if (snapshot) {
            store.put(snapshot.meta, "meta");
            snapshot.buckets.forEach((hashes, i) => store.put(hashes, i));
        }
    });
}
