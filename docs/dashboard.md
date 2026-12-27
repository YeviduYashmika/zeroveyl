# Phase 5.6 · Security dashboard

The dashboard runs the Phase 5.5 hybrid checks on a fixed set of fictional sign-ins.
It never inspects open tabs or reads a real phishing list. With Node.js 24 and the
existing dependencies installed, run these commands from the project folder.

```powershell
npm test
npm run build:lab
Start-Process .\lab\dashboard.html
```

## Read the results

The eight page and form settings, six request settings and four list settings make
192 combinations. The ten named examples appear first and are included once.
These are test scenarios. Several use the same address. They do not measure real
threat prevalence, accuracy, recall or the number of attacks prevented.

| Final advice | All combinations | Ten presets |
| --- | ---: | ---: |
| Stop | 137 | 6 |
| Review | 34 | 0 |
| No extra warning | 7 | 3 |
| Incomplete | 14 | 1 |
| Total | 192 | 10 |

Each case gets one category from the hybrid lab. Stop includes list matches,
identity conflicts, secret requests and exposure warnings. Review includes code
checks. A missing list can leave the final assessment incomplete, but cannot
cancel a stronger warning. No extra warning does not guarantee safety.

## Explore a case

1. Select **Low Risk → Stop**. Both earlier verdicts must be Low Risk and the
   final advice must be Stop. The 29 matching cases are part of the 137 stops.
   The counts above the list describe the whole selected set even while filtering.
2. Choose **Unexpected recipient**. Compare the Portal Desk page and the receiving
   address. Select **Open in hybrid lab** and change **External site** to
   **Same site**. The advice changes while the page address stays the same.
3. Return to the dashboard. Choose **10 presets**, then **Review**. No rows
   should appear. Choose **All cases** to see all ten again.
4. Select **Incomplete** and inspect **Missing list**. Compare it with
   **Multiple risks** under **Stop**. An expired list leaves that warning intact.
5. Select **Run again** to repeat all checks and return to the first page
   of the current filter. Up to eight cases run at once.

As of Phase 5.8, cases in one refresh share the address check for each exact
page URL and demo list setting. That requires 20 lookups for all 192 cases.
Each page message, recipient and submission method still receives its own
assessment. Repeating the run starts with an empty lookup table.
See the [audit guide](lab-audit.md) to reproduce the comparison.

## Failure handling and privacy

The lab uses Web Crypto for its in-memory simulation. Unexpected list failures
show a notice. If an entire case fails, it stays in the total as incomplete.
The table above assumes a working local list check. Open the file in Chrome
and run again if the dashboard reports unexpected failures.

Only three predefined setting keys pass to the hybrid lab in a local link.
Malformed settings fall back to the default example. The lab does not request
credentials, download resources, store scan history or change the extension.
