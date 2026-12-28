// Chrome serializes this function into the isolated main frame. Keep it
// self-contained and return categories only. Never return a URL or page text.
export function inspectDocument() {
    const mime = document.contentType;
    const ready = document.readyState;
    const scheme = location.protocol;
    const secure = globalThis.isSecureContext;
    if (typeof mime !== "string" || !["loading", "interactive", "complete"].includes(ready) ||
        !["http:", "https:"].includes(scheme) || typeof secure !== "boolean") return null;
    return { html: mime === "text/html" || mime === "application/xhtml+xml", ready, scheme, secure };
}

function supportedPage(tab) {
    if (!Number.isInteger(tab?.id) || tab.id < 0 || typeof tab.url !== "string") return false;
    try {
        const url = new URL(tab.url);
        const host = url.hostname.replace(/\.$/, "");
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password &&
            host !== "chromewebstore.google.com" &&
            !(host === "chrome.google.com" && /^\/webstore(?:\/|$)/i.test(url.pathname));
    } catch {
        return false;
    }
}

// Validate Chrome's frame envelope and the entire message before rendering.
export function readSnapshot(frames, expectedScheme) {
    if (!Array.isArray(frames) || frames.length !== 1 || frames[0]?.frameId !== 0) return null;
    const value = frames[0].result;
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).sort().join(",") !== "html,ready,scheme,secure" ||
        typeof value.html !== "boolean" || typeof value.secure !== "boolean" ||
        !["http:", "https:"].includes(value.scheme) || value.scheme !== expectedScheme ||
        !["loading", "interactive", "complete"].includes(value.ready)) return null;
    return { html: value.html, ready: value.ready, scheme: value.scheme, secure: value.secure };
}

function describe(snapshot) {
    const { html, ready, scheme, secure } = snapshot;
    const state = { loading: "Loading", interactive: "Interactive", complete: "Loaded" }[ready];
    const title = [html ? "HTML page" : "Other document", scheme === "https:" ? "HTTPS" : "HTTP", state].join(" · ");
    const note = scheme === "http:" ?
        (secure ? "Chrome treats this context as secure, but HTTP traffic is unencrypted." :
            "HTTP traffic is unencrypted. Avoid entering sensitive information.") :
        (secure ? "Chrome reports a secure context. This cannot verify the site’s identity." :
            "Chrome does not consider this a secure context. Check the connection.");
    return [title, note, scheme === "http:" || !secure ? "caution" : "info"];
}

// All state lives in this popup. Never change the URL/list verdict from here.
export function setupPageCheck(tab, api = chrome, doc = document, timeoutMs = 3000) {
    const panel = doc.getElementById("page-check");
    const button = doc.getElementById("inspect-page");
    const title = doc.getElementById("page-summary");
    const note = doc.getElementById("page-info");
    const show = (text, detail, tone = "neutral") => {
        title.textContent = text;
        note.textContent = detail;
        panel.dataset.tone = tone;
    };
    const unavailable = "Use a regular HTTP or HTTPS tab where Chrome allows extension access.";
    if (!supportedPage(tab) || typeof api.scripting?.executeScript !== "function") {
        show("Page check unavailable", unavailable);
        return;
    }

    const { id, windowId, url } = tab;
    const scheme = new URL(url).protocol;
    const tabs = api.tabs;
    const removers = [];
    let closed = false;
    let attempt = null;

    function listen(event, handler) {
        event.addListener(handler);
        removers.push(() => event.removeListener(handler));
    }
    function end() {
        if (closed) return;
        closed = true;
        clearTimeout(attempt?.timer);
        attempt = null;
        button.hidden = true;
        panel.setAttribute("aria-busy", "false");
        for (const remove of removers) remove();
    }
    function changed() {
        end();
        show("Page changed", "Reopen Zeroveyl on the page you want to check.");
    }
    function samePage(current) {
        return current?.id === id && current.windowId === windowId && current.active === true &&
            current.url === url && !current.pendingUrl && !current.discarded;
    }
    if (!samePage(tab)) return changed();

    listen(tabs.onUpdated, (tabId, change) => {
        if (tabId === id && (change.status === "loading" || change.url !== undefined ||
            change.discarded === true)) changed();
    });
    listen(tabs.onActivated, active => {
        if (active.windowId === windowId && active.tabId !== id) changed();
    });
    listen(tabs.onRemoved, tabId => { if (tabId === id) changed(); });
    listen(tabs.onReplaced, (_, previous) => { if (previous === id) changed(); });
    doc.defaultView.addEventListener("pagehide", end, { once: true });

    function finish(run, ...message) {
        if (closed || attempt !== run) return;
        clearTimeout(run.timer);
        attempt = null;
        show(...message);
        button.textContent = "Check again";
        button.disabled = false;
        panel.setAttribute("aria-busy", "false");
    }
    async function current(run) {
        const [active] = await tabs.query({ active: true, currentWindow: true });
        if (closed || attempt !== run) return false;
        if (!samePage(active)) {
            changed();
            return false;
        }
        return true;
    }
    async function check(event) {
        if (!event.isTrusted || closed || attempt) return;
        const run = {};
        attempt = run;
        button.disabled = true;
        panel.setAttribute("aria-busy", "true");
        show("Checking this page…", "Reading document and connection details locally.");
        run.timer = setTimeout(() => finish(run, "Page check timed out",
            "No result was used. Try again after the page loads."), timeoutMs);
        try {
            if (!await current(run) || closed || attempt !== run) return;
            const frames = await api.scripting.executeScript({
                target: { tabId: id, frameIds: [0] },
                world: "ISOLATED", injectImmediately: true, func: inspectDocument
            });
            if (closed || attempt !== run || !await current(run)) return;
            const snapshot = readSnapshot(frames, scheme);
            if (!snapshot) return finish(run, "No usable page details", "Reopen the popup and try again.");
            finish(run, ...describe(snapshot));
        } catch {
            // Chrome errors can contain addresses. Only display fixed local text.
            finish(run, "Page check unavailable", unavailable);
        }
    }

    show("Ready to check", "Reads page type, loading state and connection details. No page text or form values.");
    button.addEventListener("click", check);
    removers.push(() => button.removeEventListener("click", check));
    button.hidden = false;
}
