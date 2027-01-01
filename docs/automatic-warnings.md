# Automatic login warnings

This feature starts off. Open Zeroveyl → Settings → Enable automatic warnings.
Chrome requests access to all HTTP and HTTPS sites. This broad grant lets
the extension read and change those pages. Declining leaves manual checks
available. A dynamic isolated script runs in the top document only after
opt-in. Registration and access persist across sessions. Reload existing
tabs after enabling. Turn off and remove access in Settings to unregister,
notify open tabs and revoke the web grant. Reload affected tabs if needed,
especially after an extension update. Review site access in Chrome if an
operation fails.

On visible pages the script checks at document end and on relevant changes,
including dynamically added forms. It groups updates over 200 ms. The local
worker uses the browser-provided sender address, the same validated snapshot
as manual checks, and the current imported list. It never calls RDAP. During
a page session the script keeps its last check and dismissal in memory.
No password values, keystrokes, browsing history or screenshots are recorded.

- Suspicious shows a banner with a password field or one-time code hint.
- High Risk and Reported Phishing show a dialog even without a login field.
- Low Risk and Unknown stay silent. Silence cannot establish safety.
- View details shows the evidence. Leave website replaces the current tab
  location with a blank page. Continue anyway dismisses the current warning.
  Escape dismisses a dialog. A changed result or reload may warn again.

These are advisory warnings. They do not intercept typing, submission or
autofill. A site can imitate, cover or remove an in-page warning. Open the
toolbar popup independently to verify. The inspector excludes subframes,
shadow trees and restricted browser pages. Loading, list lookup, unavailable
permissions or fast navigation may delay or prevent warnings. A list refresh
alone does not rescan an unchanged open page. Reload it for a fresh check.

## Local verification

Run `npm run lab`. Open /forms/post before enabling and confirm no overlay.
After enabling, reload it for a Suspicious banner. Try /signals/pin for a
High Risk dialog and /forms/search for a non-password control. Check both
dismissal and leaving, then disable and reload. Never use real credentials.

## Phase 9.2 · Changing forms

Visit `http://127.0.0.1:8080/live` with the lab running. This simulation
uses a disabled field and a fixed script to change the page. The monitor
ignores unrelated text updates. It checks the current address and snapshot
again before displaying a delayed reply. An unchanged result stays dismissed.
A completed check with no password field, code hint or warning clears that
dismissal. Showing a login again can then warn on the same URL. Wait between
actions because changes within the 200 ms window can be combined. No field
values, typed text or extra browser permissions are needed.

### Warning controls

Suspicious shows a compact banner without moving keyboard focus. High Risk opens
a modal focused on its heading. Press Tab and Enter to expand View details.
The count includes the main finding when it also appears in the list.
Escape dismisses the modal like Continue anyway. Leave website replaces the
current page with a blank document. An in-page warning can be hidden or imitated
by the page. Open the extension from Chrome's toolbar to confirm a warning.
