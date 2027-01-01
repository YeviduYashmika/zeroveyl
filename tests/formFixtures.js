// Static loopback-only fixtures. Keep every input disabled, unnamed and empty.
const password = '<input type="password" disabled autocomplete="off">';
const cases = new Map([
    ["/forms/post", ["Relative POST", "1 password field · 1 form", "A relative action resolves on the local server.",
        `<form action="/session" method="post">${password}</form>`, "Same origin · HTTP · POST"]],
    ["/forms/port", ["Different port", "1 password field · 1 form", "The hostname stays the same but port 8081 changes the origin.",
        `<form action="http://127.0.0.1:8081/session" method="post">${password}</form>`, "Same host, different origin · HTTP · POST"]],
    ["/forms/external", ["Other host", "1 password field · 1 form", "This fictional HTTPS address has a different hostname. No request is made.",
        `<form action="https://id.partner.test/session" method="post">${password}</form>`, "Different host · HTTPS · POST"]],
    ["/forms/unknown", ["Unknown", "1 password field · 1 form", "The action is outside the supported HTTP and HTTPS schemes.",
        `<form action="about:blank" method="post">${password}</form>`, "Destination unknown"]],
    ["/forms", ["Single field", "1 password field · 1 form", "With no method or action, the default is GET on the current page.",
        `<form>${password}</form>`, "Same origin · HTTP · GET"]],
    ["/forms/search", ["Search", "0 password fields", "The form only contains a search box.",
        '<form><input type="search" disabled></form>']],
    ["/forms/shared", ["Shared form", "2 password fields · 1 form", "Two fields share one form, as in a password change.",
        `<form>${password}${password}</form>`]],
    ["/forms/mixed", ["Mixed", "3 password fields · 2 forms · 1 without a form",
        "One field sits inside a form, one links to a different form by ID and one stands alone.",
        `<form>${password}</form><form id="second"></form>
        <input type="PASSWORD" form="second" disabled autocomplete="off">${password}`]]
]);

export function formFixture(path) {
    if (!cases.has(path)) return null;
    const [title, expected, description, markup, route] = cases.get(path);
    const links = Array.from(cases, ([url, [name]]) =>
        `<a href="${url}"${url === path ? ' aria-current="page"' : ""}>${name}</a>`).join("");
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>Zeroveyl · ${title}</title>
<style>
* { box-sizing:border-box }
body { background:#080f1e; color:#edf6ff; font:16px/1.55 system-ui,sans-serif; margin:0 }
main { max-width:740px; margin:8vh auto; padding:24px }
h1 { font-size:clamp(30px,5vw,46px); margin:12px 0; letter-spacing:-.04em; line-height:1.16 }
p { color:#bdd0e5; margin:10px 0 }
small { color:#6fe6ee; font:700 13px/1.4 monospace; letter-spacing:.08em }
nav { display:flex; flex-wrap:wrap; gap:10px; margin:26px 0 18px }
a { color:#d9e8fa; font-weight:600; padding:9px 14px; border:1px solid #334762;
    background:#18283f; border-radius:8px; text-decoration:none }
a:hover, a:focus-visible, [aria-current] { color:#8df5fa; border-color:#45dbe5; background:#103442 }
section { background:#111c30; padding:24px; border:1px solid #293b55; border-radius:16px }
h2 { font-size:clamp(19px,3.2vw,26px); margin:8px 0 }
footer { margin-top:20px; color:#a9bed2; font-size:14px }
</style></head><body><main>
<small>ZEROVEYL &nbsp; / &nbsp; LOCAL TEST &nbsp; / &nbsp; 6.3</small>
<h1>Password form destinations</h1>
<p>Choose a scenario. Automatic warnings can appear on password pages. For manual checks, open Zeroveyl and click <strong>Check page</strong>.
Compare the details under <strong>Page details</strong> with the result below.</p>
<nav aria-label="Scenarios">${links}</nav>
<section><small>EXPECTED RESULT</small><h2>${expected}</h2>
${route ? `<strong>${route}</strong>` : ""}<p>${description}</p></section>
<div hidden inert>${markup}</div>
<footer>All test fields are hidden and disabled. No typing or submission is possible.
The address rules may flag HTTP, the local IP address and port 8080.</footer>
</main></body></html>`;
}
