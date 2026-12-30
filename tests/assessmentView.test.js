import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeWebsite } from "../detection/analysisEngine.js";
import { classifyRisk } from "../detection/riskEngine.js";
import { applyDomainAge } from "../detection/domainAge.js";
import { combineAssessment } from "../detection/combinedAssessment.js";
import { renderAssessment } from "../popup/assessmentView.js";
import { createVerdictSession } from "../popup/verdictSession.js";

const html = readFileSync(new URL("../popup/popup.html", import.meta.url), "utf8");
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), match => match[1]);
const analysis = analyzeWebsite("https://portal.test/private?code=1234#fragment");
const local = analyzeWebsite("http://127.0.0.1:8080/signals");
const secret = {
    html: true, ready: "complete", scheme: "http:", secure: true,
    passwords: { fields: 1, forms: 0, unowned: 1, routes: [], claim: "none",
        signals: { pressure: "lockout", recovery: false, pin: true, code: true } }
};

// Model only the DOM operations used by the view, using IDs from the shipped markup.
function popup() {
    const element = () => ({
        children: [], dataset: {}, textContent: "", hidden: false,
        setAttribute(key, value) { this[key] = value; },
        replaceChildren() { this.children = []; },
        appendChild(child) { this.children.push(child); },
        append(...items) { this.children.push(...items); },
        set innerHTML(_) { throw Error("Unexpected markup"); }
    });
    const elements = new Map(ids.map(id => [id, element()]));
    const get = id => elements.get(id);
    const doc = { createElement: element, getElementById: get };
    const show = (result, info = analysis, status = "empty", scope, snapshot, origin) =>
        renderAssessment(doc, result, info?.hostname ?? "Unavailable", info, status, scope, snapshot, origin);
    return { get, show, rows: () => get("security-findings").children };
}

test("popup sections are native disclosures with an independent check button", () => {
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ["page-details", "findings-panel", "domain-panel"]) {
        assert.match(html, new RegExp('<details id="' + id + '"[^>]*>\\s*<summary>'));
    }
    for (const [, text] of html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)) assert.doesNotMatch(text, /<button/);
    assert.match(html, /<\/details>\s*<button type="button" id="inspect-page"/);
    for (const [, references] of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
        for (const id of references.split(" ")) assert.ok(ids.includes(id));
    }
    assert.doesNotMatch(html, /https?:\/\/|onclick=|<script(?![^>]*src="popup.bundle.js")/);
});

test("a low rating identifies the address scope and never displays path or query data", () => {
    const ui = popup();
    ui.show(classifyRisk(analysis));
    assert.equal(ui.get("risk-status").textContent, "Low Risk");
    assert.equal(ui.get("risk-scope").textContent, "Address checks");
    assert.equal(ui.get("website-domain").textContent, "portal.test");
    assert.equal(ui.get("registrable-domain").textContent, "portal.test");
    assert.equal(ui.get("finding-count").hidden, true);
    assert.match(ui.get("finding-summary").textContent, /completed checks/);
    assert.doesNotMatch(ids.map(id => ui.get(id).textContent).join(" "), /private|1234|fragment/);
});

test("combined findings have readable sources and retain their priority on repeat renders", () => {
    const ui = popup();
    const session = createVerdictSession(ui.show);
    session.setAddress({ analysis: local, assessment: classifyRisk(local), listStatus: "empty" });
    assert.equal(ui.get("finding-summary").textContent, "URL 3");
    assert.equal(ui.get("risk-description").textContent, local.findings[0].message);
    ui.get("findings-panel").open = true;
    for (let i = 0; i < 2; i++) session.onPage("checked", secret);
    assert.equal(ui.get("findings-panel").open, true);
    assert.equal(ui.get("risk-status").textContent, "High Risk");
    assert.match(ui.get("risk-description").textContent, /card PIN/);
    assert.match(ui.get("risk-scope").textContent, /Partial page check.*Suspicious/);
    assert.equal(ui.get("finding-count").textContent, "5");
    assert.equal(ui.get("finding-summary").textContent, "Page 3 · URL 2");
    assert.deepEqual(ui.rows().map(row => row.children[0].textContent), ["Page", "Page", "Page", "URL", "URL"]);
    session.onPage("failed");
    assert.match(ui.get("risk-scope").textContent, /Previous page result/);
    assert.equal(ui.rows().length, 5);
});

test("exact list matches remain first and retain their own reason", () => {
    const ui = popup();
    const match = classifyRisk(local, "match");
    ui.show(combineAssessment(match, secret, local.hostname), local, "match");
    assert.equal(ui.get("risk-status").textContent, "Reported Phishing");
    assert.equal(ui.get("risk-description").textContent, match.description);
    assert.equal(ui.rows()[0].children[0].textContent, "List");
    assert.equal(ui.get("list-status").dataset.warning, "true");
    assert.equal(ui.get("recommendation").textContent, match.recommendation);
});

