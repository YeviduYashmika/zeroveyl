import { listState, parseList } from "../intel/phishtank.js";
import { readBucket, replaceList } from "../intel/store.js";

const status = document.getElementById("status");
const details = document.getElementById("details");
const message = document.getElementById("message");
const file = document.getElementById("file");
const save = document.getElementById("save");
const remove = document.getElementById("remove");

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
        details.textContent = `${meta.count.toLocaleString()} unique URLs · File modified ${new Date(meta.fileTime).toLocaleString()}`;
    } catch {
        status.textContent = "List unavailable";
        details.textContent = "Try importing a fresh list.";
    }
}

async function update(selected) {
    save.disabled = remove.disabled = file.disabled = true;
    message.textContent = selected ? "Checking and hashing URLs locally…" : "Removing list…";
    try {
        let snapshot;
        if (selected) {
            try {
                snapshot = await parseList(selected);
            } catch (error) {
                message.textContent = `Import stopped. ${error.message}`;
                return;
            }
        }
        await replaceList(snapshot);
        file.value = "";
        message.textContent = selected ? "List imported. Reopen the popup to check a URL." : "List removed.";
    } catch {
        message.textContent = "Could not save the change. Check local storage and try again.";
    } finally {
        save.disabled = remove.disabled = file.disabled = false;
        await refresh();
    }
}

document.getElementById("import").addEventListener("submit", event => {
    event.preventDefault();
    if (file.files[0]) update(file.files[0]);
});
remove.addEventListener("click", () => update(null));
refresh();
