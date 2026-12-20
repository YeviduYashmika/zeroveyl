import { registrationTarget, lookupRegistration } from "../intel/rdap.js";
import { applyDomainAge, RECENT_DAYS } from "../detection/domainAge.js";

const messages = {
    unsupported: "Domain age is unavailable for this address.",
    unavailable: "No reliable registration date available. Local results still apply.",
    limited: "The registry has limited requests. Try another time.",
    timeout: "The registry timed out. Local results still apply."
};

// A click authorizes only the domain shown when the popup opened.
async function stillCurrent(tab) {
    try {
        const [current] = await chrome.tabs.query({ active: true, currentWindow: true });
        return current?.id === tab.id && current?.url === tab.url;
    } catch {
        return false;
    }
}

export function setupRegistration(tab, analysis, assessment, onUpdate) {
    const button = document.getElementById("check-age");
    const info = document.getElementById("age-info");
    const target = registrationTarget(analysis.domainInfo?.registrableDomain);
    if (!target) {
        button.hidden = true;
        info.textContent = messages.unsupported;
        return;
    }
    button.hidden = false;
    info.textContent = `On click, ${target.registry} receives ${target.domain} and sees your IP address.`;

    button.addEventListener("click", async () => {
        button.disabled = true;
        const changed = "Page changed. Reopen Zeroveyl to check the new address.";
        if (!await stillCurrent(tab)) {
            info.textContent = changed;
            return;
        }

        info.textContent = "Checking the registry…";
        const result = await lookupRegistration(target.domain);
        button.hidden = true;
        if (!await stillCurrent(tab)) {
            info.textContent = changed;
            return;
        }
        if (result.status !== "found") {
            info.textContent = messages[result.status];
            return;
        }

        const updated = applyDomainAge(assessment, result.days);
        if (updated !== assessment) onUpdate(updated);
        const age = result.days === 0 ? "less than one day old" :
            `${result.days.toLocaleString()} ${result.days === 1 ? "day" : "days"} old`;
        const caution = result.days < RECENT_DAYS
            ? "Recently registered. Verify the address independently."
            : "Age alone cannot establish safety.";
        info.textContent = `Registered ${result.registeredOn} UTC · ${age}. ${caution}`;
    }, { once: true });
}
