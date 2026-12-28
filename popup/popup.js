// Zeroveyl - Popup Controller

import { assessWebsite } from "../detection/assessWebsite.js";
import { setupPageCheck } from "./pageCheck.js";
import { setupRegistration } from "./registration.js";
import { readBucket } from "../intel/store.js";
import { listMessages } from "../intel/phishtank.js";

import {
    classifyRisk
} from "../detection/riskEngine.js";

const RISK_SYMBOLS = {
    low: "M8 12l3 3 5-6",
    suspicious: "M12 7v6 M12 17h.01",
    high: "M9 9l6 6 M15 9l-6 6",
    unknown: "M12 8v4 M12 16h.01"
};

// Render domain intelligence
function renderDomainIntelligence(analysis) {

    const domainPanel =
        document.getElementById("domain-panel");

    const registrableDomain =
        document.getElementById("registrable-domain");

    const brandDetails =
        document.getElementById("brand-details");

    const suspectedBrand =
        document.getElementById("suspected-brand");

    const officialDomains =
        document.getElementById("official-domains");

    // Reset previous domain information
    domainPanel.hidden = true;
    brandDetails.hidden = true;

    registrableDomain.textContent = "";
    suspectedBrand.textContent = "";
    officialDomains.replaceChildren();

    if (!analysis?.domainInfo?.registrableDomain) {
        return;
    }

    domainPanel.hidden = false;

    registrableDomain.textContent =
        analysis.domainInfo.registrableDomain;

    // Find the strongest brand-related evidence
    const brandFinding = analysis.findings.find(
        finding =>
            finding.source === "domain" &&
            finding.brand
    );

    if (!brandFinding) {
        return;
    }

    brandDetails.hidden = false;

    suspectedBrand.textContent =
        brandFinding.brand;

    for (const domain of brandFinding.officialDomains || []) {

        const item = document.createElement("li");

        item.textContent = domain;

        officialDomains.appendChild(item);
    }
}

// Render security assessment
function renderAssessment(
    assessment,
    hostname,
    analysis = null,
    listStatus = "skipped"
) {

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

    document.getElementById("list-status").textContent = listMessages[listStatus];

    // Update verdict
    verdictPanel.className =
        `panel verdict-panel ${assessment.level}`;

    riskStatus.textContent =
        assessment.verdict;

    websiteDomain.textContent =
        hostname;

    riskDescription.textContent =
        assessment.level === "low"
            ? "The address checks found no strong warning. Review Page details separately."
            : assessment.description;

    riskSymbol.setAttribute(
        "d",
        RISK_SYMBOLS[assessment.level] ||
        RISK_SYMBOLS.unknown
    );

    // Update recommendation
    recommendation.textContent =
        assessment.recommendation;

    recommendation.className =
        assessment.level;

    // Render domain identity information
    renderDomainIntelligence(analysis);

    // Clear previous findings
    findingsList.replaceChildren();

    // Handle empty findings
    if (assessment.findings.length === 0) {

        const isUnknown =
            assessment.level === "unknown";

        const item =
            document.createElement("li");

        const marker =
            document.createElement("span");

        marker.className = isUnknown
            ? "finding-marker unknown"
            : "finding-marker clear";

        marker.textContent = isUnknown
            ? "?"
            : "\u2713";

        const message =
            document.createElement("span");

        message.textContent = isUnknown
            ? "No additional findings available."
            : "No suspicious indicators detected by local analysis.";

        item.append(marker, message);

        findingsList.appendChild(item);

        return;
    }

    // Display security findings
    for (const finding of assessment.findings) {

        const item =
            document.createElement("li");

        const marker =
            document.createElement("span");

        marker.className =
            `finding-marker ${finding.severity}`;

        marker.textContent = "!";

        const message =
            document.createElement("span");

        message.textContent =
            finding.message;

        item.append(marker, message);

        findingsList.appendChild(item);
    }
}

// Analyze the currently active website
document.addEventListener(
    "DOMContentLoaded",
    async () => {

        const versionElement =
            document.getElementById(
                "extension-version"
            );

        const manifest = chrome.runtime.getManifest();
        versionElement.textContent = `Version ${manifest.version_name || manifest.version}`;

        document.getElementById("manage-list").addEventListener("click", () => {
            chrome.runtime.openOptionsPage();
        });

        try {

            const [tab] = await chrome.tabs.query({
                active: true,
                currentWindow: true
            });

            // The optional check has its own failure state and never gates URL analysis.
            try {
                setupPageCheck(tab);
            } catch {
                document.getElementById("inspect-page").hidden = true;
            }

            if (!tab || !tab.url) {

                renderAssessment(
                    classifyRisk(null),
                    "Website unavailable"
                );

                return;
            }

            const { analysis, assessment, listStatus } =
                await assessWebsite(tab.url, readBucket);

            // Render combined results
            renderAssessment(
                assessment,
                analysis.hostname || "Unsupported page",
                analysis,
                listStatus
            );

            setupRegistration(tab, analysis, assessment, updated => {
                renderAssessment(updated, analysis.hostname, analysis, listStatus);
            });

        } catch {

            renderAssessment(
                classifyRisk(null),
                "Analysis unavailable"
            );

            console.error(
                "Zeroveyl: Website analysis failed."
            );
        }
    }
);