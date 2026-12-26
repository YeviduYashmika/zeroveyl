import { extractDomainInfo } from "../utils/domainUtils.js";
import { inspectForm } from "./formAnalysis.js";

const recipientCases = [
    ["Sign-in subdomain", "https", "subdomain", "post", "password"],
    ["Different port", "https", "port", "post", "password"],
    ["Expected provider", "https", "provider", "post", "password"],
    ["External site", "https", "external", "post", "password"],
    ["Misleading host", "https", "embedded", "post", "password"],
    ["External HTTP", "https", "externalHttp", "post", "password"]
];

const transportCases = [
    ["HTTPS sign-in", "https", "relative", "post", "password"],
    ["HTTP destination", "https", "http", "post", "password"],
    ["HTTP page", "http", "https", "post", "password"],
    ["GET submission", "https", "relative", "get", "password"],
    ["Missing method", "https", "same", "default", "password"],
    ["Combined risks", "http", "http", "get", "password"],
    ["Search form", "https", "relative", "get", "search"],
    ["Unknown destination", "https", "unknown", "post", "password"]
];

const identityCases = [
    ["Matching brand", "https", "relative", "post", "password", "portal", "portal"],
    ["Wrong page", "https", "https", "post", "password", "portal", "access"],
    ["Misleading page", "https", "relative", "post", "password", "portal", "embedded"],
    ["Wrong recipient", "https", "external", "post", "password", "portal", "portal"],
    ["Brand + provider", "https", "provider", "post", "password", "portal", "portal"],
    ["Conflicting claims", "https", "relative", "post", "password", "mixed", "portal"],
    ["Mention only", "https", "relative", "post", "password", "article", "access"],
    ["Second brand", "https", "relative", "post", "password", "cedar", "cedar"]
];
const pageTexts = {
    neutral: ["Generic", "Account", "Sign in"],
    portal: ["Portal Desk", "Portal Desk | Sign in", "Sign in to Portal Desk"],
    cedar: ["Cedar Mail", "Cedar Mail | Sign in", "Sign in to Cedar Mail"],
    mixed: ["Conflicting", "Portal Desk | Sign in", "Sign in to Cedar Mail"],
    article: ["Help article", "How to use Portal Desk", "Help with Portal Desk"]
};
const hosts = {
    portal: "portal.test", cedar: "cedar.test", access: "access.test", embedded: "portal.test.access.test"
};
const presets = [
    ...identityCases,
    ...[...recipientCases, ...transportCases].map(row => [...row, "neutral", "portal"])
];
const destinations = {
    subdomain: ["Portal subdomain", "https://id.portal.test"],
    port: ["Portal :8443", "https://portal.test:8443"],
    provider: ["Provider", "https://id.partner.test"],
    external: ["Access HTTPS", "https://access.test"],
    embedded: ["Embedded name", "https://portal.test.access.test"],
    externalHttp: ["Access HTTP", "http://access.test"]
};

const groups = [
    ["page", { https: "HTTPS", http: "HTTP" }],
    ["target", { relative: "Relative path", same: "Same page", https: "Portal HTTPS", http: "Portal HTTP", unknown: "Unknown",
        ...Object.fromEntries(Object.entries(destinations).map(([key, [label]]) => [key, label])) }],
    ["method", { post: "POST", get: "GET", default: "Omitted" }],
    ["fields", { password: "Password", search: "Search only" }],
    ["claim", Object.fromEntries(Object.entries(pageTexts).map(([id, [label]]) => [id, label]))],
    ["host", hosts]
];

const identityMessages = {
    aligned: ["Domains match the claim", "Both domains match this fictional brand’s record. A match alone cannot prove who controls the page."],
    "page-mismatch": ["Page domain mismatch", "This page is outside the claimed brand’s recorded domain. Verify the page even if the recipient looks familiar."],
    "both-mismatch": ["Page and recipient mismatch", "Neither domain matches the claimed brand. A form can submit to its own site and still misrepresent another service."],
    "recipient-mismatch": ["Recipient mismatch", "The page domain matches the claim. Check why the form would send data outside the brand’s recorded domain."],
    provider: ["Expected provider for this brand", "This precise route is part of the Portal Desk exercise. Changing the method or brand removes this match."],
    conflict: ["Conflicting claims", "The title and heading name different services. Check which service you intended to use."],
    "no-claim": ["No recognized sign-in claim", "Generic text or a passing mention is insufficient to identify a sign-in service."],
    incomplete: ["Identity check incomplete", "The page or recipient could not be compared. Check the missing destination before continuing."]
};

