# Zeroveyl · Browser extension and offline security lab

Zeroveyl is a lightweight, privacy-focused browser extension designed to identify potential phishing indicators through explainable, rule-based security analysis.

This branch adds a local phishing list and an optional domain registration lookup to the v0.3.0 rules. The extension checks the active tab when you open the popup. It does not monitor other tabs or block navigation.

### Current Features

- URL structure and security analysis
- Suspicious keyword detection
- IP-based URL detection
- URL obfuscation detection
- Public Suffix List-based domain extraction
- Trusted brand reference database
- Levenshtein Distance-based typosquatting detection
- Adjacent character transposition detection
- Visual character substitution detection
- Unicode homograph detection
- Punycode decoding
- Brand identity mismatch detection
- Misleading subdomain detection
- Exact URL matching against a manually imported PhishTank JSON snapshot
- Optional, session-based phishing list updates from a local hash cache
- Local checks for pressure, explicit requests for secrets and one-time code hints
- On-demand sign-in claims compared with known brand domains
- On-demand document type, loading state, connection details, password field counts and default form destinations
- On-demand domain registration dates from RDAP registries
- Combined evidence aggregation
- Explainable security verdicts and recommended actions
- Controlled security testing laboratory

### Technology Stack

- JavaScript (ES Modules)
- HTML5 and CSS3
- Chrome Extension Manifest V3
- Node.js native test runner
- tldts
- Punycode
- esbuild

### Try the offline lab

Use Node.js 24. Run these commands in PowerShell from the project folder.

```powershell
npm ci
npm test
npm run build:lab
Start-Process .\lab\lab.html
```

Select **List match (demo)** to see **Reported Phishing** for a synthetic address. Choose **Same host, different path** to see **Low Risk** for a different page. Only the first address is on the simulated list. The lab treats addresses as text, never contacts those sites and never reads the extension's database. No local server is needed.

#### Phase 5.8 · Privacy, performance and reliability

After `npm run build` and `npm run build:lab`, run `npm run audit:lab` and open
`reports/lab-audit.html`. The dashboard now shares address checks within a
single refresh. All 192 fictional cases still receive separate form and page
assessments. The [audit guide](docs/lab-audit.md) describes the checks and
timing limits. The Phase 5 exercises leave the live extension verdict unchanged.

#### Phase 5.7 · Hybrid validation

Run `npm run validate:hybrid`, then `Start-Process .\reports\hybrid.html`.
Compare address warnings, Stop guidance and the effect of including Review on
24 labeled fictional sign-ins. Inspect missed cases, false alarms and separate
demo list checks. The [validation guide](docs/hybrid-validation.md) explains
why the results cannot estimate live protection or be compared with the UCI sample.

#### Phase 5.6 · Security dashboard

Run `Start-Process .\lab\dashboard.html` after building the lab.
Compare all 192 settings or explore just the ten presets. Select **Low Risk → Stop**
to find cases where the page adds a warning. Open a case in the hybrid lab to
change its settings. The [dashboard guide](docs/dashboard.md) explains the counts.
All cases are fictional and the dashboard never reads browsing history.

#### Phase 5.5 · Hybrid evidence correlation

After building the laboratories, run `Start-Process .\lab\hybrid.html`.
Compare **Unexpected recipient** with **Routine login**. The page URL stays the same.
Then select **Listed login** and **Other path** to see how an exact URL match works.
The [hybrid lab](docs/hybrid-evidence.md) uses fictional sign-ins and an in-memory demo list.
It never reads an open tab or the extension's list. Popup verdicts stay unchanged.

#### Phase 5.4 · Page security indicators

After building the lab, open **Page security lab** or run `Start-Process .\lab\signals.html`.
Compare **Expiring code** with **External code**. Only the receiving site changes.
The [exercise guide](docs/page-signals.md) explains all ten scenarios. Fixed fictional examples
keep this work separate from browsing, extension permissions and phishing detection scores.

