import { test } from "node:test";
import assert from "node:assert/strict";
import { createMonitor, relevant } from "../protection/monitor.js";
import { identityFixture } from "./identityFixtures.js";
import { liveFixture } from "./liveFixture.js";

function setup() {
    const state = { url: "https://desk.test/", snapshot: { passwords: { fields: 1, signals: { code: false } } } };
    const pending = [], shown = [];
    const monitor = createMonitor({
        read: () => state,
        request: () => new Promise(resolve => pending.push(resolve)),
        display: (warning, dismiss) => {
            shown.push(warning.title);
            state.dismiss = dismiss;
            return { close: () => { state.closed = true; } };
        },
        stop: () => { state.stopped = true; },
        schedule: () => { state.scheduled = true; }
    });
    async function run(title = "Suspicious") {
        const done = monitor.scan();
        pending.shift()?.({ warning: title ? { title } : null });
        await done;
    }
    return { state, pending, shown, monitor, run };
}

test("a response from before a DOM change cannot display stale evidence", async () => {
    const { monitor, pending, state, shown } = setup();
    const done = monitor.scan();
    state.snapshot.passwords.fields = 0;
    pending.shift()({ warning: { title: "Old" } });
    await done;
    assert.deepEqual(shown, []);
    assert.equal(state.scheduled, true);
});
test("out-of-order replies cannot downgrade a stronger warning", async () => {
    const { monitor, pending, state, shown } = setup();
    const first = monitor.scan();
    state.snapshot.passwords.signals.pin = true;
    const second = monitor.scan();
    pending[1]({ warning: { title: "High Risk" } });
    await second;
    pending[0]({ warning: { title: "Suspicious" } });
    await first;
    assert.deepEqual(shown, ["High Risk"]);
});
test("a dismissal lasts through repeat checks but ends after the login disappears", async () => {
    const { state, shown, run } = setup();
    await run();
    state.dismiss();
    state.snapshot.ready = "complete";
    await run();
    assert.equal(shown.length, 1);
    state.snapshot.passwords.fields = 0;
    await run(null);
    state.snapshot.passwords.fields = 1;
    await run();
    assert.equal(shown.length, 2);
});
test("same-page navigation clears previous warnings immediately on scan", async () => {
    const { state, run } = setup();
    await run();
    state.url += "help";
    await run(null);
    assert.ok(state.closed);
});
test("reset cancels an in-flight result", async () => {
    const { monitor, pending, shown } = setup();
    const done = monitor.scan();
    monitor.reset();
    pending[0]({ warning: { title: "Old" } });
    await done;
    assert.equal(shown.length, 0);
});
test("ordinary text changes are ignored but heading edits and nested forms qualify", () => {
    const text = tag => ({ type: "characterData", target: { parentElement: { matches: s => s.includes(tag) } } });
    assert.equal(relevant(text("span")), false);
    assert.equal(relevant(text("h1")), true);
    const wrapper = { nodeType: 1, matches: () => false, querySelector: s => s.includes("input") };
    assert.ok(relevant({ type: "childList", target: {}, addedNodes: [], removedNodes: [wrapper] }));
});
test("local scenarios use disabled fields and accurate expected warnings", () => {
    for (const id of ["debit","seed"]) assert.match(identityFixture("/signals/" + id), /expect <b>High Risk/);
    assert.match(liveFixture, /input.disabled = true/);
    assert.match(liveFixture, /form-action 'none'/);
    assert.doesNotMatch(liveFixture, /<form|\.value|fetch\(/);
});
