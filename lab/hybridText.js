// Shared lab wording and outcome categories. Decisions stay in hybridEvidence.js.
export const guidance = {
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
export const identity = {
    aligned: "The page and recipient match the fictional portal.test domain.",
    provider: "This exact HTTPS POST password route matches the fictional provider agreement.",
    "recipient-mismatch": "The recipient is outside portal.test with no agreement for this request.",
    "both-mismatch": "The page and recipient share an origin, but neither matches the Portal Desk claim."
};
export const listText = {
    match: "This address matches the active demo entry exactly.",
    miss: "The full address differs from the demo entry. A miss gives no assurance of safety.",
    expired: "The entry has expired. Its status is unknown.",
    unavailable: "The list could not be checked. Other warnings still apply."
};
