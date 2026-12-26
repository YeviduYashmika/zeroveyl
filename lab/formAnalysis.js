import { compareIdentity } from "./pageIdentity.js";
import { compareRecipient } from "./formRecipient.js";

// One fictional native form. No DOM access, field values or network operations.
// Only fixture URLs under .test are accepted. Never return the raw input.
function fixtureURL(text, base) {
    if (typeof text !== "string" || text.length > 2048 ||
        /[\u0000-\u0020\u007f\\]/.test(text)) return null;
    if (!base && !/^https?:\/\/[^/]/i.test(text)) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^https?:\/\/[^/]/i.test(text)) return null;
    try {
        const url = new URL(text, base);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
            !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+test$/.test(url.hostname)) return null;
        return url;
    } catch {
        return null;
    }
}

export function inspectForm(form) {
    const page = fixtureURL(form?.page);
    const fields = form?.fieldTypes;
    const valid = Array.isArray(fields) && fields.length > 0 && fields.length <= 64 &&
        Array.from(fields).every(type => typeof type === "string" && /^[a-z-]+$/i.test(type));
    const password = valid ? fields.some(type => type.toLowerCase() === "password") : null;
    const method = typeof form?.method === "string" ? form.method.toUpperCase() : "";
    const omitted = form?.method === undefined || form.method === "";
    const submission = omitted ? "GET" : ["GET", "POST"].includes(method) ? method : null;
    // Omitted and empty actions submit to the document. Null means unknown.
    let target = null;
    if (page) {
        target = form.action === undefined || form.action === "" ? page : fixtureURL(form.action, page);
    }
    const warnings = [];
    const gaps = [];
    if (password !== false) {
        if (password === null) gaps.push("FIELDS");
        if (!page) gaps.push("PAGE");
        else if (!target) gaps.push("TARGET");
        if (!submission) gaps.push("METHOD");
        if (password) {
            if (page?.protocol === "http:") warnings.push("HTTP_PAGE");
            if (target?.protocol === "http:") warnings.push("HTTP_TARGET");
            if (submission === "GET") warnings.push("GET_PASSWORD");
        }
    }
    const status = password === false ? "no-password" : warnings.length ? "warning" :
        gaps.length ? "incomplete" : "no-warning";
    const recipient = compareRecipient(page, target, submission, password);
    const identity = compareIdentity(form?.title, form?.heading, page, target, recipient);
    return { status, recipient, identity, password, method: submission, omitted, warnings, gaps,
        pageScheme: page?.protocol ?? null, targetScheme: target?.protocol ?? null };
}
