## Zeroveyl v0.3.0 – Domain Intelligence

Zeroveyl is a lightweight, privacy-focused browser extension designed to identify potential phishing indicators through explainable, rule-based security analysis.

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

### Installation from Source

1. Clone the repository.
2. Install dependencies using `npm ci`.
3. Generate the browser bundle using `npm run build`.
4. Open `chrome://extensions`.
5. Enable Developer Mode.
6. Select Load unpacked.
7. Select the Zeroveyl project directory.

### Automated Testing

Run `npm test` to execute the automated test suite.

### Security Laboratory

Run `npm run build:lab` to generate the laboratory bundle.

Open `lab/lab.html` through a local HTTP server to analyze simulated URLs without visiting potentially malicious websites.

### Privacy

Website analysis is performed locally. The current implementation does not transmit analyzed URLs, browsing history, passwords or personal information to external services.

### Limitations

Zeroveyl uses heuristic detection and does not guarantee website safety. False positives and false negatives are possible.

The current version performs on-demand analysis when the extension popup is opened. Continuous protection, external threat intelligence and webpage content analysis are planned for future releases.

The trusted brand database and Unicode confusable character mappings are not exhaustive.

### Developer

Yevidu Dissanayake

GitHub: https://github.com/YeviduYashmika