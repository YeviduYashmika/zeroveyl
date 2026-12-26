import { inspectForm } from "./formAnalysis.js";

// Closed fictional examples. A request is a category, never an entered value.
export const messages = {
    routine: ["Routine", "Sign in to see your dashboard."],
    expiry: ["Code expiry", "Your sign-in code expires in five minutes."],
    urgency: ["Urgency", "Act now to continue."],
    threat: ["Account threat", "Act now or your account will be locked."],
    advice: ["Safety advice", "Never share a card PIN or recovery phrase."]
};

export const requests = {
    email: "Email address",
    password: "Password",
    code: "One-time code",
    pin: "Card PIN",
    recovery: "Recovery phrase"
};

export const routes = {
    local: ["Same site", "portal.test", "/session"],
    copy: ["Misleading page", "portal.test.access.test", "/session"],
    outside: ["External site", "portal.test", "https://access.test/session"],
    partner: ["Partner", "portal.test", "https://id.partner.test/session"]
};

export const scenarios = [
    ["Routine sign-in", "routine", "password", "local"],
    ["Expiring code", "expiry", "code", "local"],
    ["Urgent message", "urgency", "email", "local"],
    ["Account threat", "threat", "password", "local"],
    ["PIN request", "routine", "pin", "local"],
    ["Recovery phrase", "routine", "recovery", "local"],
    ["Misleading page", "routine", "password", "copy"],
    ["External code", "expiry", "code", "outside"],
    ["Combined risks", "threat", "pin", "outside"],
    ["Safety advice", "advice", "email", "local"]
];

// Time pressure and a lockout in the same message count as one clue.
// Expiry statements and educational mentions are neutral in these fixtures.
export function pressureOf(text) {
    if (typeof text !== "string" || text.length > 160) return "unknown";
    const line = text.trim().toLowerCase().replace(/\s+/g, " ");
    if (/^act now or your account will be locked[.!]?$/.test(line)) return "lockout";
    if (/^act now to continue[.!]?$/.test(line)) return "urgent";
    if ([messages.routine, messages.advice, messages.expiry].some(([, s]) => line === s.toLowerCase())) {
        return "neutral";
    }
    return "unknown";
}

function category(table, key) {
    return typeof key === "string" && Object.hasOwn(table, key);
}

export function assessSignals(message, request, route) {
    if (!category(messages, message) || !category(requests, request) || !category(routes, route)) {
        return { result: "incomplete" };
    }
    const [, host, action] = routes[route];
    const form = inspectForm({
        page: "https://" + host + "/login", action, method: "POST",
        title: "Portal Desk | Sign in", heading: "Sign in to Portal Desk",
        fieldTypes: request === "password" ? ["email", "password"] : ["text"]
    });
    // Phase 5.3 already includes the Phase 5.2 provider agreement.
    // Don't count a domain mismatch a second time as an external recipient.
    return interpretSignals(message, request, form.identity.status);
}

// Both labs derive this status from the same simulated form, including its actual method.
export function interpretSignals(message, request, identity) {
    if (!category(messages, message) || !category(requests, request)) return { result: "incomplete" };
    const pressure = pressureOf(messages[message][1]);
    const unexpected = ["page-mismatch", "both-mismatch", "recipient-mismatch"].includes(identity);
    const sensitive = request === "password" || request === "code";
    const pressured = pressure === "urgent" || pressure === "lockout";
    let result = "routine";
    if (request === "pin" || request === "recovery") result = "secret";
    else if (unexpected && (sensitive || pressured)) result = "stop";
    else if (sensitive && pressure === "lockout") result = "stop";
    else if (pressure === "unknown" || (!unexpected && !["aligned", "provider"].includes(identity))) result = "incomplete";
    else if (unexpected || pressured) result = "review";
    else if (request === "code") result = "code";
    return { result, pressure, request, identity };
}
