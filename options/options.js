import { setupTheme } from "../theme.js";
setupTheme();
import "../protection/settings.js";
import { setupCache } from "./followCache.js";
import { listState, parseList } from "../intel/phishtank.js";
import { readBucket, replaceList } from "../intel/store.js";

const byId = id => document.getElementById(id);
const status = byId("status");
const details = byId("details");
const message = byId("message");
const file = byId("file");
const check = byId("check");
const preview = byId("preview");
const save = byId("save");
const cancel = byId("cancel");
const remove = byId("remove");
let pending = null;

async function refresh() {
    try {
        const { meta } = await readBucket();
        const state = listState(meta);
        remove.hidden = state === "empty";
        if (state === "empty") {
            status.textContent = "No list imported";
            details.textContent = "URL and domain checks still work.";
            return;
        }
        if (state === "unavailable") throw new Error();
        status.textContent = state === "ready" ? "List active" : "List expired";
        const label = meta.count === 1 ? "unique URL" : "unique URLs";
        const source = meta.cacheId ? "Cache dated" : "File modified";
        details.textContent = `${meta.count.toLocaleString()} ${label} · ${source} ${new Date(meta.fileTime).toLocaleString()}`;
    } catch {
        status.textContent = "List unavailable";
        details.textContent = "Try importing a fresh list.";
    }
}

function setBusy(busy) {
    for (const control of [file, check, save, cancel, remove, byId("choose-cache"), byId("follow"), byId("stop")]) {
        control.disabled = busy;
    }
}

function clearPreview() {
    pending = null;
    preview.hidden = true;
    check.hidden = false;
    message.textContent = "";
}

const disconnect = setupCache({
    refresh, setBusy,
    clearImport() {
        clearPreview();
        file.value = "";
    }
});
file.addEventListener("change", clearPreview);
cancel.addEventListener("click", () => {
    clearPreview();
    file.value = "";
    file.focus();
});

byId("import").addEventListener("submit", async event => {
    event.preventDefault();
    if (!file.files[0] || file.disabled) return;
    clearPreview();
    setBusy(true);
    message.textContent = "Checking the file and hashing eligible URLs on this device…";
    try {
        pending = await parseList(file.files[0]);
        const { report, meta } = pending;
        for (const field of ["rows", "skipped", "duplicates"]) {
            byId(field).textContent = report[field].toLocaleString();
        }
        byId("unique").textContent = meta.count.toLocaleString();
        preview.hidden = false;
        check.hidden = true;
        message.textContent = "Sample match passed. Your active list is unchanged.";
    } catch (error) {
        clearPreview();
        message.textContent = `Check stopped. ${error.message}`;
    } finally {
        setBusy(false);
        if (pending) save.focus();
    }
});

async function update(snapshot) {
    setBusy(true);
    message.textContent = snapshot ? "Saving list…" : "Removing list…";
    try {
        await replaceList(snapshot);
        disconnect();
        clearPreview();
        file.value = "";
        message.textContent = snapshot ? "List imported. Reopen the popup to check a URL." : "List removed.";
    } catch {
        message.textContent = "Could not save the change. Check local storage and try again.";
    } finally {
        await refresh();
        setBusy(false);
    }
}

save.addEventListener("click", () => {
    if (!pending) return;
    if (listState(pending.meta) !== "ready") {
        clearPreview();
        message.textContent = "The checked file has expired. Select a fresh file.";
        return;
    }
    update(pending);
});
remove.addEventListener("click", () => update(null));
refresh();
