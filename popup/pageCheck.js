import { validIndicators, describeIndicators } from "./securityIndicators.js";
import { claimNames, validClaim, describeClaim } from "./signInClaim.js";
import { validRoutes, describeRoutes } from "./formDestinations.js";

// Chrome serializes this function into the isolated main frame. Keep it
// self-contained and return only categories and counts. Never return a URL or page text.
export function inspectDocument(names) {
    const mime = document.contentType;
    const ready = document.readyState;
    const scheme = location.protocol;
    const secure = globalThis.isSecureContext;
    if (typeof mime !== "string" || !["loading", "interactive", "complete"].includes(ready) ||
        !["http:", "https:"].includes(scheme) || typeof secure !== "boolean") return null;
    const html = mime === "text/html" || mime === "application/xhtml+xml";

    function destination(form) {
        try {
            // Named controls may shadow form.action and form.method. Read the native
            // getters directly. Chrome resolves relative URLs and HTML defaults.
            const read = key => Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, key).get.call(form);
            const method = read("method");
            if (method === "dialog") return "dialog";
            if (method !== "get" && method !== "post") return "unknown";
            const target = new URL(read("action"));
            if (!["http:", "https:"].includes(target.protocol) || target.username || target.password) return "unknown";
            const relation = target.origin === location.origin ? "origin" :
                target.hostname === location.hostname ? "host" : "other";
            return { relation, scheme: target.protocol, method };
        } catch {
            // An unsupported form must not erase results for other forms.
            return "unknown";
        }
    }

    // Read only two short, plain-text sources, and only after finding a
    // password field. Never walk descendants or read innerText / field values.
    function signInClaim(signals) {
        function checkPhrase(line) {
            // A lockout and a call to act immediately describe one pressure signal.
            if (/^(?:act now or your account will be locked|your account will be (?:locked|suspended) unless you (?:sign in|verify now))[.!]?$/.test(line)) {
                signals.pressure = "lockout";
            } else if (signals.pressure === "none" &&
                /^(?:act now to continue|verify your account immediately|sign in immediately)[.!]?$/.test(line)) {
                signals.pressure = "urgent";
            }
            // Match a complete direct request. Never strip arbitrary leading
            // words such as "never", or treat a bare PIN or code as a card PIN.
            const request = line.replace(/[–‑]/g, "-").replace(/’/g, "'")
                .replace(/^to (?:continue|sign in), /, "");
            const action = /^(?:please )?(enter|provide|share|type|paste) your (.+?)(?: to (?:sign in|continue))?[.!]?$/.exec(request);
            if (!action) return;
            const [, verb, target] = action;
            if (verb !== "paste" && /^(?:[46][ -]digit )?(?:(?:payment|debit|credit) )?card pin$/.test(target)) {
                signals.pin = true;
            }
            if (/^(?:wallet(?:'s)? )?(?:(?:12|24)[ -]word )?(?:recovery|seed) phrase$/.test(target)) {
                signals.recovery = true;
            }
        }
        function identify(selector) {
            try {
                return readSource(selector);
            } catch {
                return -2;
            }
        }
        function readSource(selector) {
            const element = Document.prototype.querySelector.call(document, selector);
            if (!element) return -1;
            if (element.isContentEditable) return -2;
            const node = element.firstChild;
            if (!node) return -1;
            if (node.nodeType !== 3 || node.nextSibling || node.length > 160) return -2;
            const line = node.data.trim().replace(/\s+/g, " ").toLowerCase();
            checkPhrase(line);
            const phrase = /^(?:sign in|log in) to (?:your )?([a-z0-9]+)(?: account)?$/.exec(line)
                ?? /^([a-z0-9]+)(?: account)?(?: [|–—-])? (?:sign in|log in|login)$/.exec(line)
                ?? /^(?:sign in|log in) [|–—-] ([a-z0-9]+)(?: accounts?)?$/.exec(line);
            return phrase ? names.findIndex(words => words.includes(phrase[1])) : -1;
        }
        const title = identify("head > title");
        const heading = identify("h1");
        if (title === -2 || heading === -2) return "incomplete";
        if (title < 0 && heading < 0) return "none";
        if (title >= 0 && heading >= 0 && title !== heading) return "conflict";
        const source = title < 0 ? "heading" : heading < 0 ? "title" : "both";
        return { brand: Math.max(title, heading), source };
    }

    function hasCodeHint() {
        try {
            // A hint says nothing about what the user typed or where a code goes.
            const matches = Document.prototype.querySelectorAll.call(document,
                'input[autocomplete~="one-time-code" i]');
            if (matches.length > 200) return null;
            for (const input of matches) {
                if (input instanceof HTMLInputElement &&
                    ["text", "tel", "number", "password"].includes(input.type.toLowerCase())) return true;
            }
            return false;
        } catch {
            return null;
        }
    }

    function countFields() {
        // Use the browser's implementation even if a named element shadows a document property.
        const inputs = Document.prototype.querySelectorAll.call(document, 'input[type="password" i]');
        // Bound the owner lookups. A partial count could mislead the user.
        if (inputs.length > 200) return "limit";
        const owners = new Set();
        let fields = 0, unowned = 0;
        for (const input of inputs) {
            if (!(input instanceof HTMLInputElement) || input.type.toLowerCase() !== "password") continue;
            fields++;
            // The browser resolves form="…" even when the input lives outside the form.
            const owner = input.form;
            if (owner === null) unowned++;
            else owners.add(owner);
        }
        const signals = { code: hasCodeHint(), pressure: "none", pin: false, recovery: false };
        const claim = fields ? signInClaim(signals) : null;
        return { fields, forms: owners.size, unowned, routes: Array.from(owners, destination), claim, signals };
    }

    let passwords = null;
    if (html) {
        try {
            passwords = countFields();
        } catch {
            passwords = "unavailable";
        }
    }
    return { html, ready, scheme, secure, passwords };
}

// Chrome returns plain JSON. Reject extra properties and impossible combinations.
function validCounts(value, scheme) {
    if (value === "limit" || value === "unavailable") return true;
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).sort().join(",") !== "claim,fields,forms,routes,signals,unowned") return false;
    const { fields, forms, unowned } = value;
    if (![fields, forms, unowned].every(n => Number.isInteger(n) && n >= 0 && n <= 200)) return false;
    if (!validIndicators(value.signals, fields)) return false;
    if (!validClaim(value.claim, fields) || !validRoutes(value.routes, forms, scheme)) return false;
    const associated = fields - unowned;
    return associated === 0 ? forms === 0 : forms > 0 && forms <= associated;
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
        Object.keys(value).sort().join(",") !== "html,passwords,ready,scheme,secure" ||
        typeof value.html !== "boolean" || typeof value.secure !== "boolean" ||
        !["http:", "https:"].includes(value.scheme) || value.scheme !== expectedScheme ||
        !["loading", "interactive", "complete"].includes(value.ready)) return null;
    const { html, ready, scheme, secure, passwords } = value;
    if (html ? !validCounts(passwords, scheme) : passwords !== null) return null;
    return { html, ready, scheme, secure, passwords };
}

