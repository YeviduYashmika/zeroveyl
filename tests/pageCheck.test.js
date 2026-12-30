import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { inspectDocument, readSnapshot, setupPageCheck } from "../popup/pageCheck.js";
import { minimalPermissions } from "../scripts/evaluation/benchmark.js";
import { claimNames, describeClaim } from "../popup/signInClaim.js";
import { TRUSTED_BRANDS } from "../data/trustedBrands.js";
import { identityFixture } from "./identityFixtures.js";
import { formFixture } from "./formFixtures.js";

const page = { id: 19, active: true, windowId: 2, url: "https://portal.test/login?private=123#details" };
const neutral = { code: false, pressure: "none", pin: false, recovery: false };
const empty = { fields: 0, forms: 0, unowned: 0, routes: [], claim: null, signals: neutral };
const valid = { html: true, ready: "complete", scheme: "https:", secure: true, passwords: empty };
const frame = (result = valid) => [{ frameId: 0, result }];
const trusted = { isTrusted: true };

function signal() {
    const handlers = new Set();
    return {
        addListener: fn => handlers.add(fn),
        removeListener: fn => handlers.delete(fn),
        fire: (...args) => { for (const fn of handlers) fn(...args); },
        count: () => handlers.size
    };
}

function popup({ tab = page, execute = async () => frame(), query, timeout = 3000 } = {}) {
    const button = { hidden: true, addEventListener(type, fn) { this[type] = fn; },
        removeEventListener(type) { delete this[type]; } };
    const title = {}, note = {}, panel = { dataset: {}, setAttribute(k, v) { this[k] = v; } };
    const fields = {}, destinations = { dataset: {} }, routes = {}, guidance = {};
    const identity = { dataset: {} }, claimTitle = {}, claimInfo = {};
    const indicators = { dataset: {} }, indicatorTitle = {}, indicatorInfo = {};
    const highlight = {};
    const nodes = { "page-highlight": highlight, "page-indicators": indicators, "page-indicator-title": indicatorTitle,
        "page-indicator-info": indicatorInfo, "page-identity": identity, "page-claim": claimTitle, "page-claim-info": claimInfo,
        "page-destinations": destinations, "page-routes": routes, "page-guidance": guidance,
        "page-fields": fields, "page-check": panel, "inspect-page": button, "page-summary": title, "page-info": note };
    const doc = { getElementById: id => nodes[id], defaultView: {
        addEventListener(type, fn) { this[type] = fn; }
    } };
    const calls = [];
    const tabs = { query: query ?? (async () => [tab]), onUpdated: signal(), onRemoved: signal(),
        onActivated: signal(), onReplaced: signal() };
    const api = { tabs, scripting: execute && { executeScript(spec) {
        calls.push(spec);
        return execute(spec);
    } } };
    const events = [];
    setupPageCheck(tab, api, doc, timeout, (event, value) => events.push([event, value]));
    return { highlight, events, button, title, note, fields, indicators, indicatorTitle, indicatorInfo, identity, claimTitle, claimInfo, destinations, routes, guidance, panel, calls, tabs, close: doc.defaultView.pagehide };
}

class Field {
    constructor(form, type = "password") {
        this.form = form;
        this.type = type;
    }
}

// Model native getters independently of controls named action or method.
const formSettings = new WeakMap();
function owner(action, method = "post") {
    const form = { action: "untrusted", method: "untrusted" };
    formSettings.set(form, { action, method });
    return form;
}
class TestForm {
    get action() {
        const action = formSettings.get(this)?.action;
        if (action instanceof Error) throw action;
        return action ?? page.url;
    }
    get method() { return formSettings.get(this)?.method ?? "get"; }
}

function serialized(fn, contentType = "text/html", readyState = "complete", inputs = [], sources = {}) {
    const doc = new Proxy({ contentType, readyState }, {
        get(target, key) {
            assert.ok(Object.hasOwn(target, key), "Unexpected page read");
            return target[key];
        },
        set() { throw new Error("Unexpected page write"); }
    });
    class TestDocument {
        querySelector(selector) {
            assert.equal(this, doc);
            if (sources.reads) sources.reads.push(selector);
            const text = sources[selector];
            if (typeof text !== "string") return text ?? null;
            return { firstChild: { nodeType: 3, data: text, length: text.length, nextSibling: null } };
        }
        querySelectorAll(selector) {
            assert.equal(this, doc);
            if (selector === 'input[autocomplete~="one-time-code" i]') {
                if (sources.codes instanceof Error) throw sources.codes;
                return sources.codes ?? [];
            }
            assert.equal(selector, 'input[type="password" i]');
            if (inputs instanceof Error) throw inputs;
            return inputs;
        }
    }
    const result = runInNewContext("(" + fn.toString() + ")(names)", { names: claimNames,
        Document: TestDocument, HTMLInputElement: Field, HTMLFormElement: TestForm,
        document: doc, location: new URL(page.url), URL, isSecureContext: true
    });
    return JSON.parse(JSON.stringify(result));
}

