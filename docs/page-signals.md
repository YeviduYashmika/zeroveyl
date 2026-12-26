# Phase 5.4 · Page security indicators

This exercise compares a page message, a requested data category and a submission route.
All examples claim the fictional Portal Desk identity. The lab uses buttons only. There is
no place to enter credentials, personal information, codes or financial information.

## Run locally

With Node.js 24 and the existing dependencies installed, run these commands in PowerShell
from the repository root. Stop if a command fails.

```powershell
npm test
npm run build:lab
Start-Process .\lab\signals.html
```

Both earlier labs link here. All three run without a local server.

## Check the examples

| Preset | Expected guidance | Main observation |
| --- | --- | --- |
| Routine sign-in | No extra warning | A password request on the modeled site fits the scenario. |
| Expiring code | Check the code request | Code expiry is common. Confirm that you started the sign-in. |
| Urgent message | Pause and verify | The message pushes for quick action. |
| Account threat | Stop and verify | The page combines a lockout threat with a password request. |
| PIN request | Do not share this secret | A payment card PIN is unrelated to this sign-in. |
| Recovery phrase | Do not share this secret | A wallet recovery phrase has no role here. |
| Misleading page | Stop and verify | A page can send data to itself and still claim another identity. |
| External code | Stop and verify | The code would go to an unexpected recipient. |
| Combined risks | Do not share this secret | The result retains the threat, PIN and destination explanations. |
| Safety advice | No extra warning | Mentioning a secret in safety advice does not request it. |

Choose **Expiring code** and switch the route to **External site**. The selection should
change to **External code**. Select **Partner** next. The route agreement covers only
the existing fictional password flow, so this code request still warrants a stop.
Choose **Routine sign-in** and then **Partner** to check the agreement. The result
should say **Custom scenario** with the fictional agreement explained below it.

## Rules and limits

- Five fixed messages, five request types and four routes give 100 combinations.
  No scenario takes arbitrary user or page content.
- The message rules cover the short English examples in this exercise. They normalize
  whitespace and case. A threat containing an urgent phrase produces one pressure
  finding. Unrecognized text is unknown. Advice about secrets is separate from the
  requested information category.
- The Phase 5.3 identity check compares the page and destination. It includes the
  Phase 5.2 agreement for one exact HTTPS POST password route. The exercise uses
  only the declared request category, with a password field type only for the password
  scenario. It does not infer a field's purpose from live websites.
- PIN and recovery requests take priority. Unexpected domains combined with a password,
  code or pressure prompt a stop. A lockout threat with a password or code also prompts
  a stop on a matching domain. Weaker indicators prompt review. Invalid setting keys
  produce an incomplete result. A routine result cannot establish safety.
- Outputs are guidance for these examples only. They do not update extension verdicts,
  measure phishing detection, change browser permissions or inspect real websites.