function describeFields({ passwords, ready }) {
    if (passwords === null) return "Password check skipped for this document type.";
    if (passwords === "limit") return "Too many matching inputs to count. Limit of 200 exceeded.";
    if (passwords === "unavailable") return "Password field count unavailable.";
    const { fields, forms, unowned } = passwords;
    const parts = [fields === 1 ? "1 password field" : fields + " password fields"];
    if (forms) parts.push(forms === 1 ? "1 form" : forms + " forms");
    if (unowned) parts.push(unowned + " without a form");
    const scope = ready === "complete" ?
        "Main document only. Frames and shadow DOM are excluded." :
        "Main document only. Check again after loading.";
    return parts.join(" · ") + "\n" + scope;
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

// Send only lifecycle states and validated snapshots to the popup controller.
export function setupPageCheck(tab, api = chrome, doc = document, timeoutMs = 3000, onPage = () => {}) {
    const panel = doc.getElementById("page-check");
    const button = doc.getElementById("inspect-page");
    const title = doc.getElementById("page-summary");
    const note = doc.getElementById("page-info");
    const highlight = doc.getElementById("page-highlight");
    const fields = doc.getElementById("page-fields");
    const destinations = doc.getElementById("page-destinations");
    const routes = doc.getElementById("page-routes");
    const guidance = doc.getElementById("page-guidance");
    const identity = doc.getElementById("page-identity");
    const claimTitle = doc.getElementById("page-claim");
    const claimInfo = doc.getElementById("page-claim-info");
    const indicators = doc.getElementById("page-indicators");
    const indicatorTitle = doc.getElementById("page-indicator-title");
    const indicatorInfo = doc.getElementById("page-indicator-info");
    const show = (text, detail, tone = "neutral", summary = "", result = null, claim = null, signals = null) => {
        // Keep the most important page detail visible even with the row closed.
        const headline = signals?.caution ? signals.title : claim?.caution ? claim.title :
            result?.caution ? "Review form destinations" :
            signals?.reminder ? signals.title : "";
        highlight.textContent = headline;
        highlight.hidden = !headline;
        indicators.hidden = !signals;
        indicators.dataset.tone = signals?.caution ? "caution" : "info";
        indicatorTitle.textContent = signals?.title ?? "";
        indicatorInfo.textContent = signals?.detail ?? "";
        identity.hidden = !claim;
        identity.dataset.tone = claim?.caution ? "caution" : "info";
        claimTitle.textContent = claim?.title ?? "";
        claimInfo.textContent = claim?.detail ?? "";
        destinations.hidden = !result;
        destinations.dataset.tone = result?.caution ? "caution" : "info";
        routes.textContent = result?.text ?? "";
        guidance.textContent = result?.note ?? "";
        fields.textContent = summary;
        fields.hidden = !summary;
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
    const { protocol: scheme, hostname } = new URL(url);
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
        onPage("changed");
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

    function finish(run, snapshot, ...message) {
        if (closed || attempt !== run) return;
        clearTimeout(run.timer);
        attempt = null;
        show(...message);
        button.textContent = "Check again";
        button.disabled = false;
        panel.setAttribute("aria-busy", "false");
        onPage(snapshot ? "checked" : "failed", snapshot);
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
        show("Checking this page…", "Checking the main document locally.");
        onPage("pending");
        run.timer = setTimeout(() => finish(run, null, "Page check timed out",
            "No result was used. Try again after the page loads."), timeoutMs);
        try {
            if (!await current(run) || closed || attempt !== run) return;
            const frames = await api.scripting.executeScript({
                target: { tabId: id, frameIds: [0] },
                world: "ISOLATED", injectImmediately: true, func: inspectDocument, args: [claimNames]
            });
            if (closed || attempt !== run || !await current(run)) return;
            const snapshot = readSnapshot(frames, scheme);
            if (!snapshot) return finish(run, null, "No usable page details", "Reopen the popup and try again.");
            finish(run, snapshot, ...describe(snapshot), describeFields(snapshot), describeRoutes(snapshot.passwords),
                describeClaim(snapshot.passwords?.claim, hostname), describeIndicators(snapshot.passwords));
        } catch {
            // Chrome errors can contain addresses. Only display fixed local text.
            finish(run, null, "Page check unavailable", unavailable);
        }
    }

    show("Ready to check", "Updates the verdict using connection, password form and code hints. On password pages, checks the title and first heading for sign-in claims, pressure and secret requests. No field values are read.");
    button.addEventListener("click", check);
    removers.push(() => button.removeEventListener("click", check));
    button.hidden = false;
}