test("the serialized main-frame function returns metadata and aggregate counts", () => {
    assert.deepEqual(serialized(inspectDocument), valid);
    assert.equal(serialized(inspectDocument, "application/xhtml+xml").html, true);
    assert.equal(serialized(inspectDocument, "application/pdf").html, false);
    assert.equal(serialized(inspectDocument, "text/html", "private-value"), null);
    assert.equal(serialized(inspectDocument, {}), null);
});

test("the minified probe is self-contained after bundling", async () => {
    const output = await build({ entryPoints: [fileURLToPath(new URL("../popup/pageCheck.js", import.meta.url))],
        write: false, bundle: true, format: "iife", globalName: "Probe",
        minify: true, platform: "browser", target: "chrome120" });
    const fn = runInNewContext(output.outputFiles[0].text + ";Probe.inspectDocument");
    assert.deepEqual(serialized(fn), valid);
    assert.deepEqual(serialized(fn, "text/html", "complete", [new Field(null)],
        { h1: "Act now to continue.", codes: [new Field(null, "tel")] }).passwords.signals,
        { ...neutral, pressure: "urgent", code: true });
    assert.deepEqual(serialized(fn, "text/html", "complete", [new Field(null)],
        { h1: "Sign in to GitHub" }).passwords.claim, { brand: indexOf("github"), source: "heading" });
    assert.deepEqual(serialized(fn, "text/html", "complete", [new Field({})]).passwords,
        counts(1, 1, 0));
});

test("merely opening the popup and synthetic clicks cannot inject", async () => {
    const ui = popup();
    assert.equal(ui.button.hidden, false);
    assert.equal(ui.title.textContent, "Ready to check");
    assert.equal(ui.fields.hidden, true);
    await ui.button.click({ isTrusted: false });
    assert.equal(ui.calls.length, 0);
    assert.deepEqual(ui.events, []);
});

test("one real click targets only frame zero with public name keywords", async () => {
    const ui = popup();
    await ui.button.click(trusted);
    assert.deepEqual(ui.events, [["pending", undefined], ["checked", valid]]);
    assert.deepEqual(ui.calls, [{ target: { tabId: 19, frameIds: [0] }, world: "ISOLATED",
        injectImmediately: true, func: inspectDocument, args: [claimNames] }]);
    assert.equal(ui.title.textContent, "HTML page · HTTPS · Loaded");
    assert.equal(ui.button.textContent, "Check again");
    assert.doesNotMatch(JSON.stringify(ui.calls), /private|portal|123/);
});

test("HTTP loopback can be a secure context without encrypted HTTP", async () => {
    const ui = popup({ tab: { ...page, url: "http://127.0.0.1:8080/" },
        execute: async () => frame({ ...valid, scheme: "http:" }) });
    await ui.button.click(trusted);
    assert.equal(ui.title.textContent, "HTML page · HTTP · Loaded");
    assert.match(ui.note.textContent, /unencrypted/);
    assert.equal(ui.panel.dataset.tone, "caution");
});

test("a non-HTML response and an insecure context stay distinct", async () => {
    const ui = popup({ execute: async () => frame({ ...valid, html: false, passwords: null, ready: "interactive", secure: false }) });
    await ui.button.click(trusted);
    assert.equal(ui.title.textContent, "Other document · HTTPS · Interactive");
    assert.match(ui.fields.textContent, /skipped/);
    assert.equal(ui.panel.dataset.tone, "caution");
});

test("restricted pages, missing permissions and invalid tab IDs never offer injection", () => {
    for (const url of ["chrome://settings", "about:blank", "file:///example", "chrome-extension://abc/",
        "https://user:secret@portal.test/", "https://chromewebstore.google.com/detail/item",
        "https://chrome.google.com/webstore/detail/item", "invalid", undefined]) {
        const ui = popup({ tab: { ...page, url } });
        assert.equal(ui.button.hidden, true);
        assert.equal(ui.button.click, undefined);
    }
    assert.equal(popup({ execute: null }).button.hidden, true);
    assert.equal(popup({ tab: { ...page, id: -1 } }).button.hidden, true);
    assert.equal(popup({ tab: null }).button.hidden, true);
});

