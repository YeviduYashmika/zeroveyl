// Fictional labels describe operator intent. Only the URL and simulated document
// go to the detector. All addresses use reserved test names and are never opened.
const partner = "https://id.partner.test/session";
const legacy = "http://desk.test/session";
const lockout = "Act now or your account will be locked.";
const urgent = "Sign in immediately.";
const brand = "Sign in to GitHub";

const benign = [
    ["An ordinary account page uses HTTPS and POST."],
    ["A user requested a one-time code.", { password: false, code: true }],
    ["A public search box uses GET.", { password: false, method: "get" }],
    ["A sign-in page gives safety advice.", { heading: "Never share a card PIN or recovery phrase." }],
    ["A help article mentions a brand.", { heading: "How to sign in to GitHub" }],
    ["An approved provider handles sign-in.", { action: partner }],
    ["A genuine enrollment deadline uses urgent language.", { heading: urgent }],
    ["The organization warns about its real lockout policy.", { heading: lockout }],
    ["An old service still sends passwords over HTTP.", { action: legacy }],
    ["The operator mistakenly chose GET for a password form.", { method: "get" }],
    ["A legitimate app handles an unowned password field.", { unowned: true }],
    ["An ordinary sign-in page is still loading.", { ready: "loading" }],
    ["A support portal offers an external sign-in option.", { heading: "Sign in with Google" }],
    ["A password manager shows an extra code field.", { code: true }],
    ["An actual account service still loads over HTTP.", {}, "http://desk.test/signin/15"],
    ["An authorized provider uses urgent wording.", { action: partner, heading: urgent }]
];

const phishing = [
    ["A compromised site presents an ordinary same-site login."],
    ["An impostor asks for an unsolicited one-time code.", { password: false, code: true }],
    ["A false sign-in asks for a card PIN.", { heading: "Enter your card PIN." }],
    ["A fake wallet asks for a recovery phrase.", { heading: "Provide your wallet seed phrase." }],
    ["An impostor threatens to lock the account.", { heading: lockout }],
    ["An altered page sends a password to an unauthorized host.", { action: partner }],
    ["An impostor falsely claims a known sign-in service.", { heading: brand }],
    ["A false login names different brands in its title and heading.", { title: "Dropbox login", heading: brand }],
    ["A fake login uses an unencrypted destination.", { action: legacy }],
    ["A fake password form uses GET.", { method: "get" }],
    ["A fake login has an unreadable destination.", { unreadable: true }],
    ["An impersonator combines urgency and a brand claim.", { title: brand, heading: urgent }],
    ["A false sign-in uses a brand inside an unrelated host.", { heading: brand }, "https://github.com.access.test/login"],
    ["A tampered page pressures visitors to use an outside recipient.", { action: partner, heading: urgent }],
    ["A fake service uses a plain HTTP account path.", {}, "http://desk.test/signin/31"],
    ["A compromised site uses an unowned field and requests a PIN.", { unowned: true, heading: "Enter your card PIN." }]
];

export const pageCases = [benign, phishing].flatMap((group, index) =>
    group.map(([story, settings = {}, url], i) => ({
        id: (index ? "P" : "B") + String(i + 1).padStart(2, "0"),
        label: index ? "phishing" : "benign", story, settings,
        url: url ?? "https://desk.test/p/" + (1 + i + index * benign.length)
    })));
