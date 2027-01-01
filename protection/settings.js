import { enable, disable, enabled, registered, origins } from "./access.js";

const button = document.getElementById("protection");
const status = document.getElementById("protection-state");
let remove = false;
async function refresh(note = "") {
    button.disabled = true;
    try {
        const on = await enabled(chrome);
        const granted = (await chrome.permissions.getAll()).origins ?? [];
        remove = on || await registered(chrome) || granted.some(o => origins.includes(o));
        status.textContent = note + (on ? "On · Reload existing tabs to start checks." :
            remove ? "Incomplete setup. Remove access before enabling again." : "Off · Manual checks only.");
        button.textContent = remove ? "Turn off and remove access" : "Enable automatic warnings";
        button.disabled = false;
    } catch {
        status.textContent = "Cannot verify access. Review site access in Chrome extension settings.";
    }
}
button.addEventListener("click", async () => {
    button.disabled = true;
    let note = "";
    try {
        if (remove) await disable(chrome);
        else if (!await enable(chrome)) note = "Permission declined. ";
    } catch { note = "Change failed. Review Chrome site access. "; }
    await refresh(note);
});
window.addEventListener("focus", () => { if (!button.disabled) refresh(); });
refresh();