test("only a single strict main-frame result for the original scheme is accepted", () => {
    for (const invalid of [null, [], [{ frameId: 1, result: valid }], frame().concat(frame()),
        frame(null), frame({ ...valid, url: page.url }), frame({ ...valid, ready: "secret" }),
        frame({ ...valid, secure: "yes" }), frame({ ...valid, scheme: "http:" }), frame({ html: true })]) {
        assert.equal(readSnapshot(invalid, "https:"), null);
    }
    assert.deepEqual(readSnapshot(frame(), "https:"), valid);
});

test("malformed responses and Chrome errors never appear as raw text", async () => {
    for (const execute of [async () => { throw new Error(page.url); },
        async () => frame({ ...valid, detail: page.url })]) {
        const ui = popup({ execute });
        await ui.button.click(trusted);
        assert.deepEqual(ui.events.at(-1), ["failed", null]);
        assert.doesNotMatch(ui.title.textContent + ui.note.textContent, /private|portal|123|Loaded/);
        assert.equal(ui.button.disabled, false);
    }
});

test("navigation, pending navigation, discard or replacement before clicking aborts the check", async () => {
    for (const change of [{ id: 5 }, { windowId: 6 }, { active: false }, { url: page.url + "x" },
        { pendingUrl: page.url }, { discarded: true }]) {
        const ui = popup({ query: async () => [{ ...page, ...change }] });
        await ui.button.click(trusted);
        assert.equal(ui.calls.length, 0);
        assert.equal(ui.title.textContent, "Page changed");
    }
});

test("a page change before the final tab query discards an otherwise valid response", async () => {
    let n = 0;
    const ui = popup({ query: async () => ++n === 1 ? [page] : [] });
    await ui.button.click(trusted);
    assert.equal(ui.title.textContent, "Page changed");
    assert.equal(ui.button.hidden, true);
});

test("reload at the same URL invalidates the snapshot and releases all listeners", async () => {
    const ui = popup();
    await ui.button.click(trusted);
    ui.tabs.onUpdated.fire(99, { status: "loading" });
    assert.match(ui.title.textContent, /Loaded/);
    ui.tabs.onUpdated.fire(page.id, { status: "loading" });
    assert.equal(ui.title.textContent, "Page changed");
    assert.equal(ui.fields.hidden, true);
    assert.equal(ui.fields.textContent, "");
    assert.equal(ui.destinations.hidden, true);
    for (const name of ["onUpdated", "onRemoved", "onActivated", "onReplaced"]) {
        assert.equal(ui.tabs[name].count(), 0);
    }
});

test("switching, removing or replacing the tab clears page details", async () => {
    for (const [name, args] of [["onActivated", [{ windowId: 2, tabId: 5 }]],
        ["onRemoved", [19]], ["onReplaced", [25, 19]], ["onUpdated", [19, { url: page.url + "x" }]]]) {
        const ui = popup();
        await ui.button.click(trusted);
        ui.tabs[name].fire(...args);
        assert.deepEqual(ui.events.at(-1), ["changed", undefined]);
        assert.equal(ui.title.textContent, "Page changed");
        assert.equal(ui.button.click, undefined);
    }
});

test("duplicate clicks are ignored and a timed-out response cannot overwrite a retry", async () => {
    const first = Promise.withResolvers();
    let count = 0;
    const ui = popup({ timeout: 15, execute: () => ++count === 1 ? first.promise : Promise.resolve(frame()) });
    const pending = ui.button.click(trusted);
    await ui.button.click(trusted);
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(ui.calls.length, 1);
    assert.equal(ui.title.textContent, "Page check timed out");
    await ui.button.click(trusted);
    first.resolve(frame({ ...valid, html: false }));
    await pending;
    assert.deepEqual(ui.events.map(([event]) => event), ["pending", "failed", "pending", "checked"]);
    assert.equal(ui.title.textContent, "HTML page · HTTPS · Loaded");
});

test("a stalled tab query cannot start injection after timeout or popup closure", async () => {
    for (const close of [false, true]) {
        const first = Promise.withResolvers();
        const ui = popup({ timeout: 5, query: () => first.promise });
        const pending = ui.button.click(trusted);
        if (close) ui.close();
        else await new Promise(resolve => setTimeout(resolve, 15));
        first.resolve([page]);
        await pending;
        assert.equal(ui.calls.length, 0);
    }
});

