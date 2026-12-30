import test from "node:test";
import assert from "node:assert/strict";
import baseline from "../scripts/evaluation/baseline73.json" with { type: "json" };
import { compare, counts, evaluate } from "../scripts/evaluation/correlation.js";

const rows = compare(evaluate(), baseline);
test("baseline rejects missing or repeated IDs", () => {
    assert.throws(() => compare(rows.slice(1), baseline), /IDs/);
    assert.throws(() => compare([...rows.slice(1), rows[1]], baseline), /IDs/);
});
test("only typo-like names with other hosts escalate", () => {
    const changes = rows.filter(r => r.previous !== r.level);
    assert.deepEqual(changes.map(r => r.id), ["A1","A2","A7","A8","B1","B2","B7","B8"]);
    assert.ok(changes.every(r => r.relation === "other" && r.previous === "suspicious" && r.level === "high"));
});
test("warning coverage stays fixed and unknowns remain separate", () => {
    const current = counts(rows, "level");
    assert.deepEqual(current.map(g => [g.total,g.warnings,g.high,g.low,g.unknown]),
        [[16,9,4,5,2],[16,9,4,5,2]]);
    assert.deepEqual(counts(rows, "previous"), current.map(g => ({ ...g, high: 0 })));
});
