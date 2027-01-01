import { inspectDocument } from "../popup/pageCheck.js";
import { claimNames } from "../popup/signInClaim.js";
import { display } from "./warning.js";
import { createMonitor, relevant } from "./monitor.js";

let stopped = false, timer;
const controller = new AbortController();
const observer = new MutationObserver(changes => {
    if (!timer && changes.some(relevant)) schedule();
});
const monitor = createMonitor({
    read: () => stopped || document.hidden ? null :
        { url: location.href, snapshot: inspectDocument(claimNames) },
    request: snapshot => chrome.runtime.sendMessage({ type: "zv-check", snapshot }),
    display, stop, schedule
});
function stop() {
    stopped = true;
    clearTimeout(timer);
    observer.disconnect();
    controller.abort();
    try { chrome.runtime.onMessage.removeListener(receive); } catch { /* Extension reloaded. */ }
    monitor.reset();
}
function receive(message, sender) {
    if (sender.id === chrome.runtime.id && message?.type === "zv-stop") stop();
}
function schedule() {
    if (!stopped && !timer) timer = setTimeout(scan, 200);
}
function scan() {
    timer = undefined;
    if (stopped || document.hidden) return;
    if (!chrome.runtime?.id) return stop();
    monitor.scan().catch(stop);
}
chrome.runtime.onMessage.addListener(receive);
observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["action","method","type","autocomplete","form","id","href","contenteditable"] });
const options = { signal: controller.signal };
for (const name of ["popstate","hashchange","load"]) window.addEventListener(name, schedule, options);
window.navigation?.addEventListener("currententrychange", schedule, options);
document.addEventListener("visibilitychange", schedule, options);
window.addEventListener("pagehide", monitor.reset, options);
window.addEventListener("pageshow", schedule, options);
scan();
