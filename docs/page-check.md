# Phase 6.3 · Check password form destinations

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
  and password field counts with default destination categories or an availability status.
- The function skips subframes and reads no page text, input names or values,
  cookies or storage. It makes no network requests. **Check domain age** remains
  a separate action that shares the registrable domain and IP address with a registry.

## How the count works

The check looks for standard password inputs in the main HTML or XHTML document.
For each matching input it uses the browser's `input.form` reference to count
distinct owners. A field can belong to a form by ID even if it sits outside
the form. An input without an owner still counts as a password field.

No names, IDs, field values, destination URLs or form objects leave the document.
There is no attempt to type, submit, listen for keystrokes or monitor changes.
A field may belong to a sign-in, registration or password change screen. Its
presence alone says nothing about who runs the site.

Hidden and disabled controls count. Embedded frames, shadow DOM, custom controls
and text fields are outside this check. Zero matches cannot establish safety.
For more than 200 matching inputs the check skips form lookups and displays a
limit message. A failed query or a non-HTML document has its own status.
If the page is still loading or changes its controls, click **Check again**.

## How to read a form destination

The check uses Chrome’s built-in action and method getters once per password
form. This also works when a form contains controls named `action` or `method`.
Chrome resolves relative actions using the document base and uses the current
page for an absent or empty action. The default method is GET.

| Popup label | Meaning |
| --- | --- |
| Same origin | Protocol, hostname and effective port all match. |
| Same host, different origin | The hostname matches but the protocol or port differs. |
| Different host | The hostname differs. This includes subdomains and legitimate single sign-on services. |
| Destination unknown | The action could not be read or parsed, used a non-web scheme or contained URL credentials. |
| Dialog | The default dialog method does not send a network request. |

The check compares hostnames directly. A matching hostname cannot establish
identity. A different hostname alone does not establish phishing. The popup
groups forms by category, protocol and method. A multiplier counts forms with
matching settings even when their full destinations differ.

HTTP can expose data in transit. GET can place named password fields in URLs
that appear in history or logs. A password field may be disabled or unnamed.
These observations describe the form configuration. A submit button can override
the defaults and scripts can change or replace submission entirely. The check
does not follow redirects, execute page code or contact any destination.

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

## Check eight local scenarios

While the server is running, open `http://127.0.0.1:8080/forms/post`. Use the links
on that page. Reopen Zeroveyl and click **Check page** after each change.

| Scenario | Password fields | Expected default destination |
| --- | --- | --- |
| Relative POST | 1 | Same origin · HTTP · POST |
| Different port | 1 | Same host, different origin · HTTP · POST |
| Other host | 1 | Different host · HTTPS · POST |
| Unknown | 1 | Destination unknown |
| Single field | 1 | Same origin · HTTP · GET |
| Search | 0 | The destination panel stays hidden. |
| Shared form | 2 | One same-origin HTTP GET form |
| Mixed | 3 | Two same-origin HTTP GET forms and one unassociated field |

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
