# Phase 6.5 · Check page security indicators

Opening Zeroveyl runs the existing address and local list checks. **Check page**
runs a separate, one-time check in the top frame. **Check again** takes a new
snapshot. Closing the popup discards these details.

## What Chrome allows

- Opening the extension grants temporary access to the current tab through
  `activeTab`. The `scripting` permission lets the button run a bundled function
  in Chrome's isolated world on that tab. There are no permanent host grants,
  automatic content scripts or background worker.
- The popup compares the active tab, window and address with the original tab
  before and after the request. The only argument sent to the isolated check is the list of brand keywords.
  It returns the HTML status, loading state, protocol, secure-context flag
  and password field counts with destination categories, a sign-in claim result and indicator flags.
- The check skips subframes. It never reads input names, field values,
  cookies or storage. It makes no network requests. **Check domain age** remains
  a separate action that shares the registrable domain and IP address with a registry.

## Page security indicators

Click **Check page** to run the checks once. When a password field is present,
the title and first heading supply both the brand and wording checks. The popup
receives categories only. It does not receive page text or entered values.

- A small set of complete English phrases covers urgency and account lockout.
  Lockout takes priority over urgency. An example is “Act now or your account
  will be locked.”
- Explicit requests for a card PIN or a recovery phrase take priority over
  pressure. All applicable explanations remain visible. A safety reminder like
  “Never share a card PIN or recovery phrase” does not match a request.
- A separate check looks for the `one-time-code` autocomplete token on text,
  telephone, number or password inputs. A hint prompts the user to check that
  they initiated the sign-in. This is common in legitimate authentication.
  Code-only pages do not enable title or heading inspection.
- This check ignores the page body, field labels and placeholders. It does not
  establish visibility or intent. Disabled controls and controls in hidden
  containers can still match. More than 200 code hint matches or an error
  makes the code check unavailable. The existing password scan limit still applies.

A page may use other wording, languages or controls. No matching phrase does
not prove safety. The indicators stay separate from the address verdict.

## How sign-in claims work

If the check finds at least one standard password input, it looks at the first
`head > title` and first `h1` in the main document. A missing element is allowed.
Each source must be plain text in one node, at most 160 UTF-16 code units long.
Editable elements, nested markup, longer sources and read errors produce
**Brand check incomplete**. With no password field, the identity panel stays
hidden and the check does not access these text sources.

The check recognizes a small set of full English phrases such as
`Sign in to GitHub`, `GitHub | Sign in` and `Log in to your PayPal account`.
A help article or a provider option such as `Sign in with Google` is insufficient.
The first heading may be hidden. This check cannot verify what a visitor sees.

Raw text stays in the document. The popup receives a catalog index and source
category, or a fixed status. The popup uses the active tab hostname and the
existing brand list to check exact domains and dot-separated subdomains.
The comparison covers the page host only. A different service may handle form
submissions. Listed domains are incomplete, and compromised pages may be hosted
on listed domains. No identity result changes the address verdict.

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

## Check eight local indicator cases

With `npm run lab` running, open `http://127.0.0.1:8080/signals`. Select a
case, reopen the extension and choose **Check page**. All inputs are disabled,
unnamed and hidden. No data can be submitted.

| Example | Expected indicator |
| --- | --- |
| Routine | No matching warning phrases |
| Urgency | Urgent wording |
| Lockout | Account lockout threat |
| Code only | Check the code request |
| Card PIN | Do not share this secret |
| Recovery | Do not share this secret |
| Combined | Do not share this secret |
| Safety advice | No matching warning phrases |

The combined case should mention the PIN, the lockout threat and the code
hint. The code-only example should show zero password fields and no sign-in
identity. Click **Check again** and verify that messages do not accumulate.

## Check five local identity cases

With `npm run lab` running, open `http://127.0.0.1:8080/identity`.
Select each example, reopen Zeroveyl and click **Check page**. No credentials
are needed. Where present, the sample password input is hidden, disabled and
outside any form.

| Case | Expected sign-in identity |
| --- | --- |
| Mismatch | GitHub · Domain mismatch |
| Conflict | Conflicting sign-in claims |
| Mention | No recognized sign-in claim |
| Provider | No recognized sign-in claim |
| No password | Identity section hidden |

Loopback is outside the listed brand domains. The tests use simulated hosts
for positive matches, including regional domains and official subdomains.

## Check eight local form scenarios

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
