// Only extension pages and the worker access this database.
export function preference(value) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open("zeroveyl-appearance", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("settings");
        open.onerror = open.onblocked = () => reject(Error("Appearance unavailable"));
        open.onsuccess = () => {
            const db = open.result;
            try {
                const tx = db.transaction("settings", value ? "readwrite" : "readonly");
                const store = tx.objectStore("settings");
                const request = value ? store.put(value, "theme") : store.get("theme");
                tx.oncomplete = () => resolve((value || request.result) === "light" ? "light" : "dark");
                tx.onabort = () => reject(tx.error);
            } catch (error) { reject(error); }
            finally { db.close(); }
        };
    });
}

export function setupTheme() {
    const button = document.getElementById("theme");
    if (!button) return;
    const root = document.documentElement;
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("zeroveyl-theme") : null;
    let version = 0;
    function render(theme) {
        root.dataset.theme = theme;
        button.textContent = theme === "light" ? "☾ Dark" : "☀ Light";
        button.setAttribute("aria-label", theme === "light" ? "Switch to dark mode" : "Switch to light mode");
    }
    async function refresh() {
        const id = ++version;
        const theme = await preference().catch(() => "dark");
        if (id === version) render(theme);
    }
    if (channel) channel.onmessage = refresh;
    window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
    button.addEventListener("click", async () => {
        ++version;
        const theme = root.dataset.theme === "light" ? "dark" : "light";
        render(theme);
        const notice = document.getElementById("theme-note");
        notice.textContent = "";
        button.disabled = true;
        try {
            await preference(theme);
            channel?.postMessage("changed");
        } catch { notice.textContent = "Could not save this theme."; }
        finally { button.disabled = false; }
    });
    refresh();
}
