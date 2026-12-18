# Zeroveyl · Phase 4 development preview

Zeroveyl is a lightweight, privacy-focused browser extension designed to identify potential phishing indicators through explainable, rule-based security analysis.

This branch adds an optional local phishing list to the v0.3.0 rules. The extension checks the active tab when you open the popup. It does not monitor other tabs or block navigation.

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

### Install the extension

1. Run `npm run build` to generate the extension in `dist`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select `dist`. If that folder is already loaded, click **Reload** on the existing extension.
4. Open the popup on a web page. Without an imported list it uses the Phase 3 rules alone.

### Optional local list

Obtain a current, uncompressed `online-valid.json` from the [PhishTank developer page](https://phishtank.org/developer_info.php) subject to [the provider's terms](https://phishtank.org/terms.php). Keep the file outside this repository. In the popup choose **Manage list**, select the file and click **Import list**. Reopen the popup to check the active page. **Remove list** clears the stored snapshot.

- Trust the source before importing. Zeroveyl cannot authenticate a user-selected file. No feed or key is bundled.
- The importer accepts a JSON array up to 128 MiB and 250,000 rows. Only HTTP(S) records marked both `verified: "yes"` and `online: "yes"` are eligible. Invalid records and addresses with embedded credentials are skipped. An empty or failed import leaves the old list in place.
- The local freshness limit is 24 hours from the file's modification time. This is a proxy for age. It cannot prove when the provider generated the data. Updates are manual.
- The browser normalizes the URL before hashing. The scheme, non-default port, path, query and fragment all matter. A report on one path does not apply to an entire domain.

| List check | Popup behavior |
| --- | --- |
| Exact match | **Reported Phishing** with the original rule findings preserved |
| No match or no import | Original local verdict. A miss cannot establish safety. |
| Expired list, storage error or timeout | **Unknown** unless local rules already indicate **Suspicious** or **High Risk** |
| Unsupported page | **Unknown** without a list lookup |

### Test the actual popup locally

For a test profile with no existing imported list, run `npm run lab` to start the harmless loopback site. Save the following synthetic JSON outside the project, import it via **Manage list** and visit `http://127.0.0.1:8080/training`. Open the popup to see **Reported Phishing**. At `http://127.0.0.1:8080/other` the list should miss, although local rules may warn about HTTP, an IP address and a non-standard port. Remove the test list and stop the server with Ctrl+C.

```json
[{"url":"http://127.0.0.1:8080/training","verified":"yes","online":"yes"}]
```

### Privacy and limitations

The extension requests only `activeTab`. It stores SHA-256 hashes of list entries, their unique count and the file timestamp in extension-local IndexedDB. The original download stays wherever you saved it. Hashes can be compared against guessed URLs and do not encrypt the list. Browsing history, scanned addresses and lookup results are never saved by Zeroveyl or sent to a reputation service.

Exact matching can miss modified URLs and new threats. The brand database and Unicode mappings are limited. Both false positives and false negatives are possible. The automated tests exercise behavior on controlled inputs and do not measure real-world detection accuracy.

### Developer

Yevidu Dissanayake

GitHub: https://github.com/YeviduYashmika