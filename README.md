# Zeroveyl

**Unmask deception. Secure every click.**

Zeroveyl is a lightweight, privacy-focused browser extension designed to identify potential phishing threats through explainable, rule-based security analysis.

## Current Version

v0.2.0 — URL Analysis Engine

## Implemented Features

- URL security analysis
- HTTP connection detection
- IPv4 and IPv6 address detection
- Suspicious keyword detection
- Excessive URL length detection
- Misleading URL user information detection
- Excessive hostname depth detection
- Non-standard port detection
- URL obfuscation detection
- Explainable threat classification
- Dynamic security verdict interface
- Security findings and recommended actions
- Local, privacy-focused processing

## Threat Classification

| Verdict | Description |
|---|---|
| Low Risk | No strong phishing indicators detected |
| Suspicious | Potential security concerns detected |
| High Risk | Multiple concerning URL indicators detected |
| Unknown | Security analysis unavailable |

Zeroveyl uses internal risk calculations while presenting meaningful security verdicts rather than numerical scores.

## Technology Stack

- JavaScript (ES Modules)
- HTML5
- CSS3
- Chrome Extension Manifest V3
- Chrome Extension APIs
- Node.js
- Git and GitHub

## Architecture

- `detection/urlAnalyzer.js` — URL security analysis
- `detection/riskEngine.js` — Threat classification
- `popup/` — User interface and extension controller
- `tests/` — Automated tests and controlled security lab

## Installation

1. Clone this repository.
2. Open Google Chrome.
3. Navigate to `chrome://extensions`.
4. Enable Developer Mode.
5. Select Load unpacked.
6. Select the Zeroveyl project directory.
7. Pin Zeroveyl to the Chrome toolbar.

## Security Testing

The project includes 22 automated unit tests and a controlled local security testing environment.

Run automated tests:

```bash
npm test
```

Start the local security lab:

```bash
npm run lab
```

## Privacy

Current security analysis is performed locally within the browser. Website URLs are not transmitted to external services by the detection engine. Zeroveyl does not collect passwords or personal information.

## Development Roadmap

- [x] Project initialization
- [x] URL analysis engine
- [ ] Domain impersonation detection
- [ ] Threat intelligence integration
- [ ] Webpage content analysis
- [ ] Advanced threat classification
- [ ] Real-time protection
- [ ] Comprehensive security evaluation
- [ ] Final documentation and release

## Limitations

Zeroveyl is currently an experimental cybersecurity project. Its assessments are based on URL indicators and do not guarantee website safety. False positives and false negatives are possible.

The current version performs analysis when the extension popup is opened.

## Developer

Yevidu Dissanayake

Cybersecurity project focused on phishing detection, secure software development and explainable threat analysis.