test("the manifest grants just activeTab and scripting without standing site access", () => {
    const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
    assert.ok(minimalPermissions(manifest));
    assert.deepEqual(manifest.permissions.toSorted(), ["activeTab", "scripting"]);
    for (const permissions of [["activeTab"], ["scripting", "scripting"], ["activeTab", "tabs", "scripting"]]) {
        assert.equal(minimalPermissions({ ...manifest, permissions }), false);
    }
});

const scan = inputs => serialized(inspectDocument, "text/html", "complete", inputs).passwords;
const route = (relation = "origin", scheme = "https:", method = "get") => ({ relation, scheme, method });
const counts = (fields, forms, unowned, routes = Array.from({ length: forms }, () => route())) =>
    ({ fields, forms, unowned, routes, claim: fields ? "none" : null, signals: neutral });

test("form owners are distinct by object identity, including explicitly associated controls", () => {
    const first = {}, second = {};
    assert.deepEqual(scan([new Field(first), new Field(first)]), counts(2, 1, 0));
    assert.deepEqual(scan([new Field(first), new Field(second), new Field(null)]), counts(3, 2, 1));
    assert.deepEqual(scan([new Field(null)]), counts(1, 0, 1));
});

test("only native password controls count", () => {
    assert.deepEqual(scan([new Field({}, "search"), { type: "password" }, new Field(null, "text")]), empty);
});

test("field inspection reads only type and form, even when form properties are shadowed", () => {
    const reads = [];
    const owner = new Proxy({}, { get() { throw Error("Unexpected form property"); } });
    const field = new Proxy(new Field(owner), {
        get(target, key) {
            reads.push(key);
            return target[key];
        },
        set() { throw Error("Unexpected write"); }
    });
    assert.deepEqual(scan([field]), counts(1, 1, 0));
    assert.deepEqual(reads, ["type", "form"]);
});

test("more than 200 matches skips owner lookups and never reports a partial count", () => {
    assert.deepEqual(scan(Array(200).fill(new Field(null))), counts(200, 0, 200));
    assert.equal(scan(Array(201).fill(null)), "limit");
});

test("failed queries keep transport information and non-HTML checks skip field inspection", () => {
    const failure = new Error("private");
    const result = serialized(inspectDocument, "text/html", "complete", failure);
    assert.deepEqual(result, { ...valid, passwords: "unavailable" });
    assert.equal(serialized(inspectDocument, "application/pdf", "complete", failure).passwords, null);
});

test("unexpected, excessive or inconsistent field counts invalidate the snapshot", () => {
    for (const passwords of [null, undefined, [], "private", false, counts(0, 1, 0), counts(1, 2, 0),
        counts(1, 0, 0), counts(1, 0, 2), counts(2, 2, 1), counts(201, 1, 0), counts(1, 1, -1),
        counts(1.5, 1, 0), counts("2", 1, 0), { ...empty, name: "private" }]) {
        assert.equal(readSnapshot(frame({ ...valid, passwords }), "https:"), null);
    }
    assert.equal(readSnapshot(frame({ ...valid, html: false }), "https:"), null);
});

test("the popup shows local counts, distinct forms and unowned inputs independently", async () => {
    for (const [passwords, text] of [[empty, "0 password fields"], [counts(1, 1, 0), "1 password field · 1 form"],
        [counts(2, 1, 0), "2 password fields · 1 form"],
        [counts(3, 2, 1), "3 password fields · 2 forms · 1 without a form"]]) {
        const ui = popup({ execute: async () => frame({ ...valid, passwords }) });
        await ui.button.click(trusted);
        assert.equal(ui.fields.hidden, false);
        assert.equal(ui.fields.textContent.split("\n")[0], text);
        assert.match(ui.fields.textContent, /Main document only/);
    }
});

test("incomplete, unavailable and over-limit results are explained", async () => {
    for (const [passwords, pattern] of [[empty, /Check again after loading/],
        ["unavailable", /unavailable/], ["limit", /200 exceeded/]]) {
        const ui = popup({ execute: async () => frame({ ...valid, ready: "loading", passwords }) });
        await ui.button.click(trusted);
        assert.match(ui.fields.textContent, pattern);
    }
});