test("unknown, expired and unavailable checks avoid a reassuring empty state", () => {
    const ui = popup();
    for (const status of ["expired", "unavailable"]) {
        ui.show(classifyRisk(analysis, status), analysis, status);
        assert.equal(ui.get("list-status").dataset.warning, "true");
        assert.equal(ui.get("finding-summary").textContent, "Assessment incomplete");
        assert.equal(ui.get("finding-count").hidden, true);
    }
    ui.show(classifyRisk(analysis));
    assert.equal(ui.get("list-status").dataset.warning, "false");
});

test("registration details persist across renders of the same domain and clear on invalidation", () => {
    const ui = popup();
    const info = analyzeWebsite("https://www.facedook.com/path");
    const aged = applyDomainAge(classifyRisk(info), 1);
    ui.get("age-info").textContent = "Age result";
    ui.get("domain-panel").open = true;
    ui.show(aged, info);
    assert.equal(ui.get("age-info").textContent, "Age result");
    assert.equal(ui.get("domain-panel").open, true);
    assert.equal(ui.get("finding-summary").textContent, "Age 1 · Domain 1");
    assert.equal(ui.get("suspected-brand").textContent, "Facebook");
    assert.ok(ui.get("official-domains").children.length > 0);
    ui.show(classifyRisk(null), null, "skipped", "Page changed");
    assert.equal(ui.get("domain-panel").hidden, true);
    assert.equal(ui.get("domain-panel").open, false);
    assert.equal(ui.get("age-info").textContent, "");
    assert.equal(ui.get("official-domains").children.length, 0);
    assert.equal(ui.get("finding-count").textContent, "");
    assert.equal(ui.get("risk-scope").textContent, "Page changed");
});

test("host and finding text stay literal, even for unexpected source names", () => {
    const ui = popup();
    const literal = "<b>sample</b>";
    ui.show({ ...classifyRisk(analysis), findings: [{ source: "__proto__", message: literal, severity: "low" }] },
        { ...analysis, hostname: literal });
    assert.equal(ui.get("website-domain").textContent, literal);
    assert.equal(ui.rows()[0].children[0].textContent, "Other");
    assert.equal(ui.rows()[0].children[1].textContent, literal);
});

import { pageCases } from "../scripts/evaluation/pageCases.js";
import { prepareProbe } from "../scripts/evaluation/pageProbe.js";

function showCase(ui, id, status = "empty") {
    const { url, settings } = pageCases.find(c => c.id === id);
    const info = analyzeWebsite(url);
    const result = combineAssessment(classifyRisk(info, status), prepareProbe(url, settings)(), info.hostname);
    const copy = structuredClone(result);
    ui.show(result, info, status);
    assert.deepEqual(result, copy);
    return result;
}

test("exposure headings apply equally to legitimate and phishing examples", () => {
    const ui = popup();
    for (const id of ["B09", "P09", "B10", "P10", "B15", "P15"]) {
        const result = showCase(ui, id);
        assert.equal(result.level, "suspicious");
        assert.equal(ui.get("risk-status").textContent, "Password exposure risk");
        assert.match(ui.get("risk-description").textContent, id.endsWith("10") ? /GET/ : /HTTP/);
        assert.equal(ui.get("exposure-notice").hidden, false);
        assert.match(ui.get("recommendation").textContent, /Do not enter/);
    }
});

test("an HTTP account path alone does not imply a detected password form", () => {
    const ui = popup();
    const info = analyzeWebsite("http://desk.test/signin/15");
    ui.show(classifyRisk(info), info);
    assert.equal(ui.get("risk-status").textContent, "Connection risk");
    assert.match(ui.get("risk-description").textContent, /unencrypted HTTP/);
});

test("a list hit stays first even when a form uses GET", () => {
    const ui = popup();
    showCase(ui, "B10", "match");
    assert.equal(ui.get("risk-status").textContent, "Reported Phishing");
    assert.match(ui.get("exposure-notice").textContent, /GET/);
    assert.equal(ui.rows()[0].children[0].textContent, "List");
});

test("pressure, unknown and low results clear an earlier exposure explanation", () => {
    const ui = popup();
    for (const [id, title] of [["B08", "High Risk"], ["B16", "Suspicious"], ["P11", "Unknown"], ["B01", "Low Risk"]]) {
        showCase(ui, "B09");
        showCase(ui, id);
        assert.equal(ui.get("risk-status").textContent, title);
        assert.equal(ui.get("exposure-notice").hidden, true);
        assert.equal(ui.get("exposure-notice").textContent, "");
    }
});

test("the local lab retains its address warning alongside the form warning", () => {
    const ui = popup();
    const page = prepareProbe("http://desk.test/", { method: "get" })();
    ui.show(combineAssessment(classifyRisk(local), page, local.hostname), local);
    assert.equal(ui.get("risk-status").textContent, "Suspicious");
    assert.match(ui.get("risk-description").textContent, /IP address/);
    assert.match(ui.get("exposure-notice").textContent, /GET/);
});