const recipients = {
    "same-origin": ["Same origin", "The scheme, hostname and port match. This alone cannot confirm the site’s identity."],
    "same-host": ["Same host, different origin", "The scheme or port changes. A different service may receive the data."],
    "same-domain": ["Different host, same domain", "Both hosts share a registrable domain. Check that the other host is intended to receive the data."],
    "expected-external": ["Expected external provider", "This exact HTTPS POST route matches a fictional agreement in the lab. Real sign-in services require independent verification."],
    external: ["Review the external recipient", "This destination is on another domain and has no matching agreement here. Verify the recipient before sharing data."],
    "embedded-domain": ["Misleading destination", "The page domain appears inside a subdomain of another site. Check the actual receiving domain before sharing data."],
    unknown: ["Unknown recipient", "There is too little information to compare the page and destination."]
};

const messages = {
    HTTP_PAGE: "The page loads over HTTP. Someone on the network could change the form before you use it.",
    HTTP_TARGET: "The form targets HTTP. If submitted as specified, the password could travel without encryption.",
    GET_PASSWORD: "GET can put a named password field in the URL, where it may appear in history and logs.",
    TARGET: "The submission destination is unknown. Its connection cannot be checked.",
    PAGE: "The page address is unavailable.",
    METHOD: "The submission method is unsupported.",
    FIELDS: "Field information is incomplete."
};
const outcomes = {
    warning: ["Password exposure risk", "Do not enter a password in these conditions."],
    "no-warning": ["No transport warning", "The page and destination use HTTPS and the form uses POST. Verify the site’s identity before signing in."],
    "no-password": ["No password field", "The password checks do not apply to this form. Other data could still be sensitive."],
    incomplete: ["Incomplete assessment", "Check the missing details before entering a password."]
};
const byId = id => document.getElementById(id);
let state = identityCases[0].slice(1);

function button(parent, text, click) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.addEventListener("click", click);
    byId(parent).appendChild(node);
    return node;
}

const examples = presets.map(([label, ...values], i) => {
    const parent = i < identityCases.length ? "identities" :
        i < identityCases.length + recipientCases.length ? "recipients" : "examples";
    return button(parent, label, () => {
        state = [...values];
        render();
    });
});
const choices = groups.map(([id, options], i) => Object.entries(options).map(([key, label]) => {
    const node = button(id, label, () => {
        state[i] = key;
        render();
    });
    return { key, node };
}));

function render() {
    const [scheme, target, method, fields, textKey, host] = state;
    const [, titleText, headingText] = pageTexts[textKey];
    const password = fields === "password";
    const path = password ? "/session" : "/results";
    const page = scheme + "://" + hosts[host] + "/" + (password ? "login" : "search");
    const action = destinations[target] ? destinations[target][1] + path : { same: "", relative: path, unknown: null,
        https: "https://portal.test" + path, http: "http://portal.test" + path }[target];
    const report = inspectForm({
        page, action, title: titleText, heading: headingText, method: method === "default" ? undefined : method,
        fieldTypes: password ? ["email", "password"] : ["search"]
    });
    const selected = presets.findIndex(preset => state.every((key, i) => preset[i + 1] === key));
    examples.forEach((node, i) => node.setAttribute("aria-pressed", String(i === selected)));
    choices.forEach((options, i) => options.forEach(({ key, node }) => {
        node.setAttribute("aria-pressed", String(key === state[i]));
    }));
    byId("case-name").textContent = presets[selected]?.[0] ?? "Custom scenario";
    byId("sample-title").textContent = titleText;
    byId("sample-heading").textContent = headingText;
    byId("source").textContent = page;
    const identity = report.identity;
    const [summary, detail] = identityMessages[identity.status];
    byId("identity").setAttribute("data-identity", identity.status);
    byId("identity-title").textContent = summary;
    byId("identity-detail").textContent = detail;
    byId("brand-record").textContent = identity.brand
        ? identity.brand + " · " + identity.expectedDomain : "No single brand identified";
    byId("page-domain").textContent = extractDomainInfo(page).registrableDomain;
    const destination = action === null ? null : new URL(action, page).href;
    byId("destination").textContent = destination ?? "Unknown";
    // Only display the fixed fictional choices. Analysis results contain categories.
    const receivingDomain = destination && extractDomainInfo(destination)?.registrableDomain;
    byId("target-domain").textContent = receivingDomain ?? "Unknown";
    byId("domains").textContent = "Receiving domain · " + (receivingDomain ?? "Unknown");
    byId("verb").textContent = report.omitted ? "GET (default)" : report.method;
    const [recipientTitle, explanation] = recipients[report.recipient];
    byId("recipient").setAttribute("data-relation", report.recipient);
    byId("recipient-title").textContent = report.recipient === "expected-external" &&
        identity.status !== "provider" && identity.status !== "no-claim"
        ? "Portal Desk route only" : recipientTitle;
    byId("explanation").textContent = explanation;
    const [title, advice] = outcomes[report.status];
    byId("outcome").setAttribute("data-status", report.status);
    byId("heading").textContent = title;
    byId("advice").textContent = advice;
    const list = byId("findings");
    list.replaceChildren();
    for (const key of [...report.warnings, ...report.gaps]) {
        const li = document.createElement("li");
        li.textContent = messages[key];
        list.appendChild(li);
    }
}

render();
