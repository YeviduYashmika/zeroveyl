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

## Phase 5.3 · Check page identity

Look at the page title, heading and hostname on the left. On the right, compare
the fictional brand record with the two registrable domains. Read the recipient
and password exposure results separately. A page can submit to its own origin
over HTTPS and still claim the wrong identity.

| Scenario | What to look for |
| --- | --- |
| Matching brand | Both domains match the Portal Desk record, `portal.test`. |
| Wrong page | A page on `access.test` sends to `portal.test`. The page mismatch remains visible. |
| Misleading page | The hostname begins with `portal.test` but both domains are `access.test`. |
| Wrong recipient | The page domain matches Portal Desk but the recipient is on `access.test`. |
| Brand + provider | The exact lab agreement covers the external route for Portal Desk. |
| Conflicting claims | The title and heading name different brands. Neither one wins. |
| Mention only | The help article mentions a brand without claiming to be its sign-in page. |
| Second brand | Cedar Mail has its own record at `cedar.test`. |

Try **Brand + provider** and change POST to GET. The recipient no longer matches
the agreement, the password check warns and the preset highlight clears. Switch
back to POST to restore the preset. Next, choose **Cedar Mail** under **Page text**.
The route still belongs to the fictional Portal Desk arrangement. It cannot verify
a Cedar Mail claim.

The lab recognizes two complete phrases per fictional brand, for example
`Sign in to Portal Desk` and `Portal Desk | Sign in`. It ignores case and normalizes
whitespace. It checks each supplied string up to 160 characters. Other wording,
including a generic brand mention, contributes no claim. A missing destination
leaves a matching page incomplete. An existing page mismatch remains visible.

Only fixed examples supply text. The analyzer returns catalog metadata and
comparison categories. The brand catalog has no connection to the live extension.
A domain match cannot establish control, and a mismatch cannot prove phishing.
No live pages, logos, field values or actual identity providers are inspected.

Expand **More scenarios** for the previous 14 cases. They start with generic page
text so their original recipient and password checks can be reviewed independently.

## Phase 5.2 · Compare recipients

Select a preset under **Compare recipients**. The recipient result explains who
would receive the form. The password result checks how it would travel. A recipient can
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
