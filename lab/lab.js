// Zeroveyl - Controlled Security Laboratory

import { addressFeatures, featureText } from "../detection/addressFeatures.js";
import { applyDomainAge } from "../detection/domainAge.js";
import { assessWebsite } from "../detection/assessWebsite.js";
import { listMessages, parseList } from "../intel/phishtank.js";

import {
    TRUSTED_BRANDS
} from "../data/trustedBrands.js";

// Reserved domain, in memory only. Never bundled into the extension.
const simulatedURL = "https://example.test/training";
async function simulatedBucket(index) {
    const rows = [{ url: simulatedURL, verified: "yes", online: "yes" }];
    const file = new File([JSON.stringify(rows)], "simulation.json");
    const { meta, buckets } = await parseList(file);
    return { meta, hashes: buckets[index] };
}

const TEST_CASES = [
    {
        name: "List match (demo)",
        url: simulatedURL
    },
    {
        name: "Same host, different path",
        url: "https://example.test/other"
    },
    {
        name: "Normal Website",
        url: "https://example.com"
    },
    {
        name: "Official Brand",
        url: "https://accounts.google.com"
    },
    {
        name: "Typosquatting",
        url: "https://gooogle.com"
    },
    {
        name: "Visual Substitution",
        url: "https://g00gle.com"
    },
    {
        name: "Unicode Homograph",
        url: "https://\u0430pple.com"
    },
    {
        name: "Brand Domain Mismatch",
        url: "https://paypal.net"
    },
    {
        name: "Brand + Login",
        url: "https://paypal-login.com"
    },
    {
        name: "Misleading Subdomain",
        url: "https://paypal.com.example.org"
    },
    {
        name: "Combined Indicators",
        url: "http://g00gle.com"
    },
    {
        name: "Misleading User Information",
        url: "https://paypal.com@example.org"
    },
    {
        name: "False Positive Check",
        url: "https://pineapple.com"
    },
    {
        name: "Unsupported Page",
        url: "chrome://settings"
    }
];

const input = document.getElementById("test-url");
const result = document.getElementById("result");
const presets = document.getElementById("presets");

function addText(tag, content, className = "") {

    const element = document.createElement(tag);

    element.textContent = content;
    element.className = className;

    result.appendChild(element);

    return element;
}

function showFeatures(address, analysis) {
    const flags = addressFeatures(address);
    const panel = addText("section", "", "study");
    const title = document.createElement("h3");
    title.textContent = "Phase 4.8 · Address patterns";
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = flags === null
        ? "Preview skipped. Use a short web address without embedded credentials."
        : analysis.correlation
            ? "A combination raised the local verdict from Low Risk to Suspicious. See Security Findings above."
            : "No extra warning from pattern combinations. Individual clues can appear on legitimate sites.";
    panel.append(title, note);
    if (flags === null) return;
    if (!flags.length) {
        const empty = document.createElement("p");
        empty.textContent = "None of these patterns matched.";
        panel.append(empty);
        return;
    }
    const list = document.createElement("ul");
    for (const key of flags) {
        const item = document.createElement("li");
        item.textContent = featureText[key];
        list.append(item);
    }
    panel.append(list);
}

let latestRequest = 0;

async function runAnalysis() {
    const request = ++latestRequest;
    result.replaceChildren();

    try {

        const address = input.value.trim();
        const selected = document.getElementById("simulated-age").value;
        const { analysis, assessment: local, listStatus } =
            await assessWebsite(address, simulatedBucket);
        if (request !== latestRequest) return;

        const days = selected && analysis.domainInfo?.registrableDomain ? Number(selected) : null;
        const assessment = applyDomainAge(local, days);
        addText("strong", "SIMULATION · " + listMessages[listStatus], "muted");
        if (days !== null) {
            addText("p", `Fictional age of ${days} days. No registry was contacted.`, "muted");
        }

        addText(
            "h2",
            assessment.verdict,
            assessment.level
        );

        addText("p", assessment.description);

        addText(
            "p",
            `Hostname: ${analysis.hostname || "Unavailable"}`
        );

        addText(
            "p",
            "Registrable domain: " +
            (
                analysis.domainInfo?.registrableDomain ||
                "Unavailable"
            )
        );

        const brandFinding = assessment.findings.find(
            finding => finding.brand
        );

        if (brandFinding) {

            addText(
                "p",
                `Suspected brand: ${brandFinding.brand}`,
                "suspicious"
            );

            const brand = TRUSTED_BRANDS.find(
                entry => entry.name === brandFinding.brand
            );

            if (brand) {

                addText(
                    "p",
                    "Recognized domains: " +
                    brand.domains.join(", ")
                );
            }
        }

        addText("h3", "Recommended Action");

        addText(
            "p",
            assessment.recommendation,
            assessment.level
        );

        addText("h3", "Security Findings");

        if (assessment.findings.length === 0) {

            addText(
                "p",
                assessment.level === "unknown"
                    ? "Analysis unavailable."
                    : "No suspicious indicators detected."
            );

            showFeatures(address, analysis);
            return;
        }

        const list = document.createElement("ul");

        for (const finding of assessment.findings) {

            const item = document.createElement("li");

            item.textContent = finding.message;

            list.appendChild(item);
        }

        result.appendChild(list);
        showFeatures(address, analysis);

    } catch {
        if (request !== latestRequest) return;
        addText(
            "h2",
            "Analysis unavailable",
            "unknown"
        );
    }
}

const studyPresets = document.getElementById("study-presets");
const STUDY_CASES = [
    { name: "Mixed domain", url: "https://a1b2c3.test/" },
    { name: "Mixed domain and login", url: "https://a1b2c3.test/login" },
    { name: "HTTP sign-in", url: "http://example.test/login" },
    { name: "Segmented account", url: "https://verify-my-access-now.test/verify" },
    { name: "Numbered server", url: "https://node-123456.example.test/status" },
    { name: "Mixed label", url: "https://a1b2c3d4.example.test/" },
    { name: "Brand and action", url: "https://paypal.example.test/verify" },
    { name: "Encoded path", url: "https://example.test/%76erify" },
    { name: "Routine sign-in", url: "https://accounts.example.test/sign-in?next=/dashboard" },
    { name: "HTTP return", url: "https://example.test/?next=http://example.test/home" },
    { name: "Segmented label", url: "https://news-and-events-today.example.test/" },
    { name: "Account host", url: "https://account.example.test/" },
    { name: "External return", url: "https://example.test/login?next=https%3A%2F%2Fshop.test%2F" }
];

// Both groups share one URL field and one active scenario.
let selectedPreset = null;

function selectPreset(button) {
    selectedPreset?.setAttribute("aria-pressed", "false");
    selectedPreset = button;
    selectedPreset?.setAttribute("aria-pressed", "true");
}

input.addEventListener("input", () => {
    selectPreset(null);
    latestRequest++;
    result.textContent = "Choose Analyze URL to check the edited address.";
});

for (const scenario of [...TEST_CASES, ...STUDY_CASES]) {

    const button = document.createElement("button");

    button.textContent = scenario.name;
    button.className = "preset";
    button.setAttribute("aria-pressed", "false");

    button.addEventListener("click", () => {

        selectPreset(button);
        input.value = scenario.url;

        runAnalysis();
    });

    (STUDY_CASES.includes(scenario) ? studyPresets : presets).appendChild(button);
}

document.getElementById("analyze-button")
    .addEventListener("click", runAnalysis);

input.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        runAnalysis();
    }
});