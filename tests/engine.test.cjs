const test = require("node:test"),
  assert = require("node:assert/strict");
const { empty, shuffle, tournament } = require("../engine.js");
function draw(n, count = 4) {
  return {
    ...empty("2027-01-12"),
    names: Array.from({ length: n }, (_, i) => "Team " + (i + 1)),
    tables: count,
    seeds: shuffle(n),
  };
}
for (const n of [
  2, 3, 4, 5, 6, 7, 8, 9, 15, 16, 17, 31, 32, 33, 35, 58, 66, 74, 78, 81, 86, 96, 102, 128, 129,
]) {
  test("Complete tournament for " + n + " teams", () => {
    const data = draw(n, n % 2 ? 4 : 5);
    for (let step = 0; step < 3 * n + 10; step++) {
      const t = tournament(data);
      const active = t.tables.filter(Boolean);
      const contenders = active.concat(t.queue).flatMap((m) => m.teams);
      assert.equal(new Set(contenders).size, contenders.length);
      assert(!contenders.includes(null));
      if (t.complete) {
        assert.equal(t.finished.length, t.total);
        assert.equal(t.results.length, n);
        const places = t.results.map((r) => r.place);
        let expected = Array.from({ length: n }, (_, i) =>
          i < 6 ? i + 1 : 2 ** Math.floor(Math.log2(i)) + 1,
        );
        if (n > 6) expected[6] = 7;
        if (n > 7) expected[7] = 7;
        assert.deepEqual(places, expected);
        assert.equal(t.results[0].id, t.rounds.at(-1).games[0].winner);
        if (n >= 16) assert.equal(places.filter((v) => v === 9).length, 8);
        return;
      }
      assert(active.length > 0);
      const m = active.find((m) => m.status === "ready") || active[step % active.length];
      data.actions.push(
        m.status === "ready"
          ? { type: "start", id: m.id }
          : { type: "win", id: m.id, team: m.teams[step % 2] },
      );
    }
    assert.fail("Tournament stalled");
  });
}
test("Table changes, deferral, restore and undo", () => {
  const d = draw(35);
  let t = tournament(d);
  const first = t.tables[0],
    next = t.queue[0];
  d.actions.push({ type: "skip", id: first.id });
  assert.equal(tournament(d).tables[0].id, next.id);
  d.actions.push({ type: "resize", count: 5 });
  t = tournament(d);
  assert.equal(t.tables.length, 5);
  const m = t.tables[4];
  d.actions.push({ type: "start", id: m.id });
  d.actions.push({ type: "resize", count: 4 });
  assert.throws(() => tournament(d));
  d.actions.pop();
  d.actions.push({ type: "win", id: m.id, team: m.teams[0] });
  assert.equal(tournament(JSON.parse(JSON.stringify(d))).finished.length, 1);
  d.actions.pop();
  assert.equal(tournament(d).tables[4].status, "playing");
});
test("Reject bad backups, invalid winners and duplicate names", () => {
  const d = draw(10),
    m = tournament(d).tables[0];
  assert.throws(() => tournament({ ...d, version: 2 }));
  assert.throws(() => tournament({ ...d, seeds: Array(10).fill(1) }));
  d.actions = [
    { type: "start", id: m.id },
    { type: "win", id: m.id, team: 99 },
  ];
  assert.throws(() => tournament(d));
  d.actions = [];
  d.names[1] = "TEAM 1";
  assert.throws(() => tournament(d));
});
