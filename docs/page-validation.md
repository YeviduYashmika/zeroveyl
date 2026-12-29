# Phase 6.8 · Evaluating Check page

## Run the comparison

Use Node.js 24 with the existing project dependencies. From the repository root run
`npm run validate:page`. The command accepts no URLs, files or other arguments.
It writes two local files under the ignored `reports` directory.

- Open `reports/page-validation.html` to compare the two sets of decisions and expand the cases.
- Use `reports/page-validation.json` for counts, case IDs, reason codes and timings.

A failed command exits with a nonzero status. Check that it succeeded before
opening a report, since a previous file may remain. This phase adds no extension
files, permissions or dependencies. The popup stays at `0.4.0-dev.13`.

## What runs

The 32 fixed scenarios in `scripts/evaluation/pageCases.js` have unique reserved
addresses, fictional operator intent and deliberately simple document settings.
Each case is evaluated twice against the same address.

1. Run the extension's URL and domain rules with the list status set to empty.
2. Use the same address result and add one validated main-frame snapshot.
   The actual `inspectDocument` function runs against simulated browser objects
   in Node. The fixture supplies field types, owners, form defaults, a title and
   heading, and optional code hints. The normal snapshot validator and
   `combineAssessment` produce the second verdict.

The story and label are withheld from both rules. No website, list file, browser
storage or registry is accessed. Fake inputs have no credentials. Their value
getters flag attempted reads. Unexpected selectors also stop the run. A guard
rejects attempts to call global fetch. These targeted checks cannot prove the
absence of every possible privacy issue.

For every case the validator compares the popup session with the direct decision,
checks a repeat and a failed retry, then simulates navigation and late results.
An independent synthetic list match must retain its label and first finding.
These controls add no rows to the comparison. The run fails on unstable decisions
or loss of an existing address warning.

## Read the results

| Check | Warned phishing | Missed | False alarms | True negatives | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| Address | 2 | 14 | 1 | 15 | 0 |
| Address plus page | 12 | 3 | 5 | 9 | 3 |

Suspicious and High Risk count as warnings. P13 escalates from Suspicious to
High Risk and contributes no new warning. P16 shows how an incomplete form
check can still support a warning. B11, B12 and P11 remain unresolved.

The bars use all 16 examples in each class. The JSON rates use classified
cases only. After inspection, warnings cover 12 of 16 phishing examples
(75% of all phishing cases). Recall among classified phishing examples is
12 of 15 (80%). Five of 16 legitimate examples generate warnings, and the
false positive rate among classified legitimate examples is 5 of 14.
Coverage across both classes is 29 of 32.

B06 and P06 illustrate the problem of authorization. The same outside host
can be approved in one story and unauthorized in another. B08 and P05 use
identical lockout wording for different reasons. False alarms can include
useful connection warnings on genuine services. The labels describe phishing
intent, not whether a form is configured securely.

## Performance and limits

The validator prepares each simulated document and compiles the inspector
before timing. One warm-up round precedes 20 measured rounds. The starting
case rotates each round. For each of the 640 runs, a monotonic clock measures
the address stage, the additional page stage, and the total directly. The
shared timing helper reports nearest-rank median and p95 in milliseconds.
Do not add stage percentiles to estimate the total. Timings vary by machine
and load. There is no fixed speed threshold.

The measurement includes simulated inspection, validation and combination.
It excludes Chrome injection, actual DOM traversal, UI rendering, list I/O
and user interaction. For a manual browser check follow the [popup walkthrough](page-check.md).
These development examples share patterns with the tests. They do not measure
real-world detection, the earlier UCI sample or the Phase 5 teaching rules.
