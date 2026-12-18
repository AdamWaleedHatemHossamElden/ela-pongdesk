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
const { correction } = require("../engine.js");
function record(d, m, choice = 0) {
  if (m.status !== "playing") d.actions.push({ type: "start", id: m.id });
  d.actions.push({ type: "win", id: m.id, team: m.teams[choice] });
  return tournament(d);
}
test("Postponement survives new results, reload and resize until recalled", () => {
  const d = draw(78);
  let t = tournament(d);
  const m = t.tables[0];
  d.actions.push({ type: "hold", id: m.id });
  for (let i = 0; i < 12; i++) {
    t = record(d, tournament(d).tables[i % 4]);
    assert.equal(t.held[0].id, m.id);
    assert(!t.queue.some((q) => q.id === m.id));
  }
  d.actions.push({ type: "resize", count: 5 }, { type: "recall", id: m.id });
  t = tournament(JSON.parse(JSON.stringify(d)));
  assert.equal(t.queue[0].id, m.id);
  assert.equal(record(d, t.tables[2]).tables[2].id, m.id);
});
test("Correcting a completed quarterfinal protects independent results and tables", () => {
  const d = draw(8);
  let t = tournament(d);
  for (const m of t.tables) t = record(d, m);
  const quarter = t.rounds[0].games[0],
    semi = t.rounds[1].games[0];
  t = record(d, semi);
  const other = t.rounds[1].games[1];
  d.actions.push({ type: "start", id: other.id });
  t = tournament(d);
  const { next, affected } = correction(d, t, quarter.id, quarter.loser);
  const updated = tournament(next);
  assert(affected.some((m) => m.id === semi.id));
  assert(affected.some((m) => m.title === "5th place playoff"));
  assert.equal(updated.matches[other.id - 1].table, other.table);
  assert.equal(updated.matches[other.id - 1].status, "playing");
  assert.equal(updated.finished.length, 4);
  assert.equal(updated.matches[quarter.id - 1].winner, quarter.loser);
  next.actions.pop();
  assert.deepEqual(
    tournament(next).finished.map((m) => m.id),
    t.finished.map((m) => m.id),
  );
});
test("Completed tournament can be corrected through both placement branches and replayed", () => {
  let d = draw(16),
    t = tournament(d);
  while (!t.complete) t = record(d, t.tables.find(Boolean));
  const q = t.rounds.at(-3).games[0];
  const change = correction(d, t, q.id, q.loser);
  d = change.next;
  t = tournament(d);
  assert.equal(t.complete, false);
  assert(t.finished.length >= 10);
  while (!t.complete) t = record(d, t.tables.find(Boolean));
  assert.equal(t.results.length, 16);
  assert.equal(t.finished.length, t.total);
});
test("Disqualification advances the opponent and removes the absent team from playoffs", () => {
  for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 16, 35, 78]) {
    const d = draw(n);
    let t = tournament(d),
      guard = 0;
    while (!t.complete) {
      const m = t.tables.find(Boolean);
      assert(m && guard++ < n + 6);
      if (guard % 3 === 0 || guard === 1) {
        d.actions.push({ type: "hold", id: m.id }, { type: "dq", id: m.id, team: m.teams[1] });
        t = tournament(d);
        assert(!t.tables.concat(t.queue).some((active) => active && active.teams.includes(m.teams[0])));
        assert.equal(t.results.find((r) => r.id === m.teams[0]).place, "DQ");
      } else t = record(d, m);
    }
    assert.equal(t.results.length, n);
    assert.equal(t.finished.length, t.total);
  }
});
test("Reversing a forfeit restores the lost placement opportunity", () => {
  const d = draw(8);
  const m = tournament(d).tables[0];
  d.actions.push({ type: "dq", id: m.id, team: m.teams[0] });
  let t = tournament(d);
  assert.equal(t.total, 10);
  const { next } = correction(d, t, m.id, m.teams[0]);
  t = tournament(next);
  assert.equal(t.total, 11);
  assert(!t.results.some((r) => r.place === "DQ"));
});
