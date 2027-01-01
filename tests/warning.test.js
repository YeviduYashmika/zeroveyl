import test from "node:test";
import assert from "node:assert/strict";
import { display } from "../protection/warning.js";

function render(t, high, theme) {
    const nodes = [];
    function createElement(tag) {
        const node = {
            tag, children: [], style: { setProperty() {} }, append(child) { this.children.push(child); },
            setAttribute(key, value) { this[key] = value; },
            attachShadow({ mode }) { this.mode = mode; return createElement("root"); },
            showModal() { this.open = true; },
            close() { this.open = false; },
            remove() { this.removed = true; },
            set innerHTML(value) { assert.fail("Unexpected HTML insertion"); }
        };
        nodes.push(node);
        return node;
    }
    let destination;
    const mocks = {
        document: { createElement, createElementNS: (_, tag) => createElement(tag),
            documentElement: createElement("html") },
        CSSStyleSheet: class { replaceSync() {} },
        location: { replace(url) { destination = url; } }
    };
    for (const [key, value] of Object.entries(mocks)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        t.after(() => {
            if (original) Object.defineProperty(globalThis, key, original);
            else delete globalThis[key];
        });
        Object.defineProperty(globalThis, key, { value, configurable: true });
    }
    const view = display({
        high, title: high ? "High Risk" : "Suspicious", host: "example.test",
        reason: "Check this page", action: "Leave", details: ["<b>literal</b>", "HTTP"]
    }, () => view.close(), theme);
    return { ...view, find: tag => nodes.find(n => n.tag === tag),
        buttons: nodes.filter(n => n.tag === "button"), destination: () => destination };
}

test("Suspicious banner leaves focus alone and closes on Continue", t => {
    const view = render(t, false);
    assert.equal(view.host.mode, "closed");
    assert.equal(view.find("article").role, "alert");
    assert.equal(view.find("dialog"), undefined);
    assert.equal(view.find("h2").autofocus, undefined);
    view.buttons[1].onclick();
    assert.ok(view.host.removed);
    assert.equal(view.destination(), undefined);
});

test("High Risk opens a modal with initial focus on the heading", t => {
    const { find } = render(t, true);
    assert.equal(find("dialog").role, "alertdialog");
    assert.ok(find("dialog").open);
    assert.equal(find("h2").autofocus, "");
    assert.equal(find("dialog")["aria-describedby"], "domain reason action");
});

test("Cancel dismisses the dialog and removes its host", t => {
    const { host, find } = render(t, true);
    let prevented = false;
    find("dialog").oncancel({ preventDefault() { prevented = true; } });
    assert.ok(prevented && host.removed);
    assert.equal(find("dialog").open, false);
});

test("Details display literal text and the finding count", t => {
    const { find } = render(t, false);
    assert.equal(find("li").textContent, "<b>literal</b>");
    assert.equal(find("code").textContent, "example.test");
    assert.equal(find("summary").textContent, "View details");
    assert.equal(find("summary").children[0].textContent, "2");
});

test("Leave website replaces the current page with a blank document", t => {
    const view = render(t, true);
    assert.equal(view.buttons[0].textContent, "Leave website");
    view.buttons[0].onclick();
    assert.equal(view.destination(), "about:blank");
});

test("Light mode applies to the warning without changing the site", t => {
    const view = render(t, true, "light");
    assert.equal(view.find("dialog")["data-light"], "");
    assert.equal(view.host["data-light"], undefined);
});

test("Unknown preferences retain the dark banner", t => {
    const view = render(t, false, "unexpected");
    assert.equal(view.find("article")["data-light"], undefined);
});
