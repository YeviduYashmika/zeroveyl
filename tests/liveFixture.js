// Fixed local exercise. No credential entry, form submission or network access.
export const liveFixture = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-localFixture92'; form-action 'none'; base-uri 'none'">
<title>Login monitoring lab</title>
<style>
body{background:#091221;color:#e9f1ff;font:16px/1.6 system-ui;margin:8vh 5%;max-width:680px}
small{letter-spacing:.14em;color:#61e4dc;font-weight:700}h1{font-size:32px;line-height:1.2}
p{color:#bed0e3}button{font:600 15px system-ui;border-radius:8px;border:1px solid #3d5267;background:#15273e;color:white;padding:13px;cursor:pointer;margin:4px}
button:hover,button:focus-visible{background:#21505b}section{margin-top:24px;border:1px solid #354459;background:#122036;padding:20px;border-radius:14px}
</style><body><small>ZEROVEYL &nbsp; / &nbsp; 09.2 &nbsp; / &nbsp; LOCAL TEST</small>
<h1>Login monitoring lab</h1>
<p>Enable automatic warnings and reload. Change the simulated page without navigating.
Wait for each result. The only test field is hidden and disabled.</p>
<button id="add">Show login</button><button id="remove">Remove login</button>
<button id="pin">Request a card PIN</button>
<section><small>EXPECTED AUTOMATIC RESULT</small>
<p id="expected" role="status">No warning without a login field.</p></section>
<div id="slot" hidden inert></div>
<p>Dismiss the banner. Remove the login, wait one second, then show it again.
The banner should return. The PIN scenario should open a High Risk dialog.</p>
<script nonce="localFixture92">
const slot = document.getElementById("slot");
function change(mode) {
    slot.replaceChildren();
    if (mode !== "remove") {
        const input = document.createElement("input");
        input.type = "password";
        input.disabled = true;
        slot.append(input);
    }
    document.querySelector("h1").textContent = mode === "pin" ? "Enter your card PIN." : "Login monitoring lab";
    document.getElementById("expected").textContent = mode === "pin" ? "High Risk dialog" :
        mode === "add" ? "Suspicious banner on local HTTP" : "No automatic warning";
}
for (const id of ["add","remove","pin"]) document.getElementById(id).onclick = () => change(id);
</script></body></html>`;
