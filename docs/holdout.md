# Phase 4.9 · Held-out validation and false alarms

This offline check compares the Phase 4.7 and 4.8 address rules preserved at `9b217cf`. The extension, warning thresholds and permissions are unchanged. The evaluation excludes the phishing list, domain-age lookup and page content. It cannot measure the full extension's protection.

## Reproduce on Windows

Use Node.js 24 and the project lockfile. Follow the [dataset instructions](external-evaluation.md) for the original UCI PhiUSIIL CSV. Keep the file outside the repository. Never follow its addresses or open it in a spreadsheet.

```powershell
$csv = "$HOME\Downloads\PhiUSIIL_Phishing_URL_Dataset.csv"
npm test
npm run validate:holdout -- "$csv"
if ($LASTEXITCODE -eq 0) { Start-Process .\reports\holdout.html }
```

Stop if a command fails. The script writes aggregate HTML and JSON to the ignored reports directory. A failed run can leave a previous report there. The runner checks the original CSV size and digest, the ordered sample digest and one of two pinned source builds (with LF line endings). The report distinguishes the original 4.8 rules from the 8.4 optimization. Both produced identical full address analysis on all 10,000 holdout inputs during development. Use the Phase 4.9 revision to reproduce this historical comparison after changing the detector. Source checks do not cover installed dependencies. Use the locked versions.

## Data separation

The original deterministic sampler removes conflicts and duplicates, excludes demo groups and selects a single representative per registrable domain or fallback host using fixed SHA-256 ordering. Private suffixes are included. These are one-based ranks within each class.

| Purpose | Ranks | Per class |
| --- | --- | ---: |
| Previous evaluation, now a regression set | 1–5,000 | 5,000 |
| Feature development | 5,001–7,500 | 2,500 |
| Phase 4.9 holdout | 7,501–12,500 | 5,000 |

The runner checks all 25,000 group keys for repeats across classes and splits. Only the last 10,000 representatives enter this comparison. The ordered sample fingerprint covers the UTF-8 JSON array of label and URL objects in sampler order, legitimate class first. The domain groups differ from earlier samples, but the collection process is shared. Sites under different groups can share campaigns. There is no chronological split. Treat these ranks as used after inspecting the results.

## Reference results

| Rules | Phishing warnings | Misses | Recall | Legitimate warnings |
| --- | ---: | ---: | ---: | ---: |
| 4.7 | 28 | 4,972 | 0.56% | 0 |
| 4.8 | 36 | 4,964 | 0.72% | 0 |

Suspicious and High Risk count as warnings. Both versions classified every example. Unknowns are reported separately and excluded from rates. Seven additional warnings came from HTTP account paths and one from a brand subdomain with an account action. The four mutually exclusive groups prioritize the explicit HTTP account rule, followed by brand evidence, the domain shape rule and other warnings. Other warnings can also depend on HTTP.

Among 2,816 HTTP phishing examples, 33 triggered warnings. Changing only the scheme to HTTPS in memory brought 19 of those 33 below the warning threshold. This diagnostic adds no labeled observations. Of the 2,184 actual HTTPS phishing examples, only three triggered warnings. In all, 1,988 missed phishing examples produced no findings. Lowering a positive threshold alone cannot recover them.

All 5,000 legitimate examples were HTTPS homepages. Zero observed false alarms here provides little evidence about sign-ins, long paths or development servers. The balanced accuracy of 50.36% is close to the 50% obtained by always choosing Low Risk.

## Separate fictional controls

The 64 handpicked addresses in `scripts/evaluation/controls.js` assume legitimate use. The first eight HTTPS accounts have matching HTTP versions. The other groups cover sign-on redirects, localized pages, help and shopping, development servers, numbered services and authorized partner integrations. These scenarios are never pooled with the UCI sample.

The detector warned on eight HTTP accounts, three development servers, three numbered services and four partner integrations. The other groups had no warnings. Each warning counts as a false alarm against a phishing label, even when it correctly describes an insecure connection. These deliberately challenging examples cannot estimate everyday false positive rates.

Before changing rules again, obtain independently labeled examples of real account paths, partner services and ordinary browsing with permission. Reserve a separate evaluation set before tuning. Keep transport security distinct from impersonation in future reports.

## Attribution

A. Prasad and S. Chandra, [PhiUSIIL Phishing URL (Website)](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset), UCI Machine Learning Repository, 2024, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Zeroveyl normalized, filtered, grouped and sampled the dataset and computed aggregate results.
