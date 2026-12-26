import { assessHybrid, examples, lists, paths, prompts } from "./hybridEvidence.js";
import { messages, requests } from "./pageSignals.js";

import { guidance, identity, listText } from "./hybridText.js";
import { parseCase } from "./dashboardCases.js";

const $ = id => document.getElementById(id);
const write = (id, value) => { $(id).textContent = value; };
const ids = ["path", "prompt", "mode"];
let state = parseCase(globalThis.location?.hash) ?? examples[0].slice(1);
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
