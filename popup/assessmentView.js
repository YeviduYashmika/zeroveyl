import { providerContext } from "./providerContext.js";
import { exposureNotice } from "./exposureNotice.js";
import { listMessages } from "../intel/phishtank.js";

const symbols = {
    low: "M8 12l3 3 5-6",
    suspicious: "M12 7v6 M12 17h.01",
    high: "M9 9l6 6 M15 9l-6 6",
    unknown: "M12 8v4 M12 16h.01"
};

const sources = new Map([
    ["url", "URL"], ["domain", "Domain"], ["page", "Page"],
    ["intelligence", "List"], ["registration", "Age"]
]);

// Keep the assessment's order, particularly exact list matches and age warnings.
function renderFindings(doc, assessment) {
    const list = doc.getElementById("security-findings");
    const count = doc.getElementById("finding-count");
    const summary = doc.getElementById("finding-summary");
    const { findings, level } = assessment;
    list.replaceChildren();
    count.hidden = findings.length === 0;
    count.textContent = findings.length ? String(findings.length) : "";
    if (!findings.length) {
        summary.textContent = level === "unknown" ? "Assessment incomplete" : "No findings from completed checks";
        const item = doc.createElement("li");
        item.textContent = level === "unknown" ? "No further evidence is available." :
            "These checks can miss phishing. Verify the domain before sharing sensitive information.";
        list.appendChild(item);
        return;
    }

    const groups = new Map();
    for (const finding of findings) {
        const name = sources.get(finding.source) ?? "Other";
        groups.set(name, (groups.get(name) ?? 0) + 1);
        const item = doc.createElement("li");
        const label = doc.createElement("span");
        label.className = "source";
        label.dataset.severity = finding.severity;
        label.textContent = name;
        const message = doc.createElement("span");
        message.textContent = finding.message;
        item.append(label, message);
        list.appendChild(item);
    }
    summary.textContent = Array.from(groups, ([name, n]) => name + " " + n).join(" · ");
}

function renderDomain(doc, analysis) {
    const panel = doc.getElementById("domain-panel");
    const domain = analysis?.domainInfo?.registrableDomain;
    panel.hidden = !domain;
    doc.getElementById("registrable-domain").textContent = domain ?? "";
    const brand = domain && analysis.findings.find(f => f.source === "domain" && f.brand);
    doc.getElementById("brand-details").hidden = !brand;
    doc.getElementById("suspected-brand").textContent = brand?.brand ?? "";
    const domains = doc.getElementById("official-domains");
    domains.replaceChildren();
    for (const name of brand?.officialDomains ?? []) {
        const item = doc.createElement("li");
        item.textContent = name;
        domains.appendChild(item);
    }
    if (!domain) {
        panel.open = false;
        doc.getElementById("check-age").hidden = true;
        doc.getElementById("age-info").textContent = "";
    }
}

// Render local strings only. Do not accept page markup, scores or full URLs.
export function renderAssessment(doc, assessment, hostname, analysis = null,
    listStatus = "skipped", scope = "Address checks", snapshot = null, origin = null) {
    const el = id => doc.getElementById(id);
    const { level, verdict, description, recommendation, findings } = assessment;
    el("verdict-panel").className = "verdict-panel " + level;
    const context = providerContext(origin, snapshot, assessment);
    el("provider-context").hidden = !context;
    el("provider-context").dataset.kind = context?.kind ?? "";
    el("provider-title").textContent = context?.title ?? "";
    el("provider-detail").textContent = context?.detail ?? "";
    const notice = exposureNotice(assessment);
    el("risk-status").textContent = notice?.only ? notice.heading : verdict;
    const detail = el("exposure-notice");
    detail.hidden = !notice;
    detail.textContent = !notice ? "" : notice.only ?
        "This warning concerns how data could be exposed. It does not establish phishing." :
        notice.heading + ". " + notice.detail;
    el("website-domain").textContent = hostname;
    el("risk-scope").textContent = scope;
    el("risk-symbol").setAttribute("d", symbols[level] ?? symbols.unknown);
    el("recommendation").textContent = recommendation;

    // Lead with the specific reason when an address alert has only a generic description.
    const addressAlert = !assessment.directWarning && (level === "suspicious" || level === "high") &&
        ["url", "domain"].includes(findings[0]?.source);
    const primary = addressAlert ? findings[0].message : description;
    el("risk-description").textContent = notice?.only ? notice.detail : notice?.other ?? primary;
    el("list-status").textContent = listMessages[listStatus];
    el("list-status").dataset.warning = String(["match", "unavailable", "expired"].includes(listStatus));
    renderDomain(doc, analysis);
    renderFindings(doc, assessment);
}
