# Phase 4.8 · Combining evidence

The popup and offline lab share the local classifier. Version 0.4.0-dev.6 keeps the previous warning thresholds. It adds at most one joint finding to an otherwise low-scoring address. No additional permissions, storage or network calls are required.

## Which combinations produce a warning?

Use the lab with no fictional age. The examples use reserved names. The first applicable rule wins.

| Evidence | Lab example | Expected result |
| --- | --- | --- |
| Exact brand label in a subdomain outside its recognized sites, plus a separate account label or endpoint | `https://paypal.example.test/verify` | Suspicious |
| Unencrypted HTTP and an account endpoint | `http://example.test/login` | Suspicious, with an unencrypted connection warning |
| Unusual letter and digit pattern in the registrable label plus an account endpoint | `https://a1b2c3.test/login` | Suspicious |
| At least three internal hyphens and an account word in the registrable label plus an account endpoint | `https://verify-my-access-now.test/verify` | Suspicious |
| Mixed characters only, a routine sign-in only, or a numbered server | `https://a1b2c3.test/`, `https://example.test/login`, `https://node-123456.example.test/status` | Low Risk |

The action check looks for an exact login, sign-in, verify, verification, password, reset-password or unlock term in the first path segment. It accepts common web file extensions and up to two ASCII percent-decoding passes. A separate exact subdomain label can supply the action for the brand rule. The new rules ignore return targets, fragments and query values. Existing URL-length and encoding checks still run.

The [shape checks](address-features.md) require either five letter/digit transitions or at least five digits making up half the label with adjacent letters and digits. The segmented account rule is a separate alternative. Private-suffix tenants, UUIDs and Punycode labels are excluded from shape scoring. IPs, embedded credentials, non-web URLs, control characters and addresses beyond 4,096 characters retain the earlier assessment.

A combined finding replaces overlapping keywords and, for the transport rule, the HTTP finding. It supplies only enough points to bring the local score to 30. The new rule alone cannot produce High Risk. Earlier warnings remain intact. A local exact list match takes priority. As before, an optional registration lookup under 30 days can strengthen a brand warning.

## Reproduce the comparison

Use the [original CSV](external-evaluation.md) outside the repository. Run each command in PowerShell from the project root.

```powershell
$csv = "$HOME\Downloads\PhiUSIIL_Phishing_URL_Dataset.csv"
npm run study:features -- "$csv"
npm run evaluate:uci -- "$csv"
Start-Process .\reports\uci.html
```

| UCI split | Per class | Phishing warnings before → after | Benign warnings before → after |
| --- | ---: | ---: | ---: |
| Development | 2,500 | 11 → 15 | 1 → 1 |
| Previously examined regression sample | 5,000 | 22 → 27 | 0 → 0 |

All added warnings in both samples came from HTTP account paths. The other rules have synthetic test coverage but no demonstrated gain on these samples. In the regression sample, 4,973 phishing examples still received Low Risk. Every legitimate example in both splits was an HTTPS homepage. A legitimate HTTP login also triggers the transport warning. A user can encounter a real security concern without the site being a phishing site.

Keep the next evaluation independent. Include ordinary HTTP and HTTPS account flows, company sign-in portals, multilingual paths, documentation pages and hosting tenants. Report transport warnings separately from evidence of impersonation. Do not infer live protection rates from these results. In particular, a Low Risk verdict does not check page contents or establish who owns a site.
