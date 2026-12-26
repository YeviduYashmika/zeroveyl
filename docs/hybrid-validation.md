# Phase 5.7 · Hybrid validation

## Reproduce the report

Use Node.js 24 with the project's existing dependencies installed.
Run these commands in PowerShell from the repository root.

```powershell
npm test
npm run validate:hybrid
Start-Process .\reports\hybrid.html
```

The command takes no files or arguments. It writes a standalone HTML report
and a machine-readable `reports/hybrid.json` under the ignored reports directory.
Open the report only after a successful run. An earlier report may still exist
if a run fails. The extension, lab behavior and permissions stay unchanged.

## What the labels mean

The 24 stories in `scripts/evaluation/hybridCases.js` specify 12 benign and
12 phishing scenarios. A benign operator can have a dangerous configuration.
A malicious operator can run a compromised page on a familiar domain. The label
describes these assumptions. Each page and prompt pair occurs once. Many cases
share the same address. The stories overlap with development examples and are
neither independent observations nor a held-out sample.

Only the page, prompt and list setting keys reach the existing Phase 5.5 engine.
For the primary comparison, the demo list contains one unrelated entry. Every
address misses it. All four columns in the JSON metrics use the same 24 stories.

| JSON key | Warning definition |
| --- | --- |
| url | URL and domain checks return Suspicious or High Risk |
| list | Address warning or exact demo list match |
| stop | The final lab guidance belongs to the Stop category |
| broad | The final guidance belongs to Stop or Review |

For the two hybrid policies the JSON row values high and low mean counted or
not counted as a warning. The original decision code remains in each row.
Unknown outcomes stay outside the rate denominators and reduce coverage.
Undefined rates are null in JSON and N/A in HTML.

## How to interpret the comparison

The original run produced these counts. Changes to the lab rules can change them.

| Policy | Caught | Missed | False alarms | Correct negatives |
| --- | ---: | ---: | ---: | ---: |
| URL and domain | 3 | 9 | 1 | 11 |
| Add unrelated list | 3 | 9 | 1 | 11 |
| Stop | 10 | 2 | 4 | 8 |
| Stop or Review | 11 | 1 | 8 | 4 |

Inspect P01 and P02. In both stories the service is compromised. Only P02
shows an expiring code, so counting Review adds that case. It also adds four
benign warnings. B10 and B11 have genuine HTTP and GET exposure risks even
though neither story involves a phishing operator. They remain false positives
against this label. B07 assumes an authorized provider beyond the lab agreement.

To replay a case, run `npm run build:lab`, then `Start-Process .\lab\hybrid.html`.
Use the page and request shown under **Inspect all 24 labels and decisions**.
Choose **Unrelated entry** for the main comparison.

## List controls and limits

The three extra runs vary only the list. The Portal login entry matches 13
different stories sharing one page URL, including legitimate sign-ins.
An expired or unavailable list leaves some results incomplete while retaining
stronger page warnings. Lost stops counts previous Stop decisions that are no
longer Stop. The 72 repeated checks never enter the primary sample.

No real pages, credentials, external lists or browsing records are used.
These counts cannot measure real-world phishing recall or show an improvement
over UCI. The UCI comparison used different labels, samples and available
evidence. A future independent evaluation would need separately labeled page
and form observations, including legitimate provider routes and compromised sites.
