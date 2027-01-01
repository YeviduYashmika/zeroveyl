import { inspectDocument } from "../popup/pageCheck.js";
import { claimNames } from "../popup/signInClaim.js";
import { display } from "./warning.js";

let stopped = false, revision = 0, timer, view, previous, dismissed;
const controller = new AbortController();
const observer = new MutationObserver(changes => {
    if (changes.some(c => c.type === "characterData" && c.target.parentElement?.matches("title,h1"))) schedule();
    if (changes.some(c => c.type !== "childList" ||
        [...c.addedNodes, ...c.removedNodes].some(n => n.nodeType === 1 || n.parentElement?.matches("title,h1")))) schedule();
});
function clear() {
    view?.close();
    view = null;
}
function stop() {
    stopped = true;
    revision++;
    clearTimeout(timer);
    observer.disconnect();
    controller.abort();
    try { chrome.runtime.onMessage.removeListener(receive); } catch { /* Extension reloaded. */ }
    clear();
}
function receive(message, sender) {
    if (sender.id === chrome.runtime.id && message?.type === "zv-stop") stop();
}
function schedule() {
    if (!stopped && !timer) timer = setTimeout(scan, 200);
}
async function scan() {
    timer = undefined;
    if (stopped || document.hidden) return;
    if (!chrome.runtime?.id) return stop();
    try {
        const url = location.href;
        const snapshot = inspectDocument(claimNames);
        const key = JSON.stringify([url, snapshot]);
        if (previous === key) return;
        previous = key;
        const current = ++revision;
        const result = await chrome.runtime.sendMessage({ type: "zv-check", snapshot });
        if (stopped || current !== revision) return;
        if (!result || result.stop) return stop();
        if (url !== location.href) return schedule();
        const warning = result.warning;
        const signature = JSON.stringify([url, warning]);
        if (warning && view?.signature === signature) return;
        clear();
        if (!warning || signature === dismissed) return;
        view = display(warning, () => { dismissed = signature; clear(); });
        view.signature = signature;
    } catch { stop(); }
}
chrome.runtime.onMessage.addListener(receive);
observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["action","method","type","autocomplete","form","id","href"] });
const options = { signal: controller.signal };
for (const name of ["popstate","hashchange","load"]) window.addEventListener(name, schedule, options);
window.navigation?.addEventListener("currententrychange", schedule, options);
document.addEventListener("visibilitychange", schedule, options);
window.addEventListener("pagehide", () => { revision++; previous = null; clear(); }, options);
window.addEventListener("pageshow", schedule, options);
scan();
