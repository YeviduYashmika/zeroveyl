import { enable, disable, enabled, registered, origins } from "./access.js";

const button = document.getElementById("protection");
const status = document.getElementById("protection-state");
const mode = document.getElementById("mode");
let remove = false;
let retry = false;
let changing = false;
let revision = 0;

function show(state, label, message, action) {
    mode.dataset.state = state;
    retry = state === "unknown";
    mode.textContent = label;
    status.textContent = message;
    button.dataset.remove = String(remove);
    button.textContent = action;
    button.disabled = false;
}

async function refresh(note = "") {
    if (changing) return;
    const current = ++revision;
    button.disabled = true;
    try {
        const on = await enabled(chrome);
        const granted = (await chrome.permissions.getAll()).origins ?? [];
        const cleanup = on || await registered(chrome) || granted.some(o => origins.includes(o));
        if (current !== revision) return;
        remove = cleanup;
        if (on) show("on", "On", note + "Reload existing tabs to start checks.", "Turn off and remove access");
        else if (cleanup) show("review", "Incomplete", note + "Remove remaining access before enabling again.", "Remove access");
        else show("off", "Off", note + "Manual checks only.", "Enable automatic warnings");
    } catch {
        if (current !== revision) return;
        remove = false;
        show("unknown", "Unknown", "Cannot verify access. Review site access in Chrome extension settings.", "Retry access check");
    }
}

button.addEventListener("click", async () => {
    if (button.disabled) return;
    if (retry) return refresh();
    changing = true;
    button.disabled = true;
    let note = "";
    try {
        if (remove) await disable(chrome);
        else if (!await enable(chrome)) note = "Permission declined. ";
    } catch { note = "Change failed. Review Chrome site access. "; }
    changing = false;
    await refresh(note);
});

window.addEventListener("focus", () => refresh());
chrome.permissions.onAdded.addListener(() => refresh());
chrome.permissions.onRemoved.addListener(() => refresh());
refresh();
