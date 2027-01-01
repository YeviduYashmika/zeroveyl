// A closed shadow root isolates presentation, but a page can still remove the host.
export function display(warning, dismiss) {
    const host = document.createElement("div");
    host.style.setProperty("all", "initial", "important");
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
        dialog,article{color-scheme:dark;box-sizing:border-box;position:fixed;background:#0c192b;color:#f2f6ff;
          width:min(398px,94vw);max-height:90vh;overflow:auto;font:15px/1.5 system-ui;text-align:left;
          padding:22px;border:1px solid #44546a;border-radius:17px;box-shadow:0 16px 56px #0007;
          --signal:#ff928f;overflow-wrap:anywhere}
        dialog::backdrop{background:#050c1bc7}
        article{--signal:#ffcc77;top:12px;right:12px;z-index:2147483647}
        small{color:#64ebdc;letter-spacing:.12em;font-weight:800}
        h2{color:var(--signal);font-size:26px;line-height:1.2;margin:12px 0 4px}
        code{font-size:14px}p{margin:12px 0}strong{display:block;background:#182941;
          border-left:3px solid var(--signal);padding:12px}summary{cursor:pointer;color:#c2d4eb}
        details{margin:14px 0}ul{padding-left:20px}footer{display:flex;gap:8px;flex-wrap:wrap}
        button{background:#61e5d7;color:#08172a;border:0;border-radius:8px;padding:11px 14px;
          cursor:pointer;font:600 14px system-ui}button+button{background:#293c54;color:white}
        :focus-visible{outline:3px solid white;outline-offset:2px}
    `);
    root.adoptedStyleSheets = [sheet];
    function add(parent, tag, text) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        parent.append(node);
        return node;
    }
    const box = add(root, warning.high ? "dialog" : "article");
    box.setAttribute("role", warning.high ? "alertdialog" : "alert");
    box.setAttribute("aria-label", "Zeroveyl · " + warning.title);
    add(box, "small", "ZEROVEYL  /  LOCAL CHECK");
    add(box, "h2", warning.title);
    add(box, "code", warning.host);
    add(box, "p", warning.reason);
    add(box, "strong", warning.action);
    const details = add(box, "details");
    add(details, "summary", "View details");
    const list = add(details, "ul");
    for (const message of warning.details) add(list, "li", message);
    const footer = add(box, "footer");
    add(footer, "button", "Leave website").onclick = () => location.replace("about:blank");
    add(footer, "button", "Continue anyway").onclick = dismiss;
    if (warning.high) box.oncancel = e => { e.preventDefault(); dismiss(); };
    document.documentElement.append(host);
    if (warning.high) box.showModal();
    return { host, close() { if (box.open) box.close(); host.remove(); } };
}
