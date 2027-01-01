# Understand the popup

Opening Zeroveyl runs the existing address and local list checks. **Check page**
runs a separate, one-time check in the top frame. **Check again** takes a new
snapshot. Closing the popup discards these details.

## Phase 8.3 · Direct requests for secrets

On password pages, the existing short title and first heading checks recognize
additional English requests for debit or credit card PINs and 12- or 24-word
seed or recovery phrases. A bare PIN, recovery code or one-time code does
not qualify. The checks use full phrases and keep the existing 160-character
limit. No field values or new page sources are read.

Run `node --test tests/secretRequests.test.js` for focused regression tests.
With `npm run lab`, check `/signals/debit` and `/signals/seed` for High Risk.
The `/signals/prevention` example should have no secret warning. Local HTTP
address rules can still warn. These examples test wording only. They cannot
distinguish the intent of pages with identical observed signals.

## Phase 8.2 · Warning priority

An exact phishing list match stays first. Otherwise a request for a card PIN
or recovery phrase takes priority over a lockout threat, followed by an
existing High Risk address warning. This changes the headline and advice
without changing the URL score or reordering the supporting evidence.
A fresh complete check can clear a previous page warning.

When a lookalike and external form trigger escalation, the explanation
distinguishes an HTTP destination from a GET submission. Only a route
targeting another hostname can supply that specific evidence. The correlation
report still compares the current rules with the frozen 7.5 results.

## Phase 8.1 · Combined warnings

A possible brand typo alongside a password form targeting another hostname
remains **Suspicious** on its own. High Risk requires additional evidence
such as a sign-in mismatch, conflicting claims, recognized urgency, an
insecure page or an external password route using HTTP or GET.
A separate same-host form cannot supply that route evidence. A different host alone can be legitimate, including
a sign-in provider or subdomain. This rule cannot establish who controls it.
The popup also explains which clue strengthened a sign-in identity warning.
No new permissions, network requests or field values are needed.

## Phase 7.3 · Sign-in provider context

After a fresh, complete Low Risk check, the popup can show a neutral explanation
when a recognized sign-in claim agrees with one of these exact HTTPS origins.

| Service | Page hostname |
| --- | --- |
| Google | accounts.google.com |
| Microsoft | login.microsoftonline.com or login.live.com |
| Apple | appleid.apple.com |
| GitHub | github.com |

These are example origin mappings, not a directory of verified login routes.
Only the default HTTPS port qualifies. The page must have one password form
using same-origin HTTPS POST, with no unowned password fields, code hints,
pressure or secret requests. A low-severity URL keyword such as account can
remain visible. Other findings suppress this explanation.

A different host or port prompts review even when a brand is recognized.
The snapshot contains destination categories only. It cannot verify provider
agreements, JavaScript submission, page ownership or who initiated sign-in.
Recognition never changes a score, hides a warning or grants permission.
The context clears on retry, failure or navigation.

Run `node --test tests/assessmentView.test.js` for simulated provider cases.
With `npm run lab`, visit `http://127.0.0.1:8080/forms/external` and choose
**Check page**. Expect **Different receiving host**. Try **Different port**
for **Different receiving origin** and **Relative POST** for neither notice.

## Phase 7.2 · Exposure warnings

A Suspicious result supported only by an HTTP account address, an insecure
password or code page, a password form targeting HTTP or a GET password form
gets an exposure-specific heading. A plain HTTP clue alone does not trigger
this heading. Form settings describe potential exposure. Scripts may alter
submission, and the extension never observes credentials being sent.

If other clues are present, the popup keeps the original verdict and adds
an exposure notice. The scope line still names the underlying address rating.
Exact list hits keep priority. Rechecks clear obsolete notices.
The Phase 6.8 and 7.1 reports count the original severity levels.

With no list match, run `npm run lab` and choose **Check page** on each example.

- `http://127.0.0.1:8080/forms` keeps Suspicious because of the IP and port.
  Look for the password exposure notice mentioning GET and HTTP.
- `http://127.0.0.1:8080/signals/combined` keeps High Risk and shows the
  connection concern separately.
- `http://127.0.0.1:8080/forms/search` has no password exposure notice.

Run `node --test tests/assessmentView.test.js` for isolated exposure cases
without the extra loopback address clues. No real credentials are needed.

## Read a result

The top panel groups the verdict, hostname, main reason, scope and recommended
action. An address warning can show its leading finding directly. For example,
a local test address can show an IP address warning. Check the complete list
before deciding why the page was flagged.

- **Page details** expands the local inspection results. Clicking the row does
  not run a check. Only **Check page** or **Check again** requests a snapshot.
  The closed row can still show an important warning or code reminder.
- **Security findings** counts the findings currently displayed. URL and Domain
  identify address evidence, Page identifies the on-demand check, List identifies
  a local list match and Age identifies registration evidence. The count is
  neither a score nor a probability. Entries keep their original priority.
- **Domain intelligence** appears when a registrable domain is available.
  Opening it reveals any suspected brand and the registry disclosure. Only
  **Check domain age** contacts the registry. Its response can change the verdict.
- **Phishing list** shows the lookup status. Use **Manage list** to open settings.

Use Tab to move through the rows and buttons. Press Enter or Space to expand
or close a focused row. The sections stay open during a recheck. Closing the
popup resets the view. Visible labels distinguish the risk levels without color.

