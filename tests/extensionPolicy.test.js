import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, writeFileSync, mkdirSync, linkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import manifest from "../manifest.json" with { type: "json" };
import registry from "../data/rdapServers.json" with { type: "json" };
import { checkManifest, inspectTree, policy } from "../scripts/extensionPolicy.js";

test("only the reviewed capabilities and policy pass", () => {
    checkManifest(manifest);
    for (const extra of [{ host_permissions: ["<all_urls>"] }, { background: {} },
        { permissions: [...manifest.permissions,"tabs"] }, { content_scripts: [] },
        { content_security_policy: { extension_pages: policy() + " https://example.test" } }]) {
        assert.throws(() => checkManifest({ ...manifest, ...extra }), /manifest/);
    }
});

test("connections are restricted to the bundled HTTPS domain paths", () => {
    const targets = manifest.content_security_policy.extension_pages.split("connect-src ")[1].split(" ");
    assert.deepEqual(new Set(targets), new Set(registry.services.map(([url]) => url + "domain/")));
    assert.ok(targets.every(url => url.startsWith("https://") && !url.includes("*")));
});

test("reject noncanonical or overbroad registry sources", () => {
    for (const url of ["http://desk.test/","https://*.test/","https://desk.test/../",
        "https://desk.test/;","https://desk.test/?q=x","https://a@desk.test/"]) {
        assert.throws(() => policy([[url]]));
    }
});

function folder(t) {
    const path = mkdtempSync(join(tmpdir(), "zeroveyl-build-"));
    t.after(() => rmSync(path, { recursive: true, force: true }));
    return path;
}

test("preflight accepts partial builds and rejects unexpected nested files", t => {
    const dir = folder(t);
    mkdirSync(join(dir, "popup"));
    inspectTree(dir, false);
    assert.throws(() => inspectTree(dir), /Missing/);
    writeFileSync(join(dir, "popup", "extra.txt"), "fixture");
    assert.throws(() => inspectTree(dir, false), /Unexpected/);
});

test("preflight rejects linked files even under a permitted name", t => {
    const dir = folder(t);
    const file = join(dir, "manifest.json");
    writeFileSync(file, "{}");
    linkSync(file, join(dir, "THIRD_PARTY_NOTICES.txt"));
    assert.throws(() => inspectTree(dir, false), /linked/);
});

test("Chrome and toolbar use the same four correctly sized PNGs", () => {
    assert.deepEqual(manifest.action.default_icon, manifest.icons);
    assert.deepEqual(Object.keys(manifest.icons), ["16", "32", "48", "128"]);
    for (const [size, file] of Object.entries(manifest.icons)) {
        const bytes = readFileSync(new URL("../" + file, import.meta.url));
        assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
        assert.equal(bytes.readUInt32BE(16), Number(size));
        assert.equal(bytes.readUInt32BE(20), Number(size));
    }
});

test("unreviewed icon paths fail the extension audit", () => {
    const icons = { ...manifest.icons, 16: "icons/other.png" };
    assert.throws(() => checkManifest({ ...manifest, icons }));
    assert.throws(() => checkManifest({ ...manifest, action: { ...manifest.action, default_icon: icons } }));
});

test("build preflight rejects unexpected files inside icons", t => {
    const path = folder(t);
    mkdirSync(join(path, "icons"));
    writeFileSync(join(path, "icons", "extra.png"), "extra");
    assert.throws(() => inspectTree(path, false), /Unexpected/);
});
