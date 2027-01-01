import { enabled, registered, stop } from "./access.js";
import { validSender, decide } from "./decision.js";
import { readBucket } from "../intel/store.js";

chrome.permissions.onRemoved.addListener(() => {
    (async () => {
        if (await registered(chrome) && !await enabled(chrome)) await stop(chrome);
    })().catch(() => {});
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg?.type !== "zv-check" || !validSender(sender, chrome.runtime.id)) return;
    (async () => {
        if (!await enabled(chrome)) return { stop: true };
        const warning = await decide(sender.url, msg.snapshot, readBucket);
        return await enabled(chrome) ? { warning } : { stop: true };
    })().then(reply, () => reply({ stop: true }));
    return true;
});
