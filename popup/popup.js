document.addEventListener("DOMContentLoaded", async () => {

    const domainElement = document.getElementById("website-domain");
    const urlElement = document.getElementById("website-url");

    try {
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab || !tab.url) {
            domainElement.textContent = "Website unavailable";
            return;
        }

        const website = new URL(tab.url);

        if (!["http:", "https:"].includes(website.protocol)) {
            domainElement.textContent = "Unsupported page";
            return;
        }

        domainElement.textContent = website.hostname;
        urlElement.textContent = website.href;

    } catch (error) {
        domainElement.textContent = "Unable to retrieve website";
        console.error("Zeroveyl:", error);
    }

});