// Only fixed SVG paths are used. Page-derived text is always inserted as text.
function icon(parent, path) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const shape = document.createElementNS(ns, "path");
    shape.setAttribute("d", path);
    svg.append(shape);
    parent.append(svg);
    return svg;
}

const styles = `
dialog,article {
    all:initial; display:block; position:fixed; direction:ltr; color-scheme:dark;
    font:14px/1.48 system-ui,sans-serif; color:#f0f6ff; background:#0e1b2e;
    box-sizing:border-box; overflow:auto; overscroll-behavior:contain; overflow-wrap:anywhere;
    border:1px solid #36475e; border-radius:18px; box-shadow:0 14px 48px #02091670;
    --signal:#ff928e; --tint:#382633; --pad:22px; width:min(435px,94vw);
    max-height:92dvh; padding:var(--pad);
}
dialog:not([open]){display:none}
dialog{inset:0;margin:auto;height:fit-content;font-size:15px}
dialog::backdrop{background:#020918bc}
article{--signal:#ffcd78;--tint:#362e25;--pad:15px;top:12px;right:12px;
    width:min(334px,calc(100vw - 24px));z-index:2147483647;border-radius:14px;
    max-height:calc(100dvh - 24px);font-size:13px}
svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.85}
header,section,summary,footer,button{display:flex;align-items:center;gap:8px}
header{font-size:12px;font-weight:850;letter-spacing:.12em}
header svg{fill:#55e8e0;stroke:none;width:23px;height:23px;background:#0c1c30;border-radius:5px}
header svg path:nth-child(2){fill:#17acbf}
header svg path:last-child{fill:#b2fff7}
header span{color:#5de2d7}
header small{margin-left:auto;color:#b3c6dd;font:500 12px system-ui;letter-spacing:0}
section{gap:12px;margin:16px 0 12px}
section svg{color:var(--signal);background:var(--tint);padding:10px;border-radius:14px;width:32px;height:32px}
h2{margin:0;color:var(--signal);font-size:26px;letter-spacing:-.035em;line-height:1.2}
code{font:600 13px/1.55 monospace;color:#d1deef;unicode-bidi:isolate;word-break:break-word}
article section{margin:10px 0 7px;gap:10px}
article section svg{width:25px;height:25px;padding:8px;border-radius:11px}
article h2{font-size:21px}
p{margin:0 0 10px;color:#d7e4f3}
strong{display:block;padding:11px 13px;border-left:3px solid var(--signal);background:#192a42;border-radius:0 8px 8px 0}
article strong{background:none;padding:0;border:0}
details{margin:10px 0 0}
summary{cursor:pointer;color:#b9cde5;font:600 13px system-ui;list-style:none;min-height:30px}
summary::-webkit-details-marker{display:none}
summary span{border-radius:6px;background:#223651;color:#dceaf9;padding:1px 6px;font-size:12px}
summary svg{margin-left:auto}
details[open] summary svg{transform:rotate(180deg)}
ul{padding-left:20px;color:#d3e1f3;font-size:13px;margin:6px 0}
li{margin:6px 0}li::marker{color:var(--signal)}
footer{margin-top:12px;flex-wrap:wrap}
button{justify-content:center;flex:1 1 auto;cursor:pointer;background:#65ebdd;color:#06212c;
    border:1px solid transparent;border-radius:9px;padding:0 9px;min-height:42px;font:700 14px system-ui}
button+button{background:#17283d;border-color:#41546b;color:#e2ecf9;font-weight:600}
article button{min-height:38px;font-size:13px;padding:0 6px;gap:5px}
button:hover{filter:brightness(1.12)}summary:hover{text-decoration:underline}
:focus-visible{outline:2px solid #8ef7ff;outline-offset:2px}
h2:focus{outline:none}
@media(max-width:345px){footer button{flex-basis:100%}dialog{--pad:15px}header small{font-size:11px}}
[data-light]{color-scheme:light;background:#fff;color:#172c42;border-color:#afc2d4;--signal:#ad2035;--tint:#ffe6ea}
article[data-light]{--signal:#844600;--tint:#fff0cf}
[data-light] :is(p,code,ul,summary,header small){color:#324963}
[data-light] header span{color:#006c69}
[data-light] :is(strong,summary span,button+button){background:#edf3fa;color:#172c42}
article[data-light] strong{background:none}
[data-light] :focus-visible{outline-color:#006c69}
@media(forced-colors:active){button,dialog,article{border:1px solid ButtonText}}
`;

// A page can still cover or remove the host. Do not treat this as trusted browser UI.
export function display(warning, dismiss, theme) {
    const host = document.createElement("div");
    host.style.setProperty("all", "initial", "important");
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(styles);
    root.adoptedStyleSheets = [sheet];
    function add(parent, tag, text) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        parent.append(node);
        return node;
    }
    const box = add(root, warning.high ? "dialog" : "article");
    if (theme === "light") box.setAttribute("data-light", "");
    box.lang = "en";
    box.setAttribute("role", warning.high ? "alertdialog" : "alert");
    box.setAttribute("aria-label", "Zeroveyl · " + warning.title);
    box.setAttribute("aria-describedby", "domain reason action");
    const header = add(box, "header");
    // Inline paths keep the warning independent of web-accessible assets.
    const mark = icon(header, "M4 5h24l-5 6H4zM9 21h19v6H4z");
    mark.setAttribute("viewBox", "0 0 32 32");
    for (const d of ["M20 5h8L12 27H4z", "M20 5h8l-4.4 6h-8z"]) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        mark.append(path);
    }
    add(add(header, "div", "ZERO"), "span", "VEYL");
    add(header, "small", "Local check");
    const intro = add(box, "section");
    icon(intro, "M12 2l9 3v6q0 7-9 11Q3 18 3 11V5z " +
        (warning.high ? "M9 9l6 6m0-6-6 6" : "M12 7v6m0 3v.3"));
    const identity = add(intro, "div");
    const title = add(identity, "h2", warning.title);
    add(identity, "code", warning.host).id = "domain";
    add(box, "p", warning.reason).id = "reason";
    add(box, "strong", warning.action).id = "action";
    const details = add(box, "details");
    const summary = add(details, "summary", "View details");
    add(summary, "span", String(warning.details.length));
    icon(summary, "M6 9l6 6 6-6");
    const list = add(details, "ul");
    for (const message of warning.details) add(list, "li", message);
    const footer = add(box, "footer");
    const leave = add(footer, "button", "Leave website");
    icon(leave, "M14 4H4v16h10M10 12h11m-5-5 5 5-5 5");
    leave.onclick = () => location.replace("about:blank");
    add(footer, "button", "Continue anyway").onclick = dismiss;
    if (warning.high) {
        title.tabIndex = -1;
        title.setAttribute("autofocus", "");
        box.oncancel = e => { e.preventDefault(); dismiss(); };
    }
    document.documentElement.append(host);
    if (warning.high) box.showModal();
    return { host, close() { if (box.open) box.close(); host.remove(); } };
}
