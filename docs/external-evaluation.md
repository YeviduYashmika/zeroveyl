# Independent URL labels for the Phase 4.5 baseline

The original baseline used the rules at `b3ffa95`, unchanged through Phase 4.7. The current command evaluates those rules and [Phase 4.8](correlation.md) on the same addresses. The results below describe the original run. It excludes the imported list, RDAP and page contents. The rules first saw the selected sample after the Phase 4.5 commit. Once results have been inspected, use this set for regression comparisons and reserve fresh, nonoverlapping data for claims about new changes.

## Run on Windows

Use Node.js 24 with the project's dependencies installed. Download the [original UCI dataset ZIP](https://archive.ics.uci.edu/static/public/967/phiusiil+phishing+url+dataset.zip) outside the repository. Extract the original CSV into Downloads. It contains historical phishing addresses. Do not visit them or open the CSV in a spreadsheet. Keep the raw dataset out of Git.

In the project PowerShell terminal, run the commands individually.

```powershell
npm test
$csv = "$HOME\Downloads\PhiUSIIL_Phishing_URL_Dataset.csv"
Test-Path -LiteralPath $csv
npm run evaluate:uci -- "$csv"
Start-Process .\reports\uci.html
```

If the file is in a subfolder, change the path. Stop on a missing file or command error. The script takes the original CSV directly, reads it as UTF-8, checks its length and SHA-256 digest and rejects a changed export. A different export needs separate review. No network access, API key or running extension is needed for the evaluation. Only aggregate reports are written to the ignored `reports` folder. The checker runs separately from Chrome.

## Data and selection

The dataset comes from Arvind Prasad and Shalini Chandra (2024), [PhiUSIIL Phishing URL (Website), UCI dataset 967](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Associated study](https://doi.org/10.1016/j.cose.2023.103545). Changes consist of normalization, filtering, sampling and aggregate evaluation.

- CSV SHA-256 is `a236549cd369cd80bd478ff8e1779cbf44c58d5c3f79f7a51a1adbed7d06d1c6`. UCI uses 1 for legitimate (134,850 rows) and 0 for phishing (100,945). Only the URL and label columns are used.
- Of 235,795 rows, four failed input checks. Normalizing with the browser URL standard collapsed 888 repeat rows. One normalized address with conflicting labels was removed.
- Group by registrable domain using the project's public suffix parser including private suffixes, with the hostname as fallback. Exclude 782 addresses sharing groups with the 48 teaching scenarios. This does not guarantee independence from every previous engineering decision.
- Pick one representative per group by the lexically lowest SHA-256 digest of the normalized URL with the prefix `zeroveyl-uci-v1/url/`. This drops 36,822 extra group members. Order groups by the digest of the group name prefixed with `zeroveyl-uci-v1/group/`. Retain the first 5,000 in each class from 132,130 legitimate and 65,168 phishing representatives. Sampling uses no model predictions.
- Suspicious and High Risk count as warnings. Unknown cases are tracked separately. The fixed 10,000-case sample does not reflect the prevalence of phishing during normal browsing.

## Frozen results

| Assigned label | Warning | Low Risk | Unknown |
| --- | ---: | ---: | ---: |
| Phishing | 22 | 4,978 | 0 |
| Legitimate | 0 | 5,000 | 0 |

Recall was **0.44%** and accuracy was **50.22%**. A system that always chose Low Risk would score 50% on this balanced sample. The 22 warnings are too few to establish everyday precision. The earlier 48 handpicked examples covered the product's intended rules much more often.

The detector produced zero findings on 2,052 phishing addresses. Simply lowering a positive score threshold cannot detect those. In addition, every sampled legitimate address used HTTPS with a root path and no query or fragment. This limits conclusions about false alarms on sign-ins, deep links and development servers. Do not use protocol or path alone as a shortcut for labeling a page.

A Low Risk result means the tested rules found insufficient indicators to warn. It does not prove that a page is safe. Future evaluations should use separately labeled development and held-out samples with varied legitimate paths, domain grouping and a time-based split when dates are available.
