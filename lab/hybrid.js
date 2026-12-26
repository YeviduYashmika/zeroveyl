import { assessHybrid, examples, lists, paths, prompts } from "./hybridEvidence.js";
import { messages, requests } from "./pageSignals.js";

const guidance = {
    listed: ["stop", "Exact demo list match", "Leave the page. Its full address matches the fictional report, even if its content looks ordinary."],
    secret: ["stop", "Do not share this secret", "Portal Desk sign-in has no reason to request a card PIN. Close the page."],
    transport: ["stop", "Password exposure risk", "Do not enter a password here. The form could expose it even on a legitimate site."],
    "code-exposure": ["stop", "Code exposure risk", "Do not use a one-time code on an HTTP page or with a GET form."],
    "page-stop": ["stop", "Stop and verify", "Do not share information here. Use the official app or a trusted bookmark to check the request."],
    "address-stop": ["stop", "Avoid this address", "Strong address warnings remain even when the page looks ordinary."],
    conflict: ["stop", "Conflicting identities", "The host raises a brand warning and the page claims a different service. Use a trusted bookmark."],
    review: ["review", "Pause and verify", "Check the page address, recipient and submission method before sharing information."],
    code: ["review", "Check the code request", "Use a code only for a sign-in you started on the service you intended to use."],
    incomplete: ["unknown", "Assessment incomplete", "A check could not finish. Verify the request independently."],
    routine: ["normal", "No extra warning", "These checks found no reason to escalate. Verify the service before sharing information."]
};
const identity = {
    aligned: "The page and recipient match the fictional portal.test domain.",
    provider: "This exact HTTPS POST password route matches the fictional provider agreement.",
    "recipient-mismatch": "The recipient is outside portal.test with no agreement for this request.",
    "both-mismatch": "The page and recipient share an origin, but neither matches the Portal Desk claim."
};
const listText = {
    match: "This address matches the active demo entry exactly.",
    miss: "The full address differs from the demo entry. A miss gives no assurance of safety.",
    expired: "The entry has expired. Its status is unknown.",
    unavailable: "The list could not be checked. Other warnings still apply."
};
const $ = id => document.getElementById(id);
const write = (id, value) => { $(id).textContent = value; };
const ids = ["path", "prompt", "mode"];
let state = examples[0].slice(1);
let generation = 0;

function button(group, label, choose) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click", () => { choose(); render(); });
    $(group).appendChild(node);
    return node;
}

const presets = examples.map(([label, ...keys]) =>
    button("examples", label, () => { state = [...keys]; }));
const controls = [paths, prompts, lists].map((table, i) =>
    Object.entries(table).map(([key, [label]]) => ({
        key, node: button(ids[i], label, () => { state[i] = key; })
    })));

function show(key) {
    const [tone, title, advice] = guidance[key];
    $("decision").setAttribute("data-tone", tone);
    write("title", title);
    write("advice", advice);
}

async function render() {
    const ticket = ++generation;
    const [path, prompt, mode] = state;
    const [, page, action, method] = paths[path];
    const [, message, request] = prompts[prompt];
    const preset = examples.findIndex(row => state.every((v, i) => v === row[i + 1]));
    presets.forEach((node, i) => node.setAttribute("aria-pressed", String(i === preset)));
    controls.forEach((group, i) => group.forEach(({ key, node }) =>
        node.setAttribute("aria-pressed", String(key === state[i]))));
    $("report").setAttribute("aria-busy", "true");
    write("case", examples[preset]?.[0] ?? "Custom scenario");
    write("page", page);
    write("target", method + " · " + new URL(action, page).href);
    write("entry", lists[mode][1] ?? "Unavailable");
    write("sample", "“" + messages[message][1] + "” · " + requests[request]);
    for (const id of ["address", "with-list", "domain", "list", "identity", "request", "advice"]) write(id, "—");
    $("decision").setAttribute("data-tone", "unknown");
    write("title", "Checking…");
    try {
        const report = await assessHybrid(path, prompt, mode);
        // A slower lookup from an earlier click must never replace the current result.
        if (ticket !== generation) return;
        write("address", report.address);
        write("with-list", report.withList);
        write("domain", report.domain + " · " + (report.findings.join(" ") || "No address findings."));
        write("list", listText[report.listStatus] ?? "List check incomplete.");
        write("identity", identity[report.signals.identity] ?? "Identity unknown.");
        const pressure = { neutral: "No pressure cue.", urgent: "The page urges immediate action.",
            lockout: "The page threatens to lock the account." }[report.signals.pressure];
        const delivery = page.startsWith("http:") ? "HTTP lets someone on the network alter the page." :
            method === "GET" ? "GET can place submitted data in the URL." : "HTTPS POST protects the connection only.";
        write("request", requests[request] + " · " + pressure + " " + delivery);
        show(report.decision);
    } catch {
        if (ticket === generation) show("incomplete");
    } finally {
        if (ticket === generation) $("report").setAttribute("aria-busy", "false");
    }
}
render();
