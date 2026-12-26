# Phase 5.5 · Hybrid evidence lab

What can the page tell you when the URL looks ordinary? This offline comparison
keeps the page address visible while you change the request, recipient or demo list.
Use Node.js 24 with the existing dependencies installed.

```powershell
npm test
npm run build:lab
Start-Process .\lab\hybrid.html
```

## Try the same address twice

Start with **Unexpected recipient**. The page uses HTTPS and the address rules
return Low Risk. The password would go to access.test. The lab recommends stopping.
Choose **Routine login**. Only the destination changes, and the warning clears.
This shows why a quiet URL check cannot establish who receives a password.

| Preset | Final guidance | Why |
| --- | --- | --- |
| Unexpected recipient | Stop and verify | The recipient is outside the fictional agreement. |
| Routine login | No extra warning | The password would stay on the same HTTPS origin. |
| Listed login | Exact demo list match | The full login URL matches the active entry. |
| Other path | No extra warning | The host is the same but the path differs. |
| Partner login | No extra warning | The exact password route matches the agreement. |
| Partner code | Stop and verify | The agreement does not cover codes. |
| HTTP login | Password exposure risk | The page could be altered before submission. |
| Two warning signs | Conflicting identities | A brand in the host and a different sign-in claim both warrant scrutiny. |
| Missing list | Assessment incomplete | There is no list result and no stronger finding. |
| Multiple risks | Stop and verify | The lockout message and identity conflict remain visible with an expired list. |

## How the decision works

1. The existing analysis engine checks the fixed page URL and domain. The lab
   displays the address verdict separately so you can see what the page adds.
2. The regular exact URL lookup checks a one-entry in-memory list. Choose an
   unrelated entry, the Portal login, an expired entry or a simulated outage.
   An exact match takes priority. A miss cannot cancel any other warning.
3. The form and identity checks use that same page URL, action and method.
   Phase 5.4 interprets the request and message using that identity. PIN requests,
   password or code exposure and strong page warnings take priority over review.
   A suspicious domain finding combined with a separate identity conflict can
   escalate a review. Repeated observations never add points to the address score.
   Incomplete list coverage prevents a routine result. All reasons remain visible.

Eight routes, six requests and four list settings yield 192 combinations.
These fictional examples test behavior. They cannot estimate phishing detection
rates or false alarm rates. The earlier URL benchmark still measures its own rules.

## Privacy and limits

No text entry, submissions, site visits, extension storage, registry requests or
real list imports occur. The demo uses fixed .test addresses and Web Crypto for
local list matching. If hashing is unavailable, the list check is incomplete.
The scenarios do not inspect tabs, change popup verdicts or require new permissions.
