import { analyzeWebsite } from "../detection/analysisEngine.js";
import { inputs, measure } from "./evaluation/performance.js";

console.table([measure(analyzeWebsite, inputs())]);
console.log("Offline URL analysis only. Four warm-up batches followed by 15 timed batches.");
