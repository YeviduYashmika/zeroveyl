import { inspectForm } from "./formAnalysis.js";

const presets = [
    ["HTTPS sign-in", "https", "relative", "post", "password"],
    ["HTTP destination", "https", "http", "post", "password"],
    ["HTTP page", "http", "https", "post", "password"],
    ["GET submission", "https", "relative", "get", "password"],
    ["Missing method", "https", "same", "default", "password"],
    ["Combined risks", "http", "http", "get", "password"],
    ["Search form", "https", "relative", "get", "search"],
    ["Unknown destination", "https", "unknown", "post", "password"]
];

const groups = [
    ["page", { https: "HTTPS", http: "HTTP" }],
    ["target", { relative: "Relative path", same: "Same page", https: "HTTPS", http: "HTTP", unknown: "Unknown" }],
    ["method", { post: "POST", get: "GET", default: "Omitted" }],
    ["fields", { password: "Password", search: "Search only" }]
];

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
let state = presets[0].slice(1);

function button(parent, text, click) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.addEventListener("click", click);
    byId(parent).appendChild(node);
    return node;
}

const examples = presets.map(([label, ...values]) => button("examples", label, () => {
    state = [...values];
    render();
}));
const choices = groups.map(([id, options], i) => Object.entries(options).map(([key, label]) => {
    const node = button(id, label, () => {
        state[i] = key;
        render();
    });
    return { key, node };
}));

function render() {
    const [scheme, target, method, fields] = state;
    const password = fields === "password";
    const path = password ? "/session" : "/results";
    const page = scheme + "://portal.test/" + (password ? "login" : "search");
    const action = { same: "", relative: path, unknown: null,
        https: "https://portal.test" + path, http: "http://portal.test" + path }[target];
    const report = inspectForm({
        page, action, method: method === "default" ? undefined : method,
        fieldTypes: password ? ["email", "password"] : ["search"]
    });
    const selected = presets.findIndex(preset => state.every((key, i) => preset[i + 1] === key));
    examples.forEach((node, i) => node.setAttribute("aria-pressed", String(i === selected)));
    choices.forEach((options, i) => options.forEach(({ key, node }) => {
        node.setAttribute("aria-pressed", String(key === state[i]));
    }));
    byId("case-name").textContent = presets[selected]?.[0] ?? "Custom scenario";
    byId("source").textContent = page;
    byId("destination").textContent = action === null ? "Unknown" : new URL(action, page).href;
    byId("verb").textContent = report.omitted ? "GET (default)" : report.method;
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
