import { inspectTree, checkBuild } from "./extensionPolicy.js";
import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

// Build only extension files. Test fixtures and lab scenarios stay outside dist.
inspectTree("dist", false);
const pages = ["popup", "options"];
await build({
    entryPoints: pages.map(page => `${page}/${page}.js`),
    outbase: ".",
    outdir: ".",
    entryNames: "[dir]/[name].bundle",
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "chrome120",
    minify: true,
    legalComments: "eof"
});

for (const page of pages) {
    await mkdir(`dist/${page}`, { recursive: true });
    for (const ext of ["html", "css", "bundle.js"]) {
        const file = `${page}/${page}.${ext}`;
        await copyFile(file, `dist/${file}`);
    }
}
for (const file of ["manifest.json", "THIRD_PARTY_NOTICES.txt"]) {
    await copyFile(file, `dist/${file}`);
}
checkBuild(".");
console.log("Zeroveyl is ready to load from dist/.");