test("a second check replaces previous counts and failures clear the summary", async () => {
    const results = [counts(1, 1, 0), empty, "private"];
    const ui = popup({ execute: async () => frame({ ...valid, passwords: results.shift() }) });
    await ui.button.click(trusted);
    assert.match(ui.fields.textContent, /^1 password field/);
    const retry = ui.button.click(trusted);
    assert.equal(ui.fields.hidden, true);
    await retry;
    assert.match(ui.fields.textContent, /^0 password fields/);
    await ui.button.click(trusted);
    assert.equal(ui.fields.hidden, true);
    assert.equal(ui.fields.textContent, "");
    assert.equal(ui.title.textContent, "No usable page details");
});

test("only fixed local fixture paths return inert forms with no usable submission", () => {
    for (const path of ["/forms", "/forms/search", "/forms/shared", "/forms/mixed"]) {
        const markup = formFixture(path);
        assert.match(markup, /form-action 'none'/);
        assert.match(markup, /<div hidden inert>/);
        assert.doesNotMatch(markup, /<script|<button|<form[^>]*action=/i);
        const inputs = markup.match(/<input[^>]*>/gi);
        assert.ok(inputs.length > 0);
        for (const input of inputs) {
            assert.match(input, / disabled/);
            assert.doesNotMatch(input, / (?:name|value)=/i);
        }
    }
    for (const path of ["/", "/training", "/other", "/forms?secret=123"]) assert.equal(formFixture(path), null);
});

test("the default destination uses normalized origins, protocols and ports", () => {
    const owners = [owner("https://portal.test:443/session"), owner("https://portal.test:8443/session"),
        owner("http://portal.test/"), owner("https://login.portal.test/"), owner("https://portal.test.access.test/")];
    const result = scan(owners.map(form => new Field(form)));
    assert.deepEqual(result.routes, [route("origin", "https:", "post"), route("host", "https:", "post"),
        route("host", "http:", "post"), route("other", "https:", "post"), route("other", "https:", "post")]);
});

test("raw form destinations, credentials, queries and fragments stay out of the response", () => {
    const result = scan([new Field(owner("https://id.partner.test/private?secret=123#info", "get")),
        new Field(owner("https://name:secret@id.partner.test/"))]);
    assert.deepEqual(result.routes, [route("other"), "unknown"]);
    assert.doesNotMatch(JSON.stringify(result), /partner|private|secret|123|info|name/);
});

test("dialog, unreadable, invalid and unsupported targets keep independent results", () => {
    const result = scan([new Field(owner(page.url, "dialog")), new Field(owner(new Error("private"))),
        new Field(owner("about:blank")), new Field(owner("https://[")), new Field(owner(page.url, "get"))]);
    assert.deepEqual(result.routes, ["dialog", "unknown", "unknown", "unknown", route()]);
});

test("one route per distinct owner and no route for unassociated fields", () => {
    const shared = owner("https://example.test");
    const result = scan([new Field(shared), new Field(null), new Field(shared)]);
    assert.deepEqual(result, counts(3, 1, 1, [route("other", "https:", "post")]));
});

test("the popup rejects invalid routes, inconsistent counts and any extra properties", () => {
    for (const routes of [[], [route(), route()], [null], ["https://example.test/"], ["constructor"],
        [route("invalid")], [route("origin", "http:")], [route("other", "ftp:")],
        [route("host", "https:", "put")], [{ ...route(), url: page.url }], Array(1), {}, null]) {
        assert.equal(readSnapshot(frame({ ...valid, passwords: counts(1, 1, 0, routes) }), "https:"), null);
    }
});

test("the popup groups routes and explains GET and HTTP without exposing the target", async () => {
    const routes = [route("other", "http:"), route("other", "http:"), route("origin", "https:", "post")];
    const ui = popup({ execute: async () => frame({ ...valid, passwords: counts(4, 3, 1, routes) }) });
    assert.equal(ui.destinations.hidden, true);
    await ui.button.click(trusted);
    assert.equal(ui.destinations.hidden, false);
    assert.equal(ui.destinations.dataset.tone, "caution");
    assert.equal(ui.highlight.textContent, "Review form destinations");
    assert.match(ui.routes.textContent, /2 × Different host · HTTP · GET/);
    assert.match(ui.routes.textContent, /Same origin · HTTPS · POST/);
    assert.match(ui.routes.textContent, /unassociated/);
    assert.match(ui.guidance.textContent, /GET can put/);
    assert.match(ui.guidance.textContent, /HTTP could expose/);
    assert.match(ui.guidance.textContent, /Verify/);
    assert.doesNotMatch(ui.routes.textContent + ui.guidance.textContent, /private|portal|123/);
    ui.tabs.onUpdated.fire(page.id, { status: "loading" });
    assert.equal(ui.destinations.hidden, true);
    assert.equal(ui.routes.textContent + ui.guidance.textContent, "");
});

