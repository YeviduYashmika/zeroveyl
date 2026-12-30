import { combineAssessment } from "../detection/combinedAssessment.js";

// A popup owns one session. Address/list, page and registration can finish in
// any order. Only the latest validated snapshot and the independent base persist.
export function createVerdictSession(render) {
    let address = null;
    let snapshot = null;
    let state = "initial";
    function refresh() {
        if (!address || state === "changed") return;
        const { assessment, analysis, listStatus } = address;
        const result = combineAssessment(assessment, snapshot, analysis.hostname);
        let scope = "Address checks";
        if (snapshot) {
            scope = (result.partial ? "Partial page check" : "Address + page") +
                " · Address result was " + assessment.verdict;
        }
        if (state === "pending") scope = snapshot ? "Checking again · Previous result shown" : "Checking page · Address result shown";
        if (state === "failed") scope = snapshot ? "Retry failed · Previous page result shown" : "Page unavailable · Address result shown";
        if (state === "partialRetry") scope = "Incomplete retry · Previous warning shown";
        render(result, analysis, listStatus, scope, state === "checked" ? snapshot : null);
    }
    return {
        setAddress(value) {
            if (state === "changed") return false;
            address = value;
            refresh();
            return true;
        },
        setAge(updated) {
            if (!address || state === "changed") return;
            address = { ...address, assessment: updated };
            refresh();
        },
        onPage(event, value) {
            if (state === "changed") return;
            state = event;
            if (event === "changed") {
                address = snapshot = null;
                render(null, null, "skipped", "Page changed");
                return;
            }
            if (event === "checked") {
                // Never let an incomplete retry remove a stronger page warning.
                if (snapshot && address) {
                    const { assessment, analysis } = address;
                    const previous = combineAssessment(assessment, snapshot, analysis.hostname);
                    const next = combineAssessment(assessment, value, analysis.hostname);
                    const weaker = previous.level === "high" ? next.level !== "high" :
                        previous.level === "suspicious" && ["low", "unknown"].includes(next.level);
                    if (next.partial && weaker) state = "partialRetry";
                }
                if (state === "checked") snapshot = value;
            }
            refresh();
        }
    };
}
