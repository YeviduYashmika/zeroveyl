# Phase 4.7 · Address patterns

Can a URL reveal clues missing from a Low Risk verdict? The lab and the development command use the same nine descriptive checks. This page records the Phase 4.7 baseline. See [Phase 4.8](correlation.md) for the combinations now used by the extension. The feature table still uses the original Low Risk count. No listed page or redirect target is visited.

## What each key measures

| Key | Observation |
| --- | --- |
| digitHeavy | One host label has at least five digits occupying at least half of its length. |
| alternating | At least five transitions between letters and numbers in one host label. |
| segmented | At least three hyphens connecting alphanumeric parts in one label. |
| hostAction | An account or sign-in term appears as a token in the host. |
| pathAction | An account or sign-in term appears in the path, possibly after decoding. |
| brandContext | A host token matches a brand outside its recognized domains, and a host or path action is present. |
| encodedAction | An action is visible only after one or two rounds of ASCII percent decoding in the path. |
| outsideTarget | A named navigation parameter contains a web address on a different registrable domain or fallback host. |
| plainTarget | A named navigation parameter on an HTTPS page contains an HTTP destination. |

These observations overlap. For example, encodedAction always implies pathAction. Do not add the counts to estimate detections. A target in a parameter does not prove the page redirects. Legitimate sign-ins often send users across sites. Numbered servers, project names and hosted tenants can resemble generated domains.

Host checks use labels below the public suffix, including the tenant label on recognized private suffixes. They skip IPs and Punycode labels. Action terms are a small English vocabulary. Query checks consider only selected return and destination keys, decode parameters once, and never follow links or inspect nested targets recursively. The preview ignores fragments and skips non-web URLs, credentials, control characters and inputs or normalized URLs longer than 4,096 characters. Its output contains only predefined feature names. The lab still displays the original input and the ordinary analysis, so use fictional test data.

## Development data

Run `npm run study:features -- "$csv"` with the [original UCI export](external-evaluation.md). The sampler retains the same ordering and grouping as the Phase 4.6 benchmark. Per class it skips the first 5,000 representatives and uses the next 2,500. Later ranks are left for future work. The same dataset can share collection biases even when domain groups do not overlap. Use another independently collected dataset for generalization claims.

| Development sample at the Phase 4.6 scoring rules | Phishing | Legitimate |
| --- | ---: | ---: |
| Total | 2,500 | 2,500 |
| HTTPS homepage without query or fragment | 774 | 2,500 |
| Skipped | 0 | 0 |
| At least one pattern | 368 | 2 |
| Low Risk with at least one pattern | 365 | 2 |

The last row counts opportunities to investigate. It does not measure improvements in recall or false alarms. Most phishing examples still had none of these patterns. All legitimate examples were HTTPS homepages, so this sample cannot establish how often ordinary deep links, return URLs or sign-ins would trigger these checks. In particular, neither class exercised encodedAction, outsideTarget or plainTarget here. Test such cases separately before considering scoring changes.

Derived from A. Prasad and S. Chandra (2024), [PhiUSIIL Phishing URL (Website)](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Zeroveyl normalized, filtered and sampled URLs, then counted patterns by label.