test("a retry clears previous destinations even when the next page has zero fields", async () => {
    const results = [counts(2, 2, 0, ["dialog", "unknown"]), empty];
    const ui = popup({ execute: async () => frame({ ...valid, passwords: results.shift() }) });
    await ui.button.click(trusted);
    assert.match(ui.routes.textContent, /Dialog/);
    assert.match(ui.routes.textContent, /Destination unknown/);
    const retry = ui.button.click(trusted);
    assert.equal(ui.destinations.hidden, true);
    await retry;
    assert.equal(ui.destinations.hidden, true);
    assert.equal(ui.routes.textContent, "");
});

test("destination scenarios are static and cannot accept or submit credentials", () => {
    for (const suffix of ["post", "port", "external", "unknown"]) {
        const html = formFixture("/forms/" + suffix);
        assert.match(html, /form-action 'none'/);
        assert.match(html, /<div hidden inert><form action=/);
        assert.match(html, /<input type="password" disabled autocomplete="off">/);
        assert.doesNotMatch(html, /<script|<button|<input[^>]*(?:name|value)=/i);
    }
});

const indexOf = id => TRUSTED_BRANDS.findIndex(brand => brand.id === id);
function claimFor(title, heading, reads = []) {
    return serialized(inspectDocument, "text/html", "complete", [new Field(null)],
        { "head > title": title, h1: heading, reads }).passwords.claim;
}

test("a password field is required before any title or heading access", () => {
    const sources = { reads: [], h1: "Sign in to GitHub" };
    for (const inputs of [[], [new Field({}, "search")], Array(201).fill(null), new Error("private")]) {
        serialized(inspectDocument, "text/html", "complete", inputs, sources);
    }
    serialized(inspectDocument, "application/pdf", "complete", [new Field(null)], sources);
    assert.deepEqual(sources.reads, []);
    claimFor(null, null, sources.reads);
    assert.deepEqual(sources.reads, ["head > title", "h1"]);
});

test("every catalog name and keyword supports a whole sign-in phrase", () => {
    for (const [brand, record] of TRUSTED_BRANDS.entries()) {
        for (const alias of record.keywords) {
            assert.deepEqual(claimFor(record.name + " | Sign in", "  LOG IN   TO " + alias),
                { brand, source: "both" });
        }
    }
    assert.deepEqual(claimFor("Sign in - Google Accounts", "Welcome"), { brand: indexOf("google"), source: "title" });
    assert.deepEqual(claimFor("", "Log in to your PayPal account"), { brand: indexOf("paypal"), source: "heading" });
});

test("conflicting sign-in labels are distinct from mentions and provider buttons", () => {
    assert.equal(claimFor("GitHub | Sign in", "Sign in to Dropbox"), "conflict");
    for (const text of ["Sign in with Google", "How to sign in to Apple", "GitHub", "Sign in to Google News",
        "Sign in to pineapple", "https://google.com", "GitHub login help", "Sign in to Google.com.evil.test"]) {
        assert.equal(claimFor(text, text), "none");
    }
});

test("long, nested, editable or unreadable content yields an incomplete result without reading values", () => {
    let reads = 0;
    const blocked = { get data() { reads++; throw Error("private"); } };
    for (const source of [{ firstChild: { nodeType: 1, get data() { return blocked.data; } } },
        { firstChild: { nodeType: 3, length: 161, get data() { return blocked.data; } } },
        { isContentEditable: true, get firstChild() { return blocked.data; } },
        { firstChild: { nodeType: 3, nextSibling: {}, get data() { return blocked.data; } } },
        { get firstChild() { throw Error("private"); } }, "x".repeat(161)]) {
        assert.equal(claimFor(null, source), "incomplete");
    }
    assert.equal(reads, 0);
});

test("only a catalog index and category can leave the page for a recognized claim", () => {
    const result = serialized(inspectDocument, "text/html", "complete", [new Field(null)],
        { "head > title": "Private project name", h1: "Sign in to GitHub" });
    assert.deepEqual(result.passwords.claim, { brand: indexOf("github"), source: "heading" });
    assert.doesNotMatch(JSON.stringify(result), /private|github|sign in|project/i);
});

