import { runDashboard, dashboardView, outcomes } from "./dashboardCases.js";
import { lists, paths, prompts } from "./hybridEvidence.js";
import { guidance, identity, listText } from "./hybridText.js";
import { messages, requests } from "./pageSignals.js";

const $ = id => document.getElementById(id);
const write = (id, text) => { $(id).textContent = text; };
const pressed = (el, value) => el.setAttribute("aria-pressed", String(value));
const size = 7;
let rows = [], scope = "all", filter = "all", page = 0;
let running = false;

function part(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    return el;
}

function nameOf({ preset, keys: [path, prompt] }) {
    return preset ?? paths[path][0] + " · " + prompts[prompt][0];
}

function select(row, node) {
    for (const button of $("rows").children) pressed(button, button === node);
    const { report, keys: [path, prompt, mode] } = row;
    const [, url, action, method] = paths[path];
    const [, message, request] = prompts[prompt];
    const [tone, title, advice] = guidance[report?.decision ?? "incomplete"];
    $("detail").hidden = false;
    write("case", nameOf(row));
    $("decision").dataset.tone = tone;
    write("title", title);
    write("advice", advice);
    write("address", report?.address ?? "Unknown");
    write("with-list", report?.withList ?? "Unknown");
    write("from", url);
    write("to", method + " · " + new URL(action, url).href);
    write("claim", "“" + messages[message][1] + "” · " + requests[request]);
    write("evidence", report ? report.findings.join(" ") || "No address findings." : "Address check failed.");
    write("list", lists[mode][0] + " · " + (listText[report?.listStatus] ?? "List check incomplete."));
    write("identity", identity[report?.signals.identity] ?? "Identity unknown.");
    $("open-case")?.setAttribute("href", "hybrid.html#case=" + row.id);
}

function render() {
    const { total, counts, escalated, visible } = dashboardView(rows, scope, filter);
    write("total", total);
    write("changed", escalated);
    for (const [key, count] of Object.entries(counts)) {
        write(key + "-count", count);
        $(key + "-bar").style.width = (100 * count / total) + "%";
    }
    for (const el of document.querySelectorAll("[data-filter]")) pressed(el, el.dataset.filter === filter);
    for (const el of document.querySelectorAll("[data-scope]")) pressed(el, el.dataset.scope === scope);
    const start = page * size;
    const slice = visible.slice(start, start + size);
    write("visible", visible.length);
    $("rows").replaceChildren();
    $("detail").hidden = true;
    $("empty").hidden = !!slice.length;
    $("previous").disabled = page === 0;
    $("next").disabled = start + size >= visible.length;
    write("range", slice.length ? (start + 1) + "–" + (start + slice.length) + " of " + visible.length : "0 cases");
    for (const row of slice) {
        const [path, prompt, mode] = row.keys;
        const button = part("button", "", "row");
        button.type = "button";
        const label = part("span", nameOf(row), "name");
        const subtitle = row.preset ? paths[path][0] + " · " + prompts[prompt][0] + " · " + lists[mode][0] :
            "Demo list · " + lists[mode][0];
        label.appendChild(part("small", subtitle, "sub"));
        const badge = part("span", outcomes[row.outcome], "badge");
        badge.dataset.tone = row.outcome;
        button.append(label, badge);
        button.addEventListener("click", () => {
            select(row, button);
            if (globalThis.matchMedia?.("(max-width: 820px)").matches) {
                $("detail").scrollIntoView({ block: "start" });
            }
        });
        $("rows").appendChild(button);
    }
    if (slice.length) select(slice[0], $("rows").firstElementChild);
}

async function refresh() {
    if (running) return;
    running = true;
    $("rerun").disabled = true;
    $("content").hidden = true;
    $("status").hidden = false;
    write("status", "Checking fictional cases locally…");
    try {
        rows = await runDashboard();
        page = 0;
        render();
        const failed = rows.filter(row => !row.report).length;
        const missing = rows.filter(row => row.keys[2] !== "offline" && row.report?.listStatus === "unavailable").length;
        const warnings = [];
        if (failed) warnings.push(failed + " calculations failed and are counted as incomplete.");
        if (missing) warnings.push(missing + " unexpected list failures. Open the lab in Chrome and run again.");
        write("status", warnings.join(" "));
        $("status").hidden = !warnings.length;
        $("content").hidden = false;
    } catch {
        write("status", "The dashboard could not finish. Rebuild the lab and try again.");
    } finally {
        running = false;
        $("rerun").disabled = false;
    }
}

for (const el of document.querySelectorAll("[data-scope]")) {
    el.addEventListener("click", () => {
        scope = el.dataset.scope;
        filter = "all";
        page = 0;
        render();
    });
}
for (const el of document.querySelectorAll("[data-filter]")) {
    el.addEventListener("click", () => {
        filter = filter === el.dataset.filter ? "all" : el.dataset.filter;
        page = 0;
        render();
    });
}
$("previous").addEventListener("click", () => { page--; render(); });
$("next").addEventListener("click", () => { page++; render(); });
$("rerun").addEventListener("click", refresh);
refresh();
