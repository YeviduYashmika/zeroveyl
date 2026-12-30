// Explain the existing warning without changing its severity or engine output.
const transport = new Set(["PAGE_CONNECTION", "PAGE_HTTP_TARGET", "PAGE_GET",
    "HTTP_ACCOUNT_ACTION", "INSECURE_PROTOCOL"]);

export function exposureNotice({ findings, level }) {
    const types = new Set(findings.map(f => f.type));
    const risks = [];
    if (types.has("PAGE_CONNECTION")) risks.push("The page connection could expose a password or code.");
    if (types.has("PAGE_HTTP_TARGET")) risks.push("The default HTTP destination could expose a password in transit.");
    if (types.has("PAGE_GET")) risks.push("GET can put a password in the URL, browser history or logs.");
    if (!risks.length && types.has("HTTP_ACCOUNT_ACTION")) {
        risks.push("This account address uses unencrypted HTTP.");
    }
    if (!risks.length) return null;

    const other = findings.find(f => !transport.has(f.type));
    const only = level === "suspicious" && !other;
    const heading = types.has("PAGE_GET") || types.has("PAGE_HTTP_TARGET")
        ? "Password exposure risk" : "Connection risk";
    return { heading, only, other: level === "suspicious" ? other?.message : null, detail: risks.join(" ") };
}
