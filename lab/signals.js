import { assessSignals, messages, requests, routes, scenarios } from "./pageSignals.js";

const outcomes = {
    routine: ["No extra warning", "Check the site’s identity before sharing data. These limited checks cannot establish safety."],
    code: ["Check the code request", "Use a code only for a sign-in you started, on the service you intended to use."],
    review: ["Pause and verify", "Open the service from a trusted bookmark and check the request there."],
    stop: ["Stop and verify", "Leave this page. Use the official app or a known address to check your account before sharing anything."],
    secret: ["Do not share this secret", "A Portal Desk sign-in should never need this information. Close the page and use an independently verified support channel."],
    incomplete: ["Assessment incomplete", "The lab cannot evaluate these settings. Check the request independently."]
};
const explanations = {
    neutral: "No account pressure detected in this example.",
    urgent: "The message pushes you to act quickly. Urgency alone does not establish phishing.",
    lockout: "The message uses a lockout threat to rush a decision.",
    email: "An email address is a common account identifier. It is still personal data.",
    password: "A password is common at sign-in. Where it goes matters.",
    code: "A one-time code can authorize access. A countdown alone is common.",
    pin: "A card PIN is unrelated to this account sign-in.",
    recovery: "A recovery phrase can grant control of a wallet. It has no role in this sign-in.",
    aligned: "Both domains match the fictional Portal Desk record.",
    provider: "This exact password route matches the fictional Portal Desk agreement.",
    "recipient-mismatch": "The recipient is outside the brand’s domain and this request has no matching agreement.",
    "both-mismatch": "Both addresses belong to access.test even though the page claims Portal Desk."
};
const $ = id => document.getElementById(id);
const tables = [messages, requests, routes];
const groupIds = ["message", "request", "route"];
let state = scenarios[0].slice(1);

function addButton(parent, label, choose) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => { choose(); render(); });
    $(parent).appendChild(button);
    return button;
}

const presets = scenarios.map(([label, ...settings]) =>
    addButton("presets", label, () => { state = [...settings]; }));
const controls = tables.map((table, index) => Object.entries(table).map(([key, item]) => ({
    key, node: addButton(groupIds[index], Array.isArray(item) ? item[0] : item, () => { state[index] = key; })
})));

function render() {
    const [message, request, route] = state;
    const choice = scenarios.findIndex(row => state.every((key, i) => key === row[i + 1]));
    presets.forEach((node, i) => node.setAttribute("aria-pressed", String(choice === i)));
    controls.forEach((items, i) => items.forEach(({ node, key }) =>
        node.setAttribute("aria-pressed", String(state[i] === key))));
    const report = assessSignals(message, request, route);
    $("case").textContent = scenarios[choice]?.[0] ?? "Custom scenario";
    $("sample").textContent = messages[message][1];
    const [, host, action] = routes[route];
    $("host").textContent = host;
    $("target").textContent = new URL(action, "https://" + host).hostname;
    $("result").setAttribute("data-level", report.result);
    const [title, advice] = outcomes[report.result];
    $("title").textContent = title;
    $("advice").textContent = advice;
    for (const key of ["pressure", "request", "identity"]) {
        const item = report[key];
        const row = $("reason-" + key);
        row.textContent = explanations[item] ?? "Insufficient information.";
        row.setAttribute("data-flag", String(["urgent", "lockout", "pin", "recovery",
            "recipient-mismatch", "both-mismatch"].includes(item)));
    }
}

render();