test("official domain comparisons respect boundaries, regional domains and known aliases", () => {
    const github = claimFor("", "Sign in to GitHub");
    for (const host of ["github.com", "ACCOUNTS.GITHUB.COM."]) {
        assert.equal(describeClaim(github, host).title, "GitHub · Domain match");
    }
    for (const host of ["github.com.access.test", "notgithub.com", "github.io", "127.0.0.1"]) {
        assert.equal(describeClaim(github, host).title, "GitHub · Domain mismatch");
    }
    assert.equal(describeClaim(claimFor("Amazon login", ""), "www.amazon.co.uk").caution, false);
    assert.equal(describeClaim(claimFor("ChatGPT login", ""), "chatgpt.com").caution, false);
    assert.equal(describeClaim(claimFor("", "Sign in to Microsoft"), "login.microsoftonline.com").caution, false);
});

test("raw text and unexpected identity metadata invalidate a response", () => {
    const good = claimFor("GitHub | Sign in", "");
    for (const claim of [null, undefined, "private", [], -1, { ...good, title: "secret" }, { ...good, source: "private" },
        { ...good, brand: "github" }, { ...good, brand: -1 }, { ...good, brand: 1.3 },
        { ...good, brand: TRUSTED_BRANDS.length }]) {
        assert.equal(readSnapshot(frame({ ...valid, passwords: { ...counts(1, 0, 1), claim } }), "https:"), null);
    }
    assert.equal(readSnapshot(frame({ ...valid, passwords: { ...empty, claim: good } }), "https:"), null);
});

test("the popup clears old identity evidence on retry and navigation", async () => {
    const values = [claimFor("GitHub login", ""), "conflict", "none", "incomplete"];
    const ui = popup({ execute: async () => frame({ ...valid, passwords: { ...counts(1, 0, 1), claim: values.shift() } }) });
    assert.equal(ui.identity.hidden, true);
    for (const title of ["GitHub · Domain mismatch", "Conflicting sign-in claims",
        "No recognized sign-in claim", "Brand check incomplete"]) {
        const pending = ui.button.click(trusted);
        assert.equal(ui.identity.hidden, true);
        assert.equal(ui.claimInfo.textContent, "");
        await pending;
        assert.equal(ui.claimTitle.textContent, title);
        assert.equal(ui.identity.hidden, false);
    }
    ui.tabs.onUpdated.fire(page.id, { status: "loading" });
    assert.equal(ui.identity.hidden, true);
    assert.equal(ui.claimTitle.textContent + ui.claimInfo.textContent, "");
});

test("local identity scenarios have no usable input or submission path", () => {
    for (const path of ["", "/conflict", "/mention", "/provider", "/absent"]) {
        const html = identityFixture("/identity" + path);
        assert.match(html, /form-action 'none'/);
        assert.doesNotMatch(html, /<form|<button|<script|<img/i);
        if (path === "/absent") assert.doesNotMatch(html, /<input/);
        else assert.match(html, /<div inert hidden><input type="password" disabled autocomplete="off">/);
    }
    assert.equal(identityFixture("/identity?title=other"), null);
});

function indicatorsFor(title, heading, codes = []) {
    return serialized(inspectDocument, "text/html", "complete", [new Field(null)],
        { "head > title": title, h1: heading, codes }).passwords.signals;
}

test("pressure wording is case-insensitive, with a single lockout taking priority in either source", () => {
    const urgent = " ACT now  to continue! ";
    const threat = "Act now or your account will be locked.";
    assert.deepEqual(indicatorsFor(urgent), { ...neutral, pressure: "urgent" });
    for (const pair of [[threat, urgent], [urgent, threat], [threat, threat]]) {
        assert.deepEqual(indicatorsFor(...pair), { ...neutral, pressure: "lockout" });
    }
});

test("explicit secret requests are distinct from safety advice, mentions and normal code expiry", () => {
    for (const line of ["Never share a card PIN or recovery phrase.", "Your sign-in code expires in five minutes.",
        "Do not enter your card PIN.", "How to change your card PIN", "Recovery phrase", "Sign in to GitHub"]) {
        assert.deepEqual(indicatorsFor(line, line), neutral);
    }
    assert.deepEqual(indicatorsFor("Please enter your payment card PIN!", "Provide your wallet seed phrase."),
        { ...neutral, pin: true, recovery: true });
});

