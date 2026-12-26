# Login form lab

The lab explains how a password might be exposed during a native form submission.
It uses fictional metadata under the reserved .test suffix. No real page is inspected.

## Try it on Windows

From the project root with Node.js 24 and the project dependencies installed, run each command in PowerShell. Stop if a command fails.

```powershell
npm test
npm run build:lab
Start-Process .\lab\forms.html
```

The existing URL lab links to this page. Neither page needs a server. The separate
`npm run lab` command starts a loopback test site for the extension popup.

## Phase 5.2 · Compare recipients

Select a preset under **Compare recipients**. The upper result explains who would receive
the form. The lower result checks how the password would travel. A recipient can
need review even when the form uses HTTPS and POST.

| Scenario | Receiving domain | Expected result |
| --- | --- | --- |
| Sign-in subdomain | `portal.test` | Different host, same domain |
| Different port | `portal.test` | Same host, different origin |
| Expected provider | `partner.test` | Expected external provider |
| External site | `access.test` | Review the external recipient |
| Misleading host | `access.test` | Misleading destination |
| External HTTP | `access.test` | Review the external recipient and warn about password exposure |

Compare **Expected provider** with **External site**. Both have no transport warning.
Only an HTTPS POST from `https://portal.test/login` to `https://id.partner.test/session`
with a password field matches the fictional agreement. The comparison uses both
complete URLs after parsing. Switching to GET, changing the source or changing
the endpoint removes the match. This is a teaching example. It does not describe
how real single sign-on providers authenticate users.

For **Misleading host**, the receiving hostname is `portal.test.access.test`.
The page domain is present as complete labels in the destination subdomain.
The actual registrable domain is `access.test`. A domain mentioned only in a
path or query does not change the recipient.

An origin consists of a scheme, host and port. Two different hosts may share
a registrable domain. The lab uses the project's existing domain parser, including
private suffix handling. The reserved .test suffix models fictional sites only.
A shared domain cannot establish common control. An external destination alone
does not establish phishing. Unknown addresses remain unverified.

## Phase 5.1 · Check password exposure

| Scenario | Expected observation |
| --- | --- |
| HTTPS sign-in | HTTPS page, HTTPS destination and POST yield no transport warning. |
| HTTP destination | Even an HTTPS page can point to an unencrypted destination. |
| HTTP page | Someone could change the page before it submits to HTTPS. |
| GET submission | A password could appear in the URL, history and logs. |
| Missing method | The method defaults to GET and the empty action targets the current page. |
| Combined risks | Three distinct findings cover the page, destination and method. |
| Search form | With no password field, password-specific checks do not apply. |
| Unknown destination | Incomplete assessment. No destination is inferred. |

Change any setting. Only an exact preset match stays selected. A custom combination
clears the scenario highlight. Try **Unknown destination** followed by **GET**.
The lab should retain the missing-destination note alongside the GET warning.

## What is modeled

The analyzer accepts a synthetic page address, form action, field type names and
submission method. Assume a named, enabled password control that participates in
submission. A password field may also occur on a registration or reset page.
The examples resolve relative actions against the document address. Missing or
empty actions use the page itself. An explicit null action means the destination
is unknown. Only HTTP and HTTPS fixtures are supported. Unsupported method names
are outside this model. The lab demonstrates potential exposure even if a browser
would block or upgrade an insecure submission.

The lab has no real form, password inputs, submission handler, storage or network
requests. Results contain no raw addresses or field values. The browser view uses
the fixed fictional choices to draw the route. This code stays outside the
extension build and the UCI evaluation.

The analyzer does not evaluate real provider relationships, redirects,
scripted submissions, base elements, submit-button overrides or browser policies.
HTTPS with POST can still submit secrets to a dishonest recipient. These examples
cannot measure phishing recall or establish the safety of a website.