#### Phase 5.3 · Page identity

Build the lab, then click **Open login form lab**. Compare **Matching brand** with **Misleading page**.
Both forms use HTTPS and send data to their own origin. The second claims a different fictional identity
from the one suggested by its domain. Try **Brand + provider** and change POST to GET.
The [lab guide](docs/form-lab.md) explains these checks and the limits of simulated page text.

#### Phase 5.2 · Compare form recipients

In the [login form lab](docs/form-lab.md), expand **More scenarios** and select **Expected provider** and then **External site**.
Both examples use HTTPS and POST. Only the first matches the exercise’s fictional sign-in agreement.
Select **Misleading host** to see which domain would receive the form.
The lab separates destination review from transport warnings and leaves the extension unchanged.

#### Phase 5.1 · Login form lab

After building the lab, click **Open login form lab** or run `Start-Process .\lab\forms.html`.
Under **More scenarios**, start with **HTTPS sign-in**, then try **HTTP destination**. The page stays on HTTPS, but the form would send data to HTTP.
Try **Missing method** to see how GET can expose password data in the URL. Change any setting to compare the results.

This [offline exercise](docs/form-lab.md) uses only fictional settings. It has no credential fields and makes no change to the extension, its permissions or its risk scores.

#### Phase 4.8 · Combined warnings

In the lab, select **No age information**. Compare **Mixed domain** (Low Risk) with **Mixed domain and login** (Suspicious). **Brand and action** and **HTTP sign-in** now warn. **Numbered server**, **External return** and **Encoded path** remain Low Risk on their own. The lab and popup use the same [combination rules](docs/correlation.md). A Low Risk result cannot establish that a page is safe.

To study them offline, follow the [dataset instructions](docs/external-evaluation.md) and run this in PowerShell with the unmodified CSV.

```powershell
$csv = "$HOME\Downloads\PhiUSIIL_Phishing_URL_Dataset.csv"
npm run study:features -- "$csv"
```

The [development study](docs/address-features.md) uses separate domain groups and prints aggregate counts for both rule versions. No file is generated.

#### Compare fictional registration dates

Enter `https://facedook.com` **as text in the lab**. Choose a fictional age and click **Analyze URL** each time. The lab makes no registry requests. These scenarios say nothing about the actual age or ownership of that name.

| Lab input | Fictional age | Expected verdict |
| --- | --- | --- |
| `https://facedook.com` | No age information | Suspicious |
| `https://facedook.com` | 3 days | High Risk |
| `https://facedook.com` | 365 days | Suspicious |
| `https://example.com` | 3 days | Low Risk |
| `https://example.test/training` | 3 days | Reported Phishing |

### Install the extension

1. Run `npm run build` to generate the extension in `dist`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select `dist`. If that folder is already loaded, click **Reload** on the existing extension.
4. Open the popup on a web page. Without an imported list it starts with local URL and domain rules.

### Phase 9.2 · Dynamic login checks

