# Phase 5.8 · Privacy, performance and reliability

Run these commands in PowerShell with Node.js 24 and the existing dependencies.
Close unnecessary applications before comparing timing runs.

```powershell
npm test
npm run build
npm run build:lab
npm run validate:hybrid
npm run audit:lab
Start-Process .\reports\lab-audit.html
```

The audit takes no arguments. It creates a standalone HTML report and aggregate
`reports/lab-audit.json`. Both stay in the ignored reports directory. No dataset,
browser session, server, credentials or list download is required.

## What changed

The dashboard used to repeat the same address analysis and list check for every
scenario. Its eight routes use five distinct page URLs. Each can be combined
with four demo list settings. A single refresh now shares 20 lookups among
192 scenarios. This includes pending requests for the same pair of settings.

Only the address and demo list result is shared. Each scenario evaluates the
message, form method, requested information, brand claim and recipient again.
For example, Same site and External site have the same page URL but different
recipients. Their final advice can differ. A failed lookup can affect other
cases with the same key during this run. The next refresh starts fresh.
Individual hybrid lab checks and the extension do not use this dashboard cache.

## Read the measurements

- The reference runs all cases through the individual hybrid assessment. The
  dashboard uses the same eight-at-a-time scheduling in both variants.
- After one warm-up per variant the audit times 192 individual assessments
  sequentially and seven pairs of complete dashboard runs in alternating order.
  Counts refer to checks, not independent phishing samples.
- The report shows each dashboard median and range in milliseconds. The
  individual p95 is the nearest-rank 95th percentile. No speed threshold is
  imposed. Repeat on the same machine for a useful comparison.
- The JavaScript heap readings follow explicit garbage collection before and
  after both timed dashboard variants. They include retained reference data.
  Peak resident memory applies to the Node process through the timed runs.
  These values cannot diagnose leaks or estimate Chrome tab memory by themselves.
- Build sizes include the eight standard extension files and, separately, the
  four Phase 5 JavaScript bundles. Sizes are uncompressed. Times exclude browser
  startup and rendering, external requests and access to a real list database.

## What the checks cover

Eight privacy checks compare the source and built manifest, inspect the four
Phase 5 HTML templates and bundles, check the reserved domains, probe a
fictional form for value access or marker disclosure, test case links and
count attempts to use selected network and storage globals. The audit rebuilds
the four bundles in memory to reject stale files. It never executes them.

The network probes cover fetch, WebSocket, XMLHttpRequest, EventSource and
WebTransport. Storage probes cover localStorage, sessionStorage, indexedDB
and caches. They exist only in the audit process. Static name checks may miss
indirect references or flag harmless text. These checks are limited probes,
not a browser sandbox or a guarantee of privacy. The original URL lab and
optional live registry lookup are outside this scope.

Six reliability checks cover complete result equality, expected list states,
lookup counts, concurrency, recovery after a synthetic exception and preserved
Stop guidance with missing or expired lists. A failed case must be incomplete.
The Phase 5.7 validation command separately checks the labeled examples.

## If something fails

A failed check prints REVIEW, produces a report and sets a nonzero exit status.
A setup or write failure prints a stop message. Ignore earlier reports in that
case. Rebuild both targets if files are missing or stale. Investigate any
permission or result changes before relying on the report. The separate
`npm audit` command checks dependencies and may contact the npm registry.
