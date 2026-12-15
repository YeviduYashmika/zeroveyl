// Zeroveyl - Popup Controller

import { analyzeURL } from "../detection/urlAnalyzer.js";
import { classifyRisk } from "../detection/riskEngine.js";

const RISK_SYMBOLS = {
    low: "M8 12l3 3 5-6",
    suspicious: "M12 7v6 M12 17h.01",
    high: "M9 9l6 6 M15 9l-6 6",
    unknown: "M12 8v4 M12 16h.01"
};

// Render security assessment
function renderAssessment(assessment, hostname) {

    const verdictPanel =
        document.getElementById("verdict-panel");

    const riskStatus =
        document.getElementById("risk-status");

    const websiteDomain =
        document.getElementById("website-domain");

    const riskDescription =
        document.getElementById("risk-description");

    const findingsList =
        document.getElementById("security-findings");

    const recommendation =
        document.getElementById("recommendation");

    const riskSymbol =
        document.getElementById("risk-symbol");

    // Update security verdict
    verdictPanel.className =
        `panel verdict-panel ${assessment.level}`;

    riskStatus.textContent = assessment.verdict;

    websiteDomain.textContent = hostname;

    riskDescription.textContent =
        assessment.description;

    riskSymbol.setAttribute(
        "d",
        RISK_SYMBOLS[assessment.level] ||
        RISK_SYMBOLS.unknown
    );

    // Update recommended action
    recommendation.textContent =
        assessment.recommendation;

    recommendation.className = assessment.level;

    // Remove previous findings
    findingsList.replaceChildren();

    // Handle empty findings
    if (assessment.findings.length === 0) {

        const isUnknown =
            assessment.level === "unknown";

        const item = document.createElement("li");

        const marker = document.createElement("span");

        marker.className = isUnknown
            ? "finding-marker unknown"
            : "finding-marker clear";

        marker.textContent = isUnknown ? "?" : "✓";

        const message = document.createElement("span");

        message.textContent = isUnknown
            ? "URL security analysis unavailable."
            : "No suspicious URL indicators detected.";

        item.append(marker, message);
        findingsList.appendChild(item);

        return;
    }

    // Display detected security indicators
    for (const finding of assessment.findings) {

        const item = document.createElement("li");

        const marker = document.createElement("span");

        marker.className =
            `finding-marker ${finding.severity}`;

        marker.textContent = "!";

        const message = document.createElement("span");

        message.textContent = finding.message;

        item.append(marker, message);
        findingsList.appendChild(item);
    }
}

// Analyze currently active website
document.addEventListener("DOMContentLoaded", async () => {

    const versionElement =
        document.getElementById("extension-version");

    versionElement.textContent =
        `Version ${chrome.runtime.getManifest().version}`;

    try {

        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab || !tab.url) {

            renderAssessment(
                classifyRisk(null),
                "Website unavailable"
            );

            return;
        }

        // Run URL analysis
        const analysis = analyzeURL(tab.url);

        // Generate security verdict
        const assessment = classifyRisk(analysis);

        // Display security assessment
        renderAssessment(
            assessment,
            analysis.hostname || "Unsupported page"
        );

    } catch {

        renderAssessment(
            classifyRisk(null),
            "Analysis unavailable"
        );

        console.error("Zeroveyl: URL analysis failed.");

    }

});