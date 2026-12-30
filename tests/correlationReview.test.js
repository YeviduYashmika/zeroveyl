import test from "node:test";
import assert from "node:assert/strict";
import previous from "../scripts/evaluation/baseline75.json" with { type: "json" };
import baseline from "../scripts/evaluation/baseline73.json" with { type: "json" };
import { compare, counts, evaluate } from "../scripts/evaluation/correlation.js";

const rows = compare(evaluate(), baseline);
test("baseline rejects missing or repeated IDs", () => {
    assert.throws(() => compare(rows.slice(1), baseline), /IDs/);
    assert.throws(() => compare([...rows.slice(1), rows[1]], baseline), /IDs/);
});
test("only external GET escalates a typo in this fixture set", () => {
    const changes = rows.filter(r => r.previous !== r.level);
    assert.deepEqual(changes.map(r => r.id), ["A7","B7"]);
    assert.ok(changes.every(r => r.relation === "other" && r.previous === "suspicious" && r.level === "high"));
});
test("warning coverage stays fixed and unknowns remain separate", () => {
    const current = counts(rows, "level");
    assert.deepEqual(current.map(g => [g.total,g.warnings,g.high,g.low,g.unknown]),
        [[16,9,1,5,2],[16,9,1,5,2]]);
    assert.deepEqual(counts(rows, "previous"), current.map(g => ({ ...g, high: 0 })));
});

test("six high verdicts soften without dropping any existing warning", () => {
    const changed = compare(rows, previous).filter(r => r.level !== r.previous);
    assert.deepEqual(changed.map(r => r.id), ["A1","A2","A8","B1","B2","B8"]);
    assert.ok(changed.every(r => r.previous === "high" && r.level === "suspicious"));
});
