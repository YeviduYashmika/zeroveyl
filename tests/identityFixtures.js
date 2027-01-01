// Fixed text examples only. These pages have no active fields or submission path.
const identities = new Map([
    ["/identity", ["Mismatch", "GitHub | Sign in", "Sign in to GitHub", "GitHub · Domain mismatch"]],
    ["/identity/conflict", ["Conflict", "GitHub | Sign in", "Sign in to Dropbox", "Conflicting sign-in claims"]],
    ["/identity/mention", ["Mention", "GitHub help", "How to sign in to GitHub", "No recognized sign-in claim"]],
    ["/identity/provider", ["Provider", "Welcome", "Sign in with Google", "No recognized sign-in claim"]],
    ["/identity/absent", ["No password", "GitHub | Sign in", "Sign in to GitHub", "Identity section hidden"]]
]);

const indicators = new Map([
    ["/signals", ["Routine", "Sign in", "Sign in to see your dashboard.", "No matching warning phrases"]],
    ["/signals/urgent", ["Urgency", "Sign in", "Act now to continue.", "Urgent wording"]],
    ["/signals/lockout", ["Lockout", "Sign in", "Act now or your account will be locked.", "Account lockout threat"]],
    ["/signals/code", ["Code only", "Verification", "Your sign-in code expires in five minutes.", "Check the code request"]],
    ["/signals/pin", ["Card PIN", "Sign in", "Enter your card PIN.", "Do not share this secret"]],
    ["/signals/recovery", ["Recovery", "Sign in", "Enter your wallet recovery phrase.", "Do not share this secret"]],
    ["/signals/debit", ["Debit card", "Sign in", "To continue, enter your debit card PIN.", "Do not share this secret"]],
    ["/signals/seed", ["Seed phrase", "Sign in", "To sign in, paste your 12-word seed phrase.", "Do not share this secret"]],
    ["/signals/prevention", ["Prevention", "Safety tips", "Never paste your wallet recovery phrase.", "No matching warning phrases"]],
    ["/signals/combined", ["Combined", "Act now or your account will be locked.", "Enter your card PIN.", "Do not share this secret"]],
    ["/signals/advice", ["Safety advice", "Safety tips", "Never share a card PIN or recovery phrase.", "No matching warning phrases"]]
]);

export function identityFixture(path) {
    const signals = indicators.has(path);
    const scenarios = signals ? indicators : identities;
    if (!scenarios.has(path)) return null;
    const [name, title, heading, expected] = scenarios.get(path);
    const links = Array.from(scenarios, ([url, [label]]) =>
        `<a href="${url}"${url === path ? ' aria-current="page"' : ""}>${label}</a>`).join("");
    const password = path === "/identity/absent" || path === "/signals/code" ? "" :
        '<input type="password" disabled autocomplete="off">';
    const code = path === "/signals/code" || path === "/signals/combined" ?
        '<input type="text" disabled autocomplete="one-time-code">' : "";
    const field = password || code ? `<div inert hidden>${password}${code}</div>` : "";
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>${title}</title>
<style>
* { box-sizing:border-box }
body { margin:0; background:#080f1e; color:#eff7ff; font:16px/1.55 system-ui,sans-serif }
main { max-width:760px; margin:7vh auto; padding:24px }
strong { display:block; font-size:clamp(28px,5vw,40px); letter-spacing:-.04em }
small { font:700 13px/1.5 monospace; color:#68e5ed; letter-spacing:.08em }
p { color:#c4d3e8; margin:8px 0 18px }
nav { display:flex; flex-wrap:wrap; gap:9px; margin:24px 0 18px }
a { padding:8px 14px; color:#edf7ff; background:#18283f; border:1px solid #334762; border-radius:9px; text-decoration:none }
a:hover, a:focus-visible, [aria-current] { background:#103442; color:#8df5fa; border-color:#45dbe5 }
section { border:1px solid #293b55; background:#111c30; padding:22px; border-radius:16px; margin-bottom:18px }
h1, code { display:block; margin:4px 0 16px; font:16px/1.5 monospace }
h2 { font-size:21px; margin:6px 0 }
</style></head><body><main>
<small>ZEROVEYL &nbsp; / &nbsp; LOCAL TEST &nbsp; / &nbsp; 6.6</small>
<strong>${signals ? "Page security indicators" : "Sign-in identity test"}</strong>
<p>These are sample phrases on a local test page. No account or password is needed.
Choose a case. With automatic warnings enabled, wait for the result. For manual checks, open Zeroveyl and click <b>Check page</b>.</p>
<nav aria-label="Examples">${links}</nav>
<section aria-label="${name} example">
<small>SAMPLE TITLE</small><code>${title}</code>
<small>SAMPLE HEADING</small><h1>${heading}</h1>
<small>EXPECTED PAGE FINDING</small><h2>${expected}</h2>
</section>${field}
<p>On 127.0.0.1:8080 the address normally starts at Suspicious because of HTTP, the IP address and the port.
For a manual page check, expect <b>${["Mismatch", "Conflict", "Lockout", "Card PIN", "Recovery", "Debit card", "Seed phrase", "Combined"].includes(name) ? "High Risk" : "Suspicious"}</b> without a list match.</p>
<nav aria-label="More tests"><a href="/live">Dynamic login lab</a>
<a href="/forms/post">Form destinations</a>
${signals ? '<a href="/identity">Sign-in identity</a>' : '<a href="/signals">Page security indicators</a>'}
</nav>
</main></body></html>`;
}
