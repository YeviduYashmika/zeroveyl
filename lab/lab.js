// Zeroveyl - Controlled Security Laboratory

import {
    analyzeWebsite
} from "../detection/analysisEngine.js";

import {
    classifyRisk
} from "../detection/riskEngine.js";

import {
    TRUSTED_BRANDS
} from "../data/trustedBrands.js";

const TEST_CASES = [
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

function runAnalysis() {

    result.replaceChildren();

    try {

        const analysis = analyzeWebsite(
            input.value.trim()
        );

        const assessment = classifyRisk(analysis);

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

            return;
        }

        const list = document.createElement("ul");

        for (const finding of assessment.findings) {

            const item = document.createElement("li");

            item.textContent = finding.message;

            list.appendChild(item);
        }

        result.appendChild(list);

    } catch {

        addText(
            "h2",
            "Analysis unavailable",
            "unknown"
        );
    }
}

for (const scenario of TEST_CASES) {

    const button = document.createElement("button");

    button.textContent = scenario.name;
    button.className = "preset";

    button.addEventListener("click", () => {

        input.value = scenario.url;

        runAnalysis();
    });

    presets.appendChild(button);
}

document.getElementById("analyze-button")
    .addEventListener("click", runAnalysis);

input.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        runAnalysis();
    }
});