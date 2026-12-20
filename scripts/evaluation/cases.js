// Fixed teaching scenarios. Labels describe the simulated context only.
// Several strings come from the domain regression tests. Never visit them.
const groups = [
    ["benign", "Official sign-ins", [
        "https://accounts.google.com/login", "https://login.microsoftonline.com/",
        "https://www.paypal.com/signin", "https://apple.com/", "https://amazon.co.uk/",
        "https://github.com/login"
    ]],
    ["benign", "Everyday browsing", [
        "https://www.example.org/", "https://example.com/recipes/pineapple",
        "https://docs.example.net/help", "https://news.example.org/archive",
        "https://project.github.io/docs", "https://example.com.lk/"
    ]],
    ["benign", "Language and account pages", [
        "https://bücher.de/", "https://example.org/සිංහල", "https://example.com/日本語",
        "https://example.net/password/recover", "https://account.example.com/verify",
        "https://example.net/search?q=login"
    ]],
    ["benign", "Development and support", [
        "http://127.0.0.1:8080/training", "http://[::1]:3000/",
        "https://192.0.2.11/status", "https://demo.example.org:8443/",
        "https://tools.dev.qa.office.example.org/login", "http://example.org/docs"
    ]],
    ["phishing", "Simulated lookalikes", [
        "https://facedook.com/", "https://gooogle.com/", "https://microsft.com/",
        "https://amazno.com/", "https://paypa1.com/", "https://\u0430pple.com/"
    ]],
    ["phishing", "Simulated brand misuse", [
        "https://paypal.com.example.org/", "https://login.google.com.example.org/",
        "https://apple.com.example.net/", "https://googleverify.com/",
        "https://paypal-login.com/", "https://dhl-tracking-login.com/"
    ]],
    ["phishing", "Simulated address tricks", [
        "https://example.com@alert.example.org/", "http://192.0.2.40/verify",
        "http://[2001:db8::3]:8081/account", "http://a.b.c.d.example.com/login",
        "https://check.example.net/%2F%3F%23%26%3D/confirm", "https://portal.example.org:8443/verify"
    ]],
    // In these scenarios, only page content would reveal the deception.
    ["phishing", "Simulated compromised pages", [
        "https://archive.example.org/may", "https://example.net/documents/55",
        "https://calendar.example.com/invitation", "https://example.org/photos/4",
        "https://example.net/newsletter", "https://example.com/events/june"
    ]]
];

export const scenarios = groups.flatMap(([label, group, urls]) =>
    urls.map(url => ({ label, group, url })));
