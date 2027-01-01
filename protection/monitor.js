// Compare only the same categorical snapshot used by the manual inspector.
// A result may arrive after another scan, navigation or removal of the form.
export function createMonitor({ read, request, display, stop, schedule }) {
    let revision = 0, previous, dismissed, view, lastUrl;
    const key = state => JSON.stringify([state.url, state.snapshot]);
    function clear() {
        view?.close();
        view = null;
    }
    function reset() {
        revision++;
        previous = dismissed = lastUrl = undefined;
        clear();
    }
    async function scan() {
        const state = read();
        if (!state) return;
        if (lastUrl !== state.url) reset();
        lastUrl = state.url;
        const current = key(state);
        if (current === previous) return;
        previous = current;
        const ticket = ++revision;
        let result;
        try {
            result = await request(state.snapshot);
        } catch {
            if (ticket === revision) stop();
            return;
        }
        if (ticket !== revision) return;
        if (!result || result.stop) return stop();
        const latest = read();
        if (!latest || current !== key(latest)) {
            previous = undefined;
            schedule();
            return;
        }
        const warning = result.warning;
        if (!warning) {
            clear();
            const p = latest.snapshot?.passwords;
            if (p?.fields === 0 && p.signals.code === false) dismissed = undefined;
            return;
        }
        const signature = JSON.stringify(warning);
        if (view?.signature === signature) return;
        clear();
        if (signature === dismissed) return;
        view = display(warning, () => { dismissed = signature; clear(); }, result.theme);
        view.signature = signature;
    }
    return { scan, reset };
}

export function relevant(change) {
    const target = change.target;
    if (change.type === "characterData") return !!target.parentElement?.matches("title,h1");
    if (change.type === "attributes") {
        if (change.attributeName === "contenteditable") return true;
        return target.matches("input,form,base");
    }
    if (target.matches?.("title,h1")) return true;
    for (const group of [change.addedNodes, change.removedNodes]) {
        for (const node of group) {
            const selector = "input,form,base,title,h1";
            if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return true;
        }
    }
    return false;
}
