import { checkBuild } from "./extensionPolicy.js";
import { fileURLToPath } from "node:url";

const count = checkBuild(fileURLToPath(new URL("../", import.meta.url)));
console.log("Extension checks passed:", count, "files match local artifacts.");
console.log("Manifest V3 | activeTab + scripting + optional web access | RDAP paths only | options connections disabled");
console.log("Static checks only. Verify browser behavior in Chrome.");
