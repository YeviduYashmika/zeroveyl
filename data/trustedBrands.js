// Zeroveyl - Trusted Brand Database
// Initial reference domains for impersonation detection.
// This is not a global website safety allowlist.

export const TRUSTED_BRANDS = [
    {
        id: "google",
        name: "Google",
        keywords: ["google"],
        domains: ["google.com"],
        category: "technology"
    },
    {
        id: "microsoft",
        name: "Microsoft",
        keywords: ["microsoft"],
        domains: [
            "microsoft.com",
            "microsoftonline.com",
            "live.com",
            "outlook.com",
            "office.com"
        ],
        category: "technology"
    },
    {
        id: "apple",
        name: "Apple",
        keywords: ["apple", "icloud"],
        domains: ["apple.com", "icloud.com"],
        category: "technology"
    },
    {
        id: "paypal",
        name: "PayPal",
        keywords: ["paypal"],
        domains: ["paypal.com"],
        category: "financial"
    },
    {
        id: "facebook",
        name: "Facebook",
        keywords: ["facebook"],
        domains: ["facebook.com", "fb.com"],
        category: "social"
    },
    {
        id: "instagram",
        name: "Instagram",
        keywords: ["instagram"],
        domains: ["instagram.com"],
        category: "social"
    },
    {
        id: "whatsapp",
        name: "WhatsApp",
        keywords: ["whatsapp"],
        domains: ["whatsapp.com", "whatsapp.net"],
        category: "social"
    },
    {
        id: "amazon",
        name: "Amazon",
        keywords: ["amazon"],
        domains: [
            "amazon.com",
            "amazon.co.uk",
            "amazon.in",
            "amazon.de"
        ],
        category: "ecommerce"
    },
    {
        id: "netflix",
        name: "Netflix",
        keywords: ["netflix"],
        domains: ["netflix.com"],
        category: "entertainment"
    },
    {
        id: "linkedin",
        name: "LinkedIn",
        keywords: ["linkedin"],
        domains: ["linkedin.com"],
        category: "social"
    },
    {
        id: "github",
        name: "GitHub",
        keywords: ["github"],
        domains: ["github.com"],
        category: "technology"
    },
    {
        id: "dropbox",
        name: "Dropbox",
        keywords: ["dropbox"],
        domains: ["dropbox.com"],
        category: "cloud"
    },
    {
        id: "adobe",
        name: "Adobe",
        keywords: ["adobe"],
        domains: ["adobe.com"],
        category: "technology"
    },
    {
        id: "dhl",
        name: "DHL",
        keywords: ["dhl"],
        domains: ["dhl.com"],
        category: "logistics"
    },
    {
        id: "fedex",
        name: "FedEx",
        keywords: ["fedex"],
        domains: ["fedex.com"],
        category: "logistics"
    },
    {
        id: "binance",
        name: "Binance",
        keywords: ["binance"],
        domains: ["binance.com"],
        category: "financial"
    },
    {
        id: "coinbase",
        name: "Coinbase",
        keywords: ["coinbase"],
        domains: ["coinbase.com"],
        category: "financial"
    },
    {
        id: "openai",
        name: "OpenAI",
        keywords: ["openai", "chatgpt"],
        domains: ["openai.com", "chatgpt.com"],
        category: "technology"
    },
    {
        id: "discord",
        name: "Discord",
        keywords: ["discord"],
        domains: ["discord.com", "discord.gg"],
        category: "social"
    },
    {
        id: "telegram",
        name: "Telegram",
        keywords: ["telegram"],
        domains: ["telegram.org", "t.me"],
        category: "social"
    }
];