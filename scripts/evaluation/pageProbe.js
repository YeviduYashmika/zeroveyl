import { runInNewContext } from "node:vm";
import { inspectDocument, readSnapshot } from "../../popup/pageCheck.js";
import { claimNames } from "../../popup/signInClaim.js";

// The VM receives only our locally defined function. No website code, markup,
// user data or case labels run here. Build the document before starting a timer.
export function prepareProbe(url, settings) {
    const location = new URL(url);
    if (!["https:", "http:"].includes(location.protocol) || !location.hostname.endsWith(".test") ||
        location.username || location.password || location.search || location.hash) {
        throw new Error("Expected a reserved test address.");
    }
    let valueReads = 0;
    class Input {
        constructor(type, form) { this.type = type; this.form = form; }
        get value() { valueReads++; throw new Error("Field value access"); }
    }
    class Form {
        get method() { return settings.method ?? "post"; }
        get action() {
            if (settings.unreadable) throw new Error("Unavailable form");
            return new URL(settings.action ?? "/session", location).href;
        }
    }
    const form = settings.unowned ? null : new Form();
    const passwords = settings.password === false ? [] : [new Input("password", form)];
    const codes = settings.code ? [new Input("tel", form)] : [];
    const textNode = data => ({ firstChild: { data, nodeType: 3, length: data.length, nextSibling: null } });
    const sources = new Map([["head > title", textNode(settings.title ?? "Member area")],
        ["h1", textNode(settings.heading ?? "Welcome")]]);
    const controls = new Map([['input[type="password" i]', passwords],
        ['input[autocomplete~="one-time-code" i]', codes]]);
    let unexpected = false;
    class Document {
        querySelector(selector) {
            if (!sources.has(selector)) unexpected = true;
            return sources.get(selector);
        }
        querySelectorAll(selector) {
            if (!controls.has(selector)) unexpected = true;
            return controls.get(selector);
        }
    }
    const document = { contentType: "text/html", readyState: settings.ready ?? "complete" };
    const inspect = runInNewContext("(" + inspectDocument.toString() + ")", {
        Document, document, HTMLFormElement: Form, HTMLInputElement: Input,
        URL, location, isSecureContext: location.protocol === "https:"
    });
    return () => {
        const result = inspect(claimNames);
        if (valueReads || unexpected) throw new Error("Unexpected document access.");
        const snapshot = readSnapshot([{ frameId: 0, result }], location.protocol);
        if (!snapshot) throw new Error("Invalid simulated snapshot.");
        return snapshot;
    };
}
