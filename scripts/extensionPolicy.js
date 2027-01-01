import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import registry from "../data/rdapServers.json" with { type: "json" };

export function policy(services = registry.services) {
    const paths = services.map(([base]) => {
        if (!/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9_./-]*$/.test(base) ||
            !base.endsWith("/") || new URL(base).href !== base) throw Error("Invalid RDAP base");
        return base + "domain/";
    });
    return ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'",
        "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
        "connect-src " + [...new Set(paths)].sort().join(" ")].join("; ");
}

export const icons = Object.freeze(Object.fromEntries(
    [16, 32, 48, 128].map(size => [size, `icons/z${size}.png`])
));

export function checkManifest(m) {
    const keys = ["manifest_version","name","version","version_name","description","action","icons",
        "optional_host_permissions","background","permissions","options_page","content_security_policy"];
    if (m.manifest_version !== 3 || !isDeepStrictEqual(Object.keys(m).sort(), keys.sort()) ||
        !isDeepStrictEqual(m.optional_host_permissions, ["http://*/*","https://*/*"]) ||
        !isDeepStrictEqual(m.background, { service_worker: "protection.bundle.js" }) ||
        !isDeepStrictEqual(m.permissions, ["activeTab","scripting"]) ||
        !isDeepStrictEqual(m.icons, icons) ||
        !isDeepStrictEqual(m.action, { default_icon: icons, default_popup: "popup/popup.html", default_title: "Zeroveyl" }) ||
        m.options_page !== "options/options.html" ||
        !isDeepStrictEqual(m.content_security_policy, { extension_pages: policy() })) {
        throw Error("Unexpected manifest capabilities or content security policy");
    }
}

const pages = ["popup","options"];
const files = [...Object.values(icons), "manifest.json","protection.bundle.js","watch.bundle.js","THIRD_PARTY_NOTICES.txt",
    ...pages.flatMap(p => ["html","css","bundle.js"].map(ext => p + "/" + p + "." + ext))];

// Preflight before copying. Never remove unknown user files or follow a link in dist.
export function inspectTree(dir, complete = true) {
    const seen = new Set();
    function visit(path, prefix) {
        const stat = lstatSync(path, { throwIfNoEntry: false });
        if (!stat && !complete && !prefix) return;
        if (!stat?.isDirectory()) throw Error("Expected regular build directory");
        for (const name of readdirSync(path)) {
            const relative = prefix + name;
            const absolute = join(path, name);
            if (relative === "icons" || pages.includes(relative)) {
                visit(absolute, relative + "/");
                continue;
            }
            const info = lstatSync(absolute);
            if (!files.includes(relative) || !info.isFile() || info.nlink !== 1) {
                throw Error("Unexpected or linked build entry: " + relative);
            }
            seen.add(relative);
        }
    }
    visit(dir, "");
    if (complete && seen.size !== files.length) throw Error("Missing extension assets");
}

export function checkBuild(root) {
    const dist = join(root, "dist");
    inspectTree(dist);
    for (const file of files) {
        const source = readFileSync(join(root,file));
        if (!source.length || !source.equals(readFileSync(join(dist,file)))) throw Error("Build mismatch: " + file);
    }
    const manifest = JSON.parse(readFileSync(join(dist,"manifest.json"), "utf8"));
    checkManifest(manifest);
    const options = readFileSync(join(dist,"options/options.html"), "utf8");
    if (!options.includes(`<meta http-equiv="Content-Security-Policy" content="connect-src 'none'">`)) {
        throw Error("Missing offline options policy");
    }
    return files.length;
}
