import { setupTheme } from "../theme.js";
setupTheme();
// Zeroveyl - Popup Controller

import { assessWebsite } from "../detection/assessWebsite.js";
import { createVerdictSession } from "./verdictSession.js";
import { setupPageCheck } from "./pageCheck.js";
import { setupRegistration } from "./registration.js";
import { readBucket } from "../intel/store.js";
import { renderAssessment } from "./assessmentView.js";
import { classifyRisk } from "../detection/riskEngine.js";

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

            if (!tab || !tab.url) {

                renderAssessment(
                    document, classifyRisk(null),
                    "Website unavailable"
                );

                return;
            }

            const session = createVerdictSession((result, analysis, listStatus, scope, snapshot) => {
                if (!result) {
                    document.getElementById("check-age").hidden = true;
                    renderAssessment(document, { ...classifyRisk(null),
                        description: "This result no longer applies to the active page.",
                        recommendation: "Reopen Zeroveyl to check the current page."
                    }, "Page changed", null, "skipped", scope);
                    return;
                }
                if (analysis.status !== "analyzed") {
                    renderAssessment(document, { ...result,
                        description: "Zeroveyl cannot check this address.",
                        recommendation: "Open a regular HTTP or HTTPS page to run the checks."
                    }, "Unsupported page", null, "skipped", "Address unavailable");
                    return;
                }
                renderAssessment(document, result, analysis.hostname, analysis, listStatus, scope,
                    snapshot, snapshot ? new URL(tab.url).origin : null);
            });

            // Observe navigation before waiting for the optional list lookup.
            try {
                setupPageCheck(tab, chrome, document, 3000, session.onPage);
            } catch {
                document.getElementById("inspect-page").hidden = true;
            }
            const address = await assessWebsite(tab.url, readBucket);
            if (!session.setAddress(address)) return;
            try {
                setupRegistration(tab, address.analysis, address.assessment, session.setAge);
            } catch {
                document.getElementById("check-age").hidden = true;
            }

        } catch {

            renderAssessment(
                document, classifyRisk(null),
                "Analysis unavailable"
            );

            console.error(
                "Zeroveyl: Website analysis failed."
            );
        }
    }
);