test("a code hint alone does not enable page text access or expose entered values", () => {
    const reads = [], fieldReads = [];
    const marker = new Proxy(new Field(null, "tel"), { get(target, key) {
        fieldReads.push(key);
        return target[key];
    } });
    const result = serialized(inspectDocument, "text/html", "complete", [],
        { reads, codes: [marker], h1: "Enter your card PIN." });
    assert.deepEqual(reads, []);
    assert.deepEqual(fieldReads, ["type"]);
    assert.deepEqual(result.passwords, { ...empty, signals: { ...neutral, code: true } });
});

test("unsupported code controls are ignored and incomplete hint checks are explicit", () => {
    assert.deepEqual(indicatorsFor("", "", [new Field(null, "hidden"), new Field(null, "submit"), {}]), neutral);
    for (const codes of [new Error("private"), Array(201).fill(null)]) {
        assert.deepEqual(indicatorsFor("", "", codes), { ...neutral, code: null });
    }
});

test("one unreadable source does not suppress a warning in the other or return raw text", () => {
    const result = serialized(inspectDocument, "text/html", "complete", [new Field(null)],
        { "head > title": { get firstChild() { throw Error("private"); } }, h1: "Enter your recovery phrase." });
    assert.equal(result.passwords.claim, "incomplete");
    assert.equal(result.passwords.signals.recovery, true);
    assert.doesNotMatch(JSON.stringify(result), /private|phrase|enter your/i);
});

test("the same two text reads supply both identity and pressure checks", () => {
    const reads = [];
    const { passwords } = serialized(inspectDocument, "text/html", "complete", [new Field(null)],
        { reads, "head > title": "GitHub | Sign in", h1: "Verify your account immediately." });
    assert.deepEqual(reads, ["head > title", "h1"]);
    assert.deepEqual(passwords.claim, { brand: indexOf("github"), source: "title" });
    assert.equal(passwords.signals.pressure, "urgent");
});

test("raw indicator text, impossible states and extra data are rejected", () => {
    for (const signals of [undefined, null, {}, [], "secret", { ...neutral, code: "yes" },
        { ...neutral, pressure: "private" }, { ...neutral, recovery: 1 }, { ...neutral, pin: null },
        { ...neutral, detail: "text" }, { ...neutral, pressure: "urgent" }, { ...neutral, pin: true }]) {
        assert.equal(readSnapshot(frame({ ...valid, passwords: { ...empty, signals } }), "https:"), null);
    }
});

test("combined warnings preserve guidance and clear on retry or navigation", async () => {
    const signals = { ...neutral, code: true, pressure: "lockout", pin: true };
    const results = [{ ...counts(1, 0, 1), signals }, empty, { ...empty, signals: { ...neutral, code: true } }];
    const ui = popup({ execute: async () => frame({ ...valid, passwords: results.shift() }) });
    assert.equal(ui.indicators.hidden, true);
    await ui.button.click(trusted);
    assert.equal(ui.indicatorTitle.textContent, "Do not share this secret");
    assert.equal(ui.highlight.textContent, "Do not share this secret");
    for (const clue of [/card PIN/, /lockout/, /one-time code/]) assert.match(ui.indicatorInfo.textContent, clue);
    assert.equal(ui.indicators.dataset.tone, "caution");
    const retry = ui.button.click(trusted);
    assert.equal(ui.indicators.hidden, true);
    assert.equal(ui.highlight.hidden, true);
    await retry;
    assert.equal(ui.indicators.hidden, true);
    await ui.button.click(trusted);
    assert.equal(ui.indicatorTitle.textContent, "Check the code request");
    assert.equal(ui.highlight.textContent, "Check the code request");
    assert.equal(ui.identity.hidden, true);
    ui.tabs.onUpdated.fire(page.id, { status: "loading" });
    assert.equal(ui.indicators.hidden, true);
    assert.equal(ui.indicatorTitle.textContent + ui.indicatorInfo.textContent, "");
    assert.equal(ui.highlight.textContent, "");
});

test("local signal examples cannot receive input or submit information", () => {
    for (const path of ["", "/code", "/urgent", "/lockout", "/pin", "/recovery", "/combined", "/advice", "/debit", "/seed", "/prevention"]) {
        const html = identityFixture("/signals" + path);
        assert.match(html, /form-action 'none'/);
        assert.match(html, /<div inert hidden><input/);
        assert.doesNotMatch(html, /<form|<button|<script|<img/i);
        for (const input of html.match(/<input[^>]*>/gi)) {
            assert.match(input, / disabled/);
            assert.doesNotMatch(input, / (?:name|value)=/i);
        }
    }
    assert.equal(identityFixture("/signals?message=private"), null);
});
