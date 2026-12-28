# Phase 6.2 · Check the active page and password fields

Opening Zeroveyl runs the existing address and local list checks. **Check page**
runs a separate, one-time check in the top frame. **Check again** takes a new
snapshot. Closing the popup discards these details.

## What Chrome allows

- Opening the extension grants temporary access to the current tab through
  `activeTab`. The `scripting` permission lets the button run a bundled function
  in Chrome's isolated world on that tab. There are no permanent host grants,
  automatic content scripts or background worker.
- The popup compares the active tab, window and address with the original tab
  before and after the request. The function receives no address or form data.
  It returns the HTML status, loading state, protocol, secure-context flag
  and aggregate password field counts or an availability status.
- The function skips subframes and reads no page text, input names or values,
  cookies or storage. It makes no network requests. **Check domain age** remains
  a separate action that shares the registrable domain and IP address with a registry.

## How the count works

The check looks for standard password inputs in the main HTML or XHTML document.
For each matching input it uses the browser's `input.form` reference to count
distinct owners. A field can belong to a form by ID even if it sits outside
the form. An input without an owner still counts as a password field.

No names, IDs, values, submission destinations or form objects leave the document.
There is no attempt to type, submit, listen for keystrokes or monitor changes.
A field may belong to a sign-in, registration or password change screen. Its
presence alone says nothing about who runs the site.

Hidden and disabled controls count. Embedded frames, shadow DOM, custom controls
and text fields are outside this check. Zero matches cannot establish safety.
For more than 200 matching inputs the check skips form lookups and displays a
limit message. A failed query or a non-HTML document has its own status.
If the page is still loading or changes its controls, click **Check again**.

## Try it locally

1. Run `npm run build`. Open `chrome://extensions` and enable Developer mode.
   Load the unpacked `dist` folder or reload the existing build.
2. Run `npm run lab` and open `http://127.0.0.1:8080/` in Chrome.
3. Wait for the page to load. Open Zeroveyl, note the URL verdict and find
   **Ready to check**. Click **Check page**. Expect **HTML page · HTTP · Loaded**.
   Chrome can treat loopback as a secure context even though HTTP is unencrypted.
4. Click **Check again**. The URL verdict and recommendation should stay the same.
   Close and reopen the popup to see **Ready to check** again.
5. On a loaded HTTPS web page, expect **HTML page · HTTPS · Loaded** for HTML.
   On `chrome://settings`, expect **Page check unavailable** if Chrome allows
   the popup to open.

## Check four local scenarios

While the server is running, open `http://127.0.0.1:8080/forms`. Use the links
on that page. Reopen Zeroveyl and click **Check page** after each change.

| Scenario | Expected count |
| --- | --- |
| Single field | 1 password field · 1 form |
| Search | 0 password fields |
| Shared form | 2 password fields · 1 form |
| Mixed | 3 password fields · 2 forms · 1 without a form |

The examples use disabled, unnamed inputs in a hidden, inert container.
The page forbids form submission. The local URL can still trigger warnings
about HTTP, its IP address and port. No credentials are needed. Stop the server with Ctrl+C.

## Limits

Chrome can deny access to protected pages. Browser pages, file URLs, the Chrome
Web Store and addresses containing credentials are excluded. An observed navigation,
reload or tab change invalidates the details. Reopen the popup for a fresh check.
After three seconds the popup ignores late results. This timeout cannot cancel a
request already sent to Chrome.

A snapshot can go out of date. Neither HTTPS nor a secure context proves that a
page is genuine. The check does not alter phishing scores or run the fictional
lab rules on a website. Automated tests simulate Chrome APIs. Verify the unpacked
build in Chrome as well.
