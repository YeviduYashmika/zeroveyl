// Maintainer tool. Supply a local copy of https://data.iana.org/rdap/dns.json.
// Review the generated diff before packaging a new release.
import { readFile, writeFile } from "node:fs/promises";

const file = process.argv[2];
if (!file) throw new Error("Supply the IANA dns.json file.");
const source = JSON.parse(await readFile(file, "utf8"));
if (!Array.isArray(source.services) || !Number.isFinite(Date.parse(source.publication))) {
    throw new Error("Invalid IANA snapshot.");
}
const services = [];
const used = new Set();
for (const [names, urls] of source.services) {
    const base = urls.find(url => url.startsWith("https://"));
    if (!base) continue;
    if (!/^https:\/\/[a-z0-9.-]+\.(?:[a-z]+|xn--[a-z0-9-]+)\/(?:[a-z0-9._-]+\/)*$/i.test(base) ||
        new URL(base).href !== base || !Array.isArray(names) || !names.length) {
        throw new Error("Review the registry endpoint format.");
    }
    for (const tld of names) {
        if (!/^[a-z0-9-]{1,63}$/.test(tld) || used.has(tld)) {
            throw new Error("Review the TLD entries.");
        }
        used.add(tld);
    }
    services.push([base, names.sort()]);
}
if (!services.length) throw new Error("No HTTPS services found.");
const lines = services.map(service => "    " + JSON.stringify(service)).sort();
const output = [
    "{", '  "publication": ' + JSON.stringify(source.publication) + ",",
    '  "services": [', lines.join(",\n"), "  ]", "}", ""
];
await writeFile(new URL("../data/rdapServers.json", import.meta.url), output.join("\n"));
console.log(used.size, "TLDs mapped to HTTPS services.");