import { providerContext } from "../popup/providerContext.js";
import { TRUSTED_BRANDS } from "../data/trustedBrands.js";

function providerPage(id = "google") {
    const snapshot = prepareProbe("https://desk.test/", {})();
    snapshot.passwords.claim = { brand: TRUSTED_BRANDS.findIndex(b => b.id === id), source: "heading" };
    return snapshot;
}
const google = "https://accounts.google.com";
const clean = classifyRisk(analysis);

test("listed sign-in origins require their own brand and same-origin HTTPS POST", () => {
    for (const [origin, id] of [[google, "google"], ["https://login.microsoftonline.com", "microsoft"],
        ["https://login.live.com", "microsoft"], ["https://appleid.apple.com", "apple"], ["https://github.com", "github"]]) {
        const info = analyzeWebsite(origin + "/");
        const page = providerPage(id);
        const result = combineAssessment(classifyRisk(info), page, info.hostname);
        assert.equal(providerContext(origin, page, result)?.kind, "context", origin);
        assert.equal(providerContext(origin, providerPage("paypal"), clean), null);
    }
});

test("lookalikes, extra subdomains, other ports and HTTP never match", () => {
    for (const origin of [google + ".access.test", "https://id.accounts.google.com", google + ":8443",
        "http://accounts.google.com", "https://google.com"]) {
        assert.equal(providerContext(origin, providerPage(), clean), null);
    }
});

test("incomplete checks, warnings and sensitive prompts suppress provider recognition", () => {
    for (const change of [{ ready: "loading" }, { secure: false }, { html: false }]) {
        assert.equal(providerContext(google, { ...providerPage(), ...change }, clean), null);
    }
    for (const change of [{ partial: true }, { level: "unknown" }, { level: "high" },
        { level: "suspicious" }, { findings: [{ type: "OTHER" }] }]) {
        assert.equal(providerContext(google, providerPage(), { ...clean, ...change }), null);
    }
    for (const change of [{ pin: true }, { recovery: true }, { pressure: "urgent" }, { code: true }, { code: null }]) {
        const page = providerPage();
        Object.assign(page.passwords.signals, change);
        assert.equal(providerContext(google, page, clean), null);
    }
});

test("unknown, GET and multiple form destinations never produce provider recognition", () => {
    for (const change of [{ claim: "none" }, { unowned: 1 }, { routes: ["unknown"] }, { routes: ["dialog"] },
        { forms: 2 }, { routes: [{ relation: "origin", scheme: "https:", method: "get" }] }]) {
        const page = providerPage();
        Object.assign(page.passwords, change);
        assert.equal(providerContext(google, page, clean), null);
    }
});

test("different recipients prompt review without replacing a reported phishing verdict", () => {
    const ui = popup();
    const match = classifyRisk(analysis, "match");
    for (const relation of ["host", "other"]) {
        const page = providerPage();
        page.passwords.routes[0].relation = relation;
        assert.equal(providerContext(google, page, match).kind, "review");
        ui.show(match, analysis, "match", "Address + page", page, google);
        assert.equal(ui.get("risk-status").textContent, "Reported Phishing");
        assert.equal(ui.get("provider-context").dataset.kind, "review");
    }
});

test("context appears only for a fresh check and clears on retry, failure and navigation", () => {
    const ui = popup();
    const info = analyzeWebsite(google + "/");
    const session = createVerdictSession((result, current, status, scope, snapshot) =>
        ui.show(result ?? classifyRisk(null), current, status, scope, snapshot, google));
    session.setAddress({ analysis: info, assessment: classifyRisk(info), listStatus: "empty" });
    assert.equal(ui.get("provider-context").hidden, true);
    for (const event of ["pending", "failed", "changed"]) {
        session.onPage("checked", providerPage());
        assert.equal(ui.get("provider-title").textContent, "Google sign-in context");
        session.onPage(event);
        assert.equal(ui.get("provider-context").hidden, true);
        assert.equal(ui.get("provider-detail").textContent, "");
    }
});

test("a direct request leads even with a high address and resets on recheck", () => {
    const ui = popup();
    const base = classifyRisk({ ...local, riskScore: 70 });
    const result = combineAssessment(base, secret, local.hostname);
    ui.show(result, local);
    assert.equal(ui.get("risk-status").textContent, "High Risk");
    assert.match(ui.get("risk-description").textContent, /card PIN/);
    assert.match(ui.get("recommendation").textContent, /Do not share/);
    assert.equal(result.findings[0].source, "url");
    ui.show(base, local);
    assert.equal(ui.get("risk-description").textContent, base.findings[0].message);
});

test("a verified list match stays ahead of direct requests in the popup", () => {
    const ui = popup();
    const base = classifyRisk(local, "match");
    ui.show(combineAssessment(base, secret, local.hostname), local, "match");
    assert.equal(ui.get("risk-status").textContent, "Reported Phishing");
    assert.equal(ui.get("risk-description").textContent, base.description);
    assert.equal(ui.get("recommendation").textContent, base.recommendation);
});