Run `npm run lab` and open the [dynamic login exercise](http://127.0.0.1:8080/live).
Use the disabled-field simulation to check dismissal, removal and escalation.
See the [monitoring guide](docs/automatic-warnings.md) for limits.

### Phase 9.1 · Automatic login warnings

Optional automatic protection checks HTTP and HTTPS pages after you grant
site access. Open **Settings** to enable or remove it. Reload existing tabs.
See [automatic warnings](docs/automatic-warnings.md) for privacy, limits
and local test steps. The extension cannot guarantee a warning before input.

### Phase 8.6 · Final comparative evaluation

Run Node 24 from the project root. Run `npm test`, `npm run build` and
`npm run build:lab` first. For the [original UCI CSV](docs/holdout.md), use
`npm run validate:final -- "$HOME\Downloads\PhiUSIIL_Phishing_URL_Dataset.csv"`
in PowerShell. Keep this data outside the repository. Without the file,
`npm run validate:final` explicitly skips UCI. A supplied invalid CSV fails.

Open `reports/final.html` only after success. The aggregate JSON in
`reports/final.json` includes the run time and, for full runs, source and
dataset hashes. Failed runs may leave older reports. The command rechecks
the build, runs the guarded lab audit, evaluates simulated pages and
correlation cases, and times local address analysis. It never visits sample
addresses. The historical UCI holdout measures URL rules alone. The two
fictional suites overlap in purpose and informed development. Keep all
three results separate. Unknown cases are excluded from rate denominators.
Run `npm audit` separately and complete the [Chrome checks](docs/extension-security.md).

### Phase 8.5 · Extension security and privacy

Run `npm run build` and `npm run audit:extension` to check the ten packaged
files, permissions and connection policy. See the [security review](docs/extension-security.md)
for local storage, optional registry requests and browser verification.

### Phase 8.4 · URL analysis performance

Run `npm run measure:performance` under Node 24. The offline benchmark uses
301 synthetic URL strings derived from the bundled brand data and edge cases.
It warms up four batches and reports the median of 15 timed batches. The
per-input figure divides that median by 301. The findings counter covers all
19 batches. Compare on the same machine with similar background load.
The timings exclude startup, Chrome, page inspection, feeds and network I/O.

Only bundled brand profiles persist. Each analysis prepares its own domain
once and shares one edit distance between typo detection and similarity.
The regression test pins serialized Phase 8.3 results. For intentional brand
or rule changes, inspect the changed cases before updating the snapshot.
Timing is diagnostic and has no pass threshold.

### Phase 8.3 · Direct requests for secrets

On password pages, the existing short title and first heading checks recognize
additional English requests for debit or credit card PINs and 12- or 24-word
seed or recovery phrases. A bare PIN, recovery code or one-time code does
not qualify. The checks use full phrases and keep the existing 160-character
limit. No field values or new page sources are read.

Run `node --test tests/secretRequests.test.js` for focused regression tests.
With `npm run lab`, check `/signals/debit` and `/signals/seed` for High Risk.
The `/signals/prevention` example should have no secret warning. Local HTTP
address rules can still warn. These examples test wording only. They cannot
distinguish the intent of pages with identical observed signals.

### Phase 8.2 · Warning priority

An exact phishing list match stays first. Otherwise a request for a card PIN
or recovery phrase takes priority over a lockout threat, followed by an
existing High Risk address warning. This changes the headline and advice
without changing the URL score or reordering the supporting evidence.
A fresh complete check can clear a previous page warning.

When a lookalike and external form trigger escalation, the explanation
distinguishes an HTTP destination from a GET submission. Only a route
targeting another hostname can supply that specific evidence. The correlation
report still compares the current rules with the frozen 7.5 results.

### Phase 8.1 · Offline comparison

The report compares the installed rules with frozen 7.5 verdicts and keeps
7.3 for reference. Three cases per group move from High Risk to Suspicious.
Total warnings remain unchanged. These cases guided tuning and cannot serve
as an independent holdout.

Run `npm run validate:correlation` with Node 24. Open `reports/correlation.html`
or inspect `reports/correlation.json`. The baseline stores verdicts from running
the Phase 7.3 combined assessment on the same ordered cases before scoring
the current rules. Keep the scenario IDs and inputs fixed for comparisons.

Four fictional profiles each repeat eight form settings. Address checks use
in-memory .com strings to exercise suffix rules. The simulated DOM uses .test
hosts to model relative destinations, subdomains and providers. No site is
visited. A/C assume unauthorized collection and B/D assume authorized use.
These labels describe hypothetical intent, never ownership of actual names.
The short phrase “Act now” tests a near miss for the urgency rule.

The frozen 7.3 and 7.5 versions warn on 9 of 16 cases per group of assumed intent. Five per
group are Low Risk and two are Unknown. Phase 7.4 raises four warnings per
group to High Risk. This includes four stronger false alarms. The scenarios
are designed stress tests, separate from the earlier review. They share
patterns and are unsuitable for estimating population rates.

### Phase 8.1 · Combined warnings

A possible brand typo alongside a password form targeting another hostname
remains **Suspicious** on its own. High Risk requires additional evidence
such as a sign-in mismatch, conflicting claims, recognized urgency, an
insecure page or an external password route using HTTP or GET.
A separate same-host form cannot supply that route evidence. A different host alone can be legitimate, including
a sign-in provider or subdomain. This rule cannot establish who controls it.
The popup also explains which clue strengthened a sign-in identity warning.
No new permissions, network requests or field values are needed.

### Phase 7.3 · Sign-in provider context

After **Check page**, the popup can explain a matching sign-in origin or
ask you to verify a different password recipient. This information never
reduces risk. See [provider checks and limits](docs/page-check.md).

### Phase 7.2 · Explain password exposure

The popup now labels a Suspicious verdict based solely on insecure account
transport or form submission as **Connection risk** or **Password exposure risk**.
The amber warning and advice remain. A legitimate site can also mishandle a
password. Mixed warnings retain their original heading and show exposure
separately. The detection rules and historical benchmark counts stay unchanged.
See [the local checks](docs/page-check.md).

### Phase 7.1 · Review missed cases and false alarms

Run `npm run review:page` and open `reports/page-review.html`. The
[review guide](docs/page-review.md) explains why each missed case in the
32 fictional scenarios shares detection evidence with a legitimate case.
The review separates exposure warnings from pressure-related false alarms
and keeps unresolved cases visible. The live rules stay unchanged.

### Phase 6.8 · Validate the page check

Run `npm run validate:page` from the project root and open
`reports/page-validation.html`. The [validation guide](docs/page-validation.md)
explains the paired decisions, JSON output, unknown cases and timing method.

On 32 fictional cases, adding a simulated page check raised phishing warnings
from 2 to 12 and false alarms from 1 to 5. Three results were Unknown.
This offline exercise uses the extension rules with simulated browser objects.
It cannot estimate real-world accuracy or Chrome popup speed.

### Phase 6.7 · Read the popup

The verdict, hostname, main reason and recommended action appear together.
The scope line shows whether a page check contributed. The optional **Check page**
button works even with **Page details** closed. Expand the row for field counts,
sign-in indicators, form destinations and limitations.

Expand **Security findings** to see why Zeroveyl warned. Each row identifies its
source. The number counts findings, not risk points. **Domain intelligence** shows
the registrable domain when available. Expand it to review any suspected brand and
the disclosure for the optional registry lookup. **Settings** opens settings.

### Phase 6.6 · Combine address and page warnings

Open the popup on a regular web page. Under **Page details**, choose **Check page**.
Zeroveyl shows the document type, loading state, HTTP or HTTPS and whether Chrome
reports a secure context. The popup shows the original address result alongside
the combined verdict. For example, a password page requesting a recovery phrase
can raise the verdict to **High Risk**. An exact local list match keeps **Reported
Phishing**. The new rules are provisional. A low rating cannot establish safety.
Page checks are opt-in and run locally with the existing permissions.

The same click counts password fields in the main document, the distinct forms
that own them and any fields without a form. For each form, the popup compares
the default destination with the page and shows the protocol and method.
It never reads field values or submits a form. Scripts or submit buttons can
change the destination. Try the eight local cases at `http://127.0.0.1:8080/forms/post`
after running `npm run lab`.

When a password field is present, the same click checks the page title and first
`h1` for short English sign-in phrases. The check runs locally, and raw text stays
in the document. The popup compares the named service with the page hostname.
The catalog is limited. A mismatch merits review, and a match alone cannot
establish trust. Try the local examples at `http://127.0.0.1:8080/identity`.

The same title and heading check recognizes selected English phrases that
create urgency, threaten account lockout or request a card PIN or wallet recovery
phrase. A one-time code field hint can trigger a reminder even on a page without
a password field. Try all eight examples at `http://127.0.0.1:8080/signals`.
No passwords, PINs, codes or recovery phrases are needed.

See the [page check guide](docs/page-check.md) for permissions, privacy and a local test.

### Optional domain age

The Registration Data Access Protocol (RDAP) provides structured registration data. Open the extension on a public website such as [example.com](https://example.com/). In **Domain intelligence**, review the registry name and domain shown. Choose **Check domain age** only if you want to share that domain with that registry. The registration event for example.com currently reports 14 August 1995 UTC.

- Opening the popup runs only local checks. The age button makes a single HTTPS request to the listed registry. The registry receives the registrable domain and can see your public IP and ordinary request metadata. The extension omits the visited subdomain, path, query, fragment, referrer and cookies. It stores no age results. Closing the popup discards the result.
- Zeroveyl uses the domain object's initial registration event. The age of a registration can differ from the age of a website, business or current owner. Date comparisons use completed 24-hour days. A recent registration is weak evidence on its own.
- In this preview a registration under 30 days old raises **Suspicious** to **High Risk** only alongside an existing brand impersonation finding. The threshold is a provisional heuristic. Other verdicts stay unchanged, including exact matches. Old domains can be compromised.
- IP addresses, private hosting suffixes and unsupported names are skipped. A failed request, blocked cross-origin response, redirect, missing date, rate limit or five-second timeout leaves the local assessment in place. The extension performs no automatic retries.
- Registry selection uses a bundled [IANA directory](https://data.iana.org/rdap/dns.json). Its 2 December 2026 snapshot has HTTPS mappings for 1,203 top-level domains. An entry does not guarantee a successful lookup. The snapshot has no entry for `.lk`. Local checks for Sri Lankan domains still work.

Maintainers can refresh the directory from a local copy of the official snapshot with `node scripts/prepareRdap.js path/to/dns.json`. Check the publication date and all endpoint changes before rebuilding. Update the notices and coverage documentation when refreshing the data. See [RFC 9224](https://www.rfc-editor.org/rfc/rfc9224) for registry discovery and [RFC 9083](https://www.rfc-editor.org/rfc/rfc9083) for response fields.

### Optional local list

A list is optional. The popup always runs the URL and domain rules. The following check runs offline against 10,003 synthetic records. It needs no API key and makes no changes to the active list.

```powershell
npm run check:feed -- --demo
```

Expected results are 10,000 unique URLs, 2 skipped rows, 1 duplicate and a passing sample match. Skipped rows are invalid, unverified, offline or otherwise ineligible. Duplicates are counted among eligible rows only.

#### Check a file without importing it

1. Review [PhishTank's developer information](https://phishtank.org/developer_info.php) and [terms](https://phishtank.org/terms.php). Use a current official `online-valid.json` or `online-valid.json.gz` export. Keep it outside the repository. Leave entries as data and never open the listed sites.
2. In the popup choose **Settings**, choose the file and click **Check file**. The preview shows counts and tests one matching entry in memory. **Cancel** discards the preview. **Import list** replaces the active list only after a successful check. Open the popup again to use it. **Remove list** clears the stored snapshot.
3. You can run the same check from PowerShell with a file in Downloads. Adjust the filename for an uncompressed export.

```powershell
npm run check:feed -- "$HOME\Downloads\online-valid.json.gz"
```

The command reports counts, format, size, time and whether a sample lookup succeeded. It never modifies extension storage. The check demonstrates that a record survives parsing, normalization and lookup. It cannot establish who created a file or whether its reports are accurate.

For manual downloads, if the provider responds with HTTP 429, respect its retry guidance and wait. Do not import a downloaded error page. The synthetic demo works while a provider is unavailable.

#### Import rules

- Trust the source before importing. Zeroveyl cannot authenticate a user-selected file. No feed or key is bundled.
- The importer accepts a UTF-8 JSON array of up to 250,000 rows. Both the input and the expanded data are limited to 128 MiB. The gzip header is detected from the file contents. Only HTTP(S) records marked both `verified: "yes"` and `online: "yes"` are eligible. Invalid records and addresses with embedded credentials are skipped. An empty or failed import leaves the old list in place.
- The local freshness limit is 24 hours from the file's modification time. This is a proxy for age. It cannot prove when the provider generated the data. The optional updater uses the provider’s Last-Modified timestamp instead.
- The browser normalizes the URL before hashing. The scheme, non-default port, path, query and fragment all matter. A report on one path does not apply to an entire domain.

| List check | Popup behavior |
| --- | --- |
| Exact match | **Reported Phishing** with the original rule findings preserved |
| No match or no import | Original local verdict. A miss cannot establish safety. |
| Expired list, storage error or timeout | **Unknown** unless local rules already indicate **Suspicious** or **High Risk** |
| Unsupported page | **Unknown** without a list lookup |

### Optional session updates

Open the popup and choose **Settings**. The new **Follow a local cache** section can read one hash file while this Settings tab stays open. Only use a trusted file. A separate Node.js 24 helper downloads and validates PhishTank snapshots. It has no access to your tabs. Opening the extension never starts a download.

#### Run the offline checks

Run the following command from the project folder. It uses temporary files and simulated HTTP responses. The expected stages are `updated`, `unchanged`, `limited` and `waiting`. It never contacts the provider or touches your active list.

```powershell
npm run update:feed -- --demo
```

For an optional browser test use a separate Chrome profile with no important list. Build and reload the extension. Run `npm run update:feed -- --demo-one`. In **Settings** click **Choose cache** and open `%USERPROFILE%\ZeroveylCache\demo\list.zv.json`. Check the count of one. **Cancel** leaves the list alone. **Use and follow** replaces the active list. Keep that Settings tab open and run `npm run update:feed -- --demo-two` in PowerShell. The count should increase to two on the next check. The first synthetic entry uses the loopback training URL below. The second uses the reserved test domain `example.test`. Each command replaces only the dedicated demo cache on disk.

Use the **Choose cache** button for `list.zv.json`. The PhishTank import button accepts raw exports only. If Chrome refuses the original folder, cancel the picker. Run the demo command again and use the new path printed by the helper. Choose only a trusted local folder. To use another folder in the current PowerShell session, set `$env:ZEROVEYL_CACHE_DIR = "$HOME\Downloads\ZeroveylCache"` before running either demo command. Use the same folder for both commands. The live schedule and lock remain under `%USERPROFILE%\.zeroveyl\phishtank`, even when the output folder changes. A current rate limit still applies.

Chrome checks the selected file about once a minute. Background tabs can be throttled. **Stop following** or closing Settings leaves the last successful list in place. **Remove list** also clears that list in the extension. Neither action deletes the file on disk or stops a separate Node process. After reloading Settings, select the cache again. If the browser blocks file access, invalidates the handle during file replacement or lacks the picker API, reselect the file or use the ordinary JSON import. A damaged file or revoked access stops following. The popup reads the last saved list whenever you reopen it.

#### Live mode for developers

Check the [provider documentation](https://phishtank.org/developer_info.php) and [current terms](https://phishtank.org/terms.php) first. Use only your own authorized PhishTank application key. Keep it out of the repository, command arguments, screenshots, terminal history and chat. The helper reads the process environment variable `ZEROVEYL_PHISHTANK_KEY`. A local secret manager can supply it. The provider receives your IP address, the key in the required HTTPS path and a descriptive User-Agent. Avoid HTTP debug logging. The browser extension never receives the key.

- `npm run update:feed -- --once` checks once if due. `npm run update:feed -- --watch` checks while that terminal process is running. Ctrl+C stops the helper. No persistent OS service is installed.
- Choose `%USERPROFILE%\ZeroveylCache\phishtank\list.zv.json` in Settings after a successful update. Keep both the terminal and Settings open for automatic imports. The demo and live files are separate. Nothing gets published to GitHub.
- The helper contacts only the fixed HTTPS download host `data.phishtank.com`. It checks the ETag with HEAD at most hourly, skips an unchanged cached file and otherwise requests the gzip JSON export. It refuses redirects. A 429 pauses checks according to Retry-After with a one-hour minimum, or for a day without that header. The schedule survives restarts. Respect any longer provider restrictions.
- Missing, future, expired or invalid Last-Modified headers prevent publication. A list expires after 24 hours even if its ETag is unchanged. The helper validates the original feed, hashes eligible URLs in memory and publishes the new cache by replacing a temporary file. The schedule stores the next allowed time, a source date and digests of the ETag and cache. A digest checks consistency with the local schedule. It cannot authenticate a file someone else controls.
- A failed request or invalid response leaves the previous cache in place. A stopped process may leave an empty `updating.lock` directory after a forced shutdown. Check for a running helper before removing an abandoned lock. Keep the schedule in place. An error or missing provider key never disables manual import.
- Live provider availability, response headers and access limits vary. The offline demo exercises simulated provider behavior. It cannot verify current live service compatibility.

### Test the actual popup locally

For a test profile with no existing imported list, run `npm run lab` to start the harmless loopback site. Save the following synthetic JSON outside the project, choose **Settings**, **Check file** and **Import list** and visit `http://127.0.0.1:8080/training`. Open the popup to see **Reported Phishing**. At `http://127.0.0.1:8080/other` the list should miss, although local rules may warn about HTTP, an IP address and a non-standard port. Remove the test list and stop the server with Ctrl+C.

```json
[{"url":"http://127.0.0.1:8080/training","verified":"yes","online":"yes"}]
```

### Evaluate the detector offline

Use Node.js 24. In PowerShell, run the following from the project folder after installing dependencies.

```powershell
npm test
npm run build
npm run evaluate
Start-Process .\reports\evaluation.html
```

The command creates a self-contained HTML report and a JSON summary in the ignored `reports` folder. It reads the built manifest and sizes the eight expected extension files. Rebuild after source changes. It never needs an API key, imported browser list, live feed or browser history.

#### What the numbers mean

The built-in set contains 48 handpicked scenarios in eight groups. Half represent benign use, including login pages and local development servers. Half simulate phishing, including a group of ordinary-looking pages whose content is assumed to be deceptive. These are hypothetical labels, including for strings that resemble existing domains. Some cases overlap with the project's tests. Use the inputs only as offline text. This exercise measures behavior on the chosen scenarios and cannot establish real-world accuracy or identify actual phishing sites.

- The classifier runs URL and domain rules alone. Exact list matches and optional registry dates are excluded from the classification metrics. This keeps the evaluation independent of the synthetic cache.
- Suspicious and High Risk count as warnings. A warning on a simulated threat is a true positive (TP). A warning on a benign entry is a false positive (FP). Low Risk on a simulated threat is a false negative (FN). Low Risk on a benign entry is a true negative (TN).
- Coverage is the classified fraction. Unknowns are reported separately. The six metrics use only classified cases. An undefined rate displays as N/A.

| Metric | Calculation |
| --- | --- |
| Accuracy | (TP + TN) / classified |
| Precision | TP / (TP + FP) |
| Recall | TP / (TP + FN) |
| False positive rate | FP / (FP + TN) |
| False negative rate | FN / (TP + FN) |
| F1 score | 2TP / (2TP + FP + FN) |

Expand **Review individual cases** in the demo report to see the case numbers. Count from one in `scripts/evaluation/cases.js`. Review the scenario and its context before considering rule changes. Keep a separate, independent sample for evaluating any changes.

#### Reproduce the external benchmark

The URL and domain rules at `b3ffa95` warned on 22 of 5,000 phishing examples in a balanced 10,000-address sample from UCI PhiUSIIL. Phase 4.8 raised that count to 27 on the same sample. All five new warnings concern HTTP account paths. Coverage remains very limited. See the [external evaluation](docs/external-evaluation.md) for the protocol, limitations and Windows instructions.

#### Phase 4.9 · Held-out validation

Run `npm run validate:holdout -- "$csv"` with the original UCI CSV. The unchanged Phase 4.8 rules warned on **36 of 5,000** phishing examples from a different set of domain groups. Seven of the eight additional warnings over Phase 4.7 involved HTTP account pages. The [validation protocol and results](docs/holdout.md) explain the limited coverage, the separate fictional controls and the distinction between connection security and phishing.

#### Optional independent labels

Keep private data outside the repository. Use an authorized and independently labeled UTF-8 JSON array with a filename ending in `.labels.json`. Use one object per entry with `url` and `label` fields. Both `benign` and `phishing` labels are required. Include distinct HTTP(S) URLs only. Avoid personal data, credentials and access tokens. The command accepts up to 10,000 rows, 4,096 characters per URL and 8 MiB per file. It rejects repeated normalized addresses. Track source, collection dates, provenance, group related domains and split by time before evaluating. Do not tune on this held-out set.

```powershell
npm run evaluate -- "$HOME\Downloads\sample.labels.json"
Start-Process .\reports\local-evaluation.html
```

Private runs summarize predictions without including the input path, URLs, labels per row or case IDs in the report. Only the classification metrics use the supplied data. File names passed on the command line can appear in shell history. Check the exit code and report timestamp to avoid reading an old result after an error.

#### Timing, storage and privacy scope

For performance, the same 48 development scenarios run once to warm up, followed by ten rounds per variant. The order alternates each round. The report compares rule checks with the combined analyzer using a separate 10,000-entry in-memory list. The timings use the nearest-rank median and 95th percentile. Variability is normal. The import measurement includes generating fixtures and hashing them. The heap delta is an estimate from Node after garbage collection, not a Chrome memory measurement. Cache bytes cover the serialized file. The extension footprint excludes Node packages and generated reports.

Five checks inspect manifest permissions, lookup arguments, synthetic cache text, a simulated RDAP request and calls to global fetch. These checks have limited scope. They cannot prove that the browser sends no traffic. For a browser check, load the new build in a test profile, inspect the popup's Network panel, clear it and reload the popup on example.com. Exclude local extension assets when reviewing external requests. Observe the difference before and after a deliberate **Check domain age** click. A lookup shares the registrable domain and IP address with the registry. Keep network logs private.

### Privacy and limitations

The extension requests `activeTab` and `scripting` by default. Optional automatic warnings request persistent HTTP and HTTPS site access until removed. **Check page** checks document properties, password field counts, one-time code hints and default form destinations locally. On password pages it also checks the title and first heading. Raw text and form destination URLs stay in the document. Closing the popup discards the result. It stores SHA-256 hashes of list entries, their unique count and the source timestamp in extension-local IndexedDB. A followed cache also has a random update ID to prevent stale writes from other tabs. Zeroveyl keeps the selected file handle in memory only. The optional helper stores hashes, counts, dates, format and schedule metadata outside the project under the user’s home directory. The original download stays wherever you saved it. Hashes can be compared against guessed URLs and do not encrypt the list. Zeroveyl keeps no browsing history or log of lookup results. URL and phishing-list checks stay local. The optional age button discloses the registrable domain to its registry as explained above.

Exact matching can miss modified URLs and new threats. The brand database and Unicode mappings are limited. Both false positives and false negatives are possible. The automated tests exercise behavior on controlled inputs and do not measure real-world detection accuracy.

### Developer

Yevidu Dissanayake

GitHub: https://github.com/YeviduYashmika
### Appearance

Select Light or Dark in the popup or Settings. The button names the mode you
can switch to. The choice is saved locally in the extension’s IndexedDB and
applies to new automatic warnings. Existing warnings keep their original
colors. Dark is the default and fallback if the preference is unavailable.
The setting does not change website colors or the separate security lab.
