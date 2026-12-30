# Phase 7.1 · Review missed cases and false alarms

Run `npm run review:page` from the project root with Node.js 24. Open
`reports/page-review.html` for the comparison. The companion
`reports/page-review.json` records each case ID, label, level, partial flag
and reason codes. Both outputs are local and ignored by Git. The command
accepts no files or URLs. Run it again to regenerate the review.

## What is compared

The review uses the 32 fictional [Phase 6.8 cases](page-validation.md).
It runs the address rules with an empty list and the page inspector on
simulated documents. Domain age is excluded. Case IDs, stories and labels
never enter the detector. Each decision is checked against the existing
validation pipeline in the tests.

Cases are grouped by the full inputs to the final decision function. Those
inputs are the address assessment, validated page snapshot and hostname.
The grouping ignores raw paths or text that produced no different evidence.
Matching inputs do not imply identical websites. Only after matching does
the review check whether a group contains both labels. Raw inputs stay
out of the reports.

## Findings at the start of Phase 7

The 32 cases produced 21 distinct input combinations. Eight combinations
occurred with both labels. Every missed case shared its inputs with at
least one legitimate example.

| Miss | Same evidence in legitimate cases | What the check cannot tell |
| --- | --- | --- |
| P01 | B01, B04, B05, B13 | Whether the site operator still controls the sign-in page |
| P02 | B02 | Whether the user initiated the code request |
| P06 | B06 | Whether the site authorized the external recipient |

Warning on every mixed Low Risk group would catch three more phishing
examples and flag six more legitimate examples. This is a retrospective
calculation using the known labels. It is neither a deployable rule nor a
limit on what a detector with additional evidence could achieve.

B09, B10 and B15 are legitimate examples with actual transport or form
configuration risks. B08 and B16 are legitimate examples with pressure
language. All five remain false alarms against the phishing label.
B11, B12 and P11 are unresolved. Keep them separate from misses and
correct decisions. P16 is a partial check with a concrete warning.

## Priorities for the next changes

1. Preserve warnings about HTTP and password submission through GET while
   explaining what the evidence says about phishing separately.
2. Evaluate sign-in provider context. A familiar hostname or an external
   destination alone cannot establish authorization.
3. Assess combinations of independent clues and keep the reason for each
   change visible. Preserve exact local list matches.
4. Use these cases for development. Reserve fresh cases for a later
   comparison, with labels fixed before testing. Report missed cases,
   false alarms, Unknown results and safety warnings separately.

This phase makes no changes to Chrome permissions or detection behavior.