### Check the layout locally

Run the lab as described below. With no list match, open the **Combined** case
at `http://127.0.0.1:8080/signals/combined`. Expect **Suspicious** and three
URL findings before inspection. Expand **Security findings**, then use **Check
page**. Expect **High Risk**, a card PIN warning and **Page 3 · URL 2**. The
three page entries cover the PIN request, lockout threat and connection. The
other two concern the IP address and port. The disabled field has no owner,
so the scope says **Partial page check**. A second check should keep five entries.

## How the verdict changes

Opening the popup shows **Address checks**. After a successful page check the
popup shows the address result alongside the combined verdict. A page check
can raise a warning without changing the underlying URL score. When available,
domain age reinforces the address assessment under the existing rules.
Each update uses that independent assessment and one page snapshot.

| Evidence | Effect |
| --- | --- |
| Exact local list match | Keep **Reported Phishing** and the matching record first. |
| Existing high address risk | Keep **High Risk** and add any page findings. |
| A password field plus an explicit request for a card PIN or recovery phrase, or a lockout threat | Raise to **High Risk**. |
| Possible brand typo (POTENTIAL_TYPOSQUATTING) plus a password form targeting a different hostname | Keep **Suspicious** unless supported by the additional evidence above. |
| A sign-in brand mismatch or conflicting claims plus exposure or urgency | Raise to **High Risk**. A domain warning for the same mismatched brand also qualifies. |
| A sign-in mismatch, conflicting claims, exposure, or urgency with a password form targeting another host | At least **Suspicious**. |
| A code hint, different host or urgent phrase by itself on a secure page | Keep the address result when the check is complete. |
| Incomplete snapshot with no concrete warning | Show **Unknown** if the address result was Low Risk. Keep an existing Unknown or stronger warning. |

Exposure means a password field or code hint on HTTP or in an insecure context,
or a password form that targets HTTP or uses GET. The more specific connection
warning replaces the generic HTTP finding in the popup. Multiple forms with
the same issue contribute a single finding of that type.

A partial check can occur during loading, on a non-HTML document, when a field
has no owning form, or when counts, code hints, sign-in text or destinations
are unavailable. A failed first attempt shows the address result. A failed
retry or a weaker partial retry labels the previous warning. A complete retry
can replace previous page findings. Observed navigation clears the result and
shows **Unknown** until you reopen the popup.

These provisional rules can miss phishing or warn on legitimate pages. The
offline URL benchmark and the fictional Phase 5 hybrid report cover different
rules. Neither measures the combined popup’s real-world accuracy.

## What Chrome allows

- Opening the extension grants temporary access to the current tab through
  `activeTab`. The `scripting` permission lets the button run a bundled function
  in Chrome's isolated world on that tab. [Automatic warnings](automatic-warnings.md) separately
  use an opt-in script and a local worker with optional persistent web access.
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
not prove safety.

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
on listed domains.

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
4. Click **Check again**. Check that the same findings appear only once.
   Close and reopen the popup to see **Ready to check** again.
5. On a loaded HTTPS web page, expect **HTML page · HTTPS · Loaded** for HTML.
   On `chrome://settings`, expect **Page check unavailable** if Chrome allows
   the popup to open.

## Check eight local indicator cases

With `npm run lab` running, open `http://127.0.0.1:8080/signals`. Select a
case, reopen the extension, choose **Check page** and expand **Page details**.
All inputs are disabled,
unnamed and hidden. No data can be submitted. With no list match, the local
IP address, HTTP and port 8080 normally start at **Suspicious**. A partial
check is expected for the disabled password inputs outside a form.

| Example | Expected indicator | After Check page |
| --- | --- | --- |
| Routine | No matching warning phrases | Suspicious |
| Urgency | Urgent wording | Suspicious |
| Lockout | Account lockout threat | High Risk |
| Code only | Check the code request | Suspicious |
| Card PIN | Do not share this secret | High Risk |
| Recovery | Do not share this secret | High Risk |
| Combined | Do not share this secret | High Risk |
| Safety advice | No matching warning phrases | Suspicious |

The combined case should mention the PIN, the lockout threat and the code
hint. The code-only example should show zero password fields and no sign-in
identity. Click **Check again** and verify that messages do not accumulate.

## Check five local identity cases

With `npm run lab` running, open `http://127.0.0.1:8080/identity`.
Select each example, reopen Zeroveyl, click **Check page** and expand
**Page details**. No credentials
are needed. Where present, the sample password input is hidden, disabled and
outside any form.

| Case | Expected sign-in identity |
| --- | --- |
| Mismatch | GitHub · Domain mismatch |
| Conflict | Conflicting sign-in claims |
| Mention | No recognized sign-in claim |
| Provider | No recognized sign-in claim |
| No password | Identity section hidden |

On this HTTP lab page, Mismatch and Conflict should raise the verdict to
**High Risk**. Loopback is outside the listed brand domains. The tests use simulated hosts
for positive matches, including regional domains and official subdomains.

## Check eight local form scenarios

While the server is running, open `http://127.0.0.1:8080/forms/post`. Use the links
on that page. Reopen Zeroveyl, click **Check page** and expand **Page details**
after each change.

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
page is genuine. The popup uses its own decision rules. It does not run the
fictional lab exercises on the site. Automated tests simulate Chrome APIs. Verify the unpacked
build in Chrome as well.
