// Only fixed categories and booleans may cross from the isolated frame.
export function validIndicators(signals, fields) {
    if (!signals || typeof signals !== "object" || Array.isArray(signals) ||
        Object.keys(signals).sort().join(",") !== "code,pin,pressure,recovery") return false;
    const { code, pin, pressure, recovery } = signals;
    if (![true, false, null].includes(code) || typeof pin !== "boolean" ||
        typeof recovery !== "boolean" || !["none", "urgent", "lockout"].includes(pressure)) return false;
    return fields > 0 || (!pin && !recovery && pressure === "none");
}

export function describeIndicators(passwords) {
    if (!passwords?.signals) return null;
    const { code, pin, pressure, recovery } = passwords.signals;
    if (!passwords.fields && code === false) return null;

    const notes = [];
    if (recovery) notes.push("A message asks for a recovery phrase. Keep it private.");
    if (pin) notes.push("A message asks for a card PIN. Do not enter it to sign in.");
    if (pressure === "lockout") notes.push("The page threatens account lockout. Open the service independently.");
    if (pressure === "urgent") notes.push("The message urges immediate action. Pause and verify the site.");
    if (code) notes.push("A field is marked for a one-time code. Confirm you started this sign-in.");
    if (code === null) notes.push("One-time code field check unavailable.");
    if (passwords.claim === "incomplete") notes.push("Some title or heading text could not be checked.");

    let title = "No matching warning phrases";
    if (recovery || pin) title = "Do not share this secret";
    else if (pressure === "lockout") title = "Account lockout threat";
    else if (pressure === "urgent") title = "Urgent wording";
    else if (code) title = "Check the code request";
    else if (notes.length) title = "Indicator check incomplete";
    else notes.push("Only selected English phrases are recognized. This does not establish safety.");

    return { title, detail: notes.join(" "), caution: recovery || pin || pressure !== "none",
        reminder: code !== false || passwords.claim === "incomplete" };
}
