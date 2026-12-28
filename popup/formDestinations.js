// Only fixed categories cross from the isolated frame to the popup.
const labels = new Map([
    ["origin", "Same origin"],
    ["host", "Same host, different origin"],
    ["other", "Different host"]
]);

export function validRoutes(routes, forms, pageScheme) {
    if (!Array.isArray(routes) || routes.length !== forms || Object.keys(routes).length !== forms) return false;
    for (const route of routes) {
        if (route === "unknown" || route === "dialog") continue;
        if (!route || typeof route !== "object" || Array.isArray(route) ||
            Object.keys(route).sort().join(",") !== "method,relation,scheme") return false;
        const { relation, scheme, method } = route;
        if (!labels.has(relation) || !["http:", "https:"].includes(scheme) ||
            !["get", "post"].includes(method) || (relation === "origin" && scheme !== pageScheme)) return false;
    }
    return true;
}

// Group identical categories, not necessarily identical addresses.
export function describeRoutes(passwords) {
    if (!passwords?.fields) return null;
    const groups = new Map();
    const notes = new Set();
    let caution = false;
    for (const route of passwords.routes) {
        let label;
        if (route === "dialog") {
            label = "Dialog · No network submission";
        } else if (route === "unknown") {
            label = "Destination unknown";
            notes.add("Check the recipient before entering a password.");
            caution = true;
        } else {
            const { relation, scheme, method } = route;
            label = [labels.get(relation), scheme === "https:" ? "HTTPS" : "HTTP", method.toUpperCase()].join(" · ");
            if (scheme === "http:") {
                notes.add("HTTP could expose a password in transit.");
                caution = true;
            }
            if (method === "get") {
                notes.add("GET can put a named password field in the URL.");
                caution = true;
            }
            if (relation !== "origin") notes.add("Verify that the receiving service is expected.");
        }
        groups.set(label, (groups.get(label) || 0) + 1);
    }
    const lines = Array.from(groups, ([label, n]) => n === 1 ? label : n + " × " + label);
    if (passwords.unowned) lines.push("No form destination for unassociated fields");
    notes.add("Form defaults only. Buttons and scripts can change what happens.");
    return { text: lines.join("\n"), note: [...notes].join(" "), caution };
}
