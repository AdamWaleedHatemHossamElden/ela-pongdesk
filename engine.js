// The shuffled seeds and an ordered action log are the source of truth.
// Replaying a backup reproduces the table assignments, including skipped matches.
const Pong = (() => {
  const key = (name) => name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const clean = (name) => name.trim().replace(/\s+/g, " ");
  const validCount = (count) => Number.isSafeInteger(count) && count >= 1 && count <= 32;
  function check(ok, message = "Invalid tournament data.") {
    if (!ok) throw new Error(message);
  }
  function empty(date) {
    return { version: 1, date, names: [], tables: 4, seeds: null, actions: [] };
  }
  function shuffle(n) {
    const order = Array.from({ length: n }, (_, i) => i);
    const random = new Uint32Array(1);
    for (let i = n - 1; i > 0; i--) {
      // Rejection sampling avoids modulo bias.
      const limit = Math.floor(4294967296 / (i + 1)) * (i + 1);
      do {
        crypto.getRandomValues(random);
      } while (random[0] >= limit);
      const j = random[0] % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  function validate(data) {
    check(data?.version === 1 && typeof data.date === "string" && /^\d{4}-\d\d-\d\d$/.test(data.date));
    check(!isNaN(Date.parse(data.date)) && new Date(data.date).toISOString().slice(0, 10) === data.date);
    check(validCount(data.tables) && Array.isArray(data.names) && Array.isArray(data.actions));
    const n = data.names.length;
    check(
      data.names.every(
        (name) =>
          typeof name === "string" &&
          name.length > 0 &&
          name.length <= 80 &&
          name === clean(name) &&
          !/[\x00-\x1f]/.test(name),
      ),
      "Invalid team name.",
    );
    check(new Set(data.names.map(key)).size === n, "Team names must be unique.");
    if (data.seeds === null) check(data.actions.length === 0);
    else
      check(
        n >= 2 &&
          Array.isArray(data.seeds) &&
          data.seeds.length === n &&
          new Set(data.seeds).size === n &&
          data.seeds.every((i) => Number.isInteger(i) && i >= 0 && i < n),
        "Invalid draw.",
      );
  }
  function tournament(data) {
    validate(data);
    if (!data.seeds) return null;
    const size = 2 ** Math.ceil(Math.log2(data.names.length));
    // Conventional mirrored seed lines keep byes distributed across the draw.
    let order = [0, 1];
    for (let s = 4; s <= size; s *= 2) order = order.flatMap((i) => [i, s - 1 - i]);
    const rounds = [],
      matches = [],
      placements = [],
      ranks = new Map();
    function match(title, a, b, priority, place = 0) {
      const m = {
        id: matches.length + 1,
        title,
        inputs: [a, b],
        priority,
        place,
        status: "waiting",
        table: null,
      };
      matches.push(m);
      return m;
    }
    const advances = (m) => ({ source: m, side: "winner" });
    const drops = (m) => ({ source: m, side: "loser" });
    let slots = order.map((i) => ({ seed: data.seeds[i] ?? null }));
    while (slots.length > 1) {
      const count = slots.length;
      const title = { 2: "Final", 4: "Semifinals", 8: "Quarterfinals" }[count] || "Round of " + count;
      const group = [];
      for (let i = 0; i < count; i += 2) {
        group.push(match(title, slots[i], slots[i + 1], rounds.length, count === 2 ? 1 : 0));
      }
      rounds.push({ title, games: group, field: count });
      slots = group.map(advances);
    }
    if (size >= 8) {
      const q = rounds.at(-3).games.map(drops);
      const a = match("5th place playoff", q[0], q[1], rounds.length - 2);
      const b = match("5th place playoff", q[2], q[3], rounds.length - 2);
      placements.push(a, b, match("5th place", advances(a), advances(b), rounds.length - 1, 5));
    }
    if (size >= 4) {
      const [a, b] = rounds.at(-2).games.map(drops);
      placements.push(match("3rd place", a, b, rounds.length - 1, 3));
    }
    let tables = Array(data.tables).fill(null);
    const queue = [];
    const done = (m) => m.status === "done" || m.status === "bye";
    // Corrections propagate in topological order. Only invalidate a downstream
    // pairing if its actual competitors change, preserving other tables.
    function detach(m) {
      const index = queue.indexOf(m);
      if (index >= 0) queue.splice(index, 1);
      if (m.table && tables[m.table - 1] === m) tables[m.table - 1] = null;
    }
    function refresh(correcting = false) {
      for (const m of matches) {
        if (!correcting && m.status !== "waiting") continue;
        const inputs = m.inputs.map(entrant);
        if (m.status !== "waiting") {
          if (inputs.every((id, i) => id === m.teams[i])) continue;
          detach(m);
          Object.assign(m, {
            status: "waiting",
            table: null,
            teams: undefined,
            winner: undefined,
            loser: undefined,
            forfeit: false,
            recalled: false,
            sequence: undefined,
          });
        }
        if (inputs.includes(undefined)) continue;
        m.teams = inputs;
        if (m.teams.includes(null)) {
          m.status = "bye";
          m.winner = m.teams[0] ?? m.teams[1];
          m.loser = null;
        } else {
          m.status = "queued";
          queue.push(m);
        }
      }
      // Existing assignments stay on their tables. Only fill free tables.
      queue.sort((a, b) => Number(!!b.recalled) - Number(!!a.recalled) || a.priority - b.priority);
      tables.forEach((m, i) => {
        if (!m && queue.length) {
          const next = queue.shift();
          next.status = "ready";
          next.table = i + 1;
          tables[i] = next;
        }
      });
    }
    refresh();
    for (const [sequence, action] of data.actions.entries()) {
      check(action && typeof action === "object");
      if (action.type === "resize") {
        check(validCount(action.count));
        check(
          !tables.slice(action.count).some((m) => m?.status === "playing"),
          "Finish the active match before removing this table.",
        );
        while (tables.length > action.count) {
          const removed = tables.pop();
          if (removed) {
            removed.status = "queued";
            removed.table = null;
            queue.unshift(removed);
          }
        }
        while (tables.length < action.count) tables.push(null);
        refresh();
        continue;
      }
      const m = matches[action.id - 1];
      check(m && m.id === action.id);
      if (action.type === "hold") {
        check(["playing", "ready", "queued"].includes(m.status), "Cannot postpone this match.");
        detach(m);
        Object.assign(m, { table: null, status: "held", recalled: false });
        refresh();
        continue;
      }
      if (action.type === "recall") {
        check(m.status === "held");
        m.recalled = true;
        m.status = "queued";
        queue.push(m);
        refresh();
        continue;
      }
      if (action.type === "correct" || action.type === "dq") {
        const correcting = action.type === "correct";
        check(correcting ? m.status === "done" : ["ready", "queued", "held", "playing"].includes(m.status));
        check(m.teams.includes(action.team));
        if (!correcting) detach(m);
        Object.assign(m, {
          winner: action.team,
          loser: m.teams.find((t) => t !== action.team),
          status: "done",
          forfeit: !correcting || action.forfeit === true,
          sequence,
        });
        refresh(correcting);
        continue;
      }
      check(
        m && m.id === action.id && m.table && tables[m.table - 1] === m,
        "This match is no longer assigned.",
      );
      if (action.type === "start") {
        check(m.status === "ready");
        m.status = "playing";
      } else if (action.type === "skip") {
        check(m.status === "ready" && queue.length > 0, "No other matches are ready.");
        const next = queue.shift();
        next.status = "ready";
        next.table = m.table;
        tables[m.table - 1] = next;
        m.table = null;
        m.status = "queued";
        queue.push(m);
      } else {
        check(
          action.type === "win" && m.status === "playing" && m.teams.includes(action.team),
          "Invalid match result.",
        );
        m.winner = action.team;
        m.loser = m.teams.find((t) => t !== m.winner);
        m.status = "done";
        m.sequence = sequence;
        tables[m.table - 1] = null;
        refresh();
      }
    }
    const setRank = (team, place) => {
      if (team != null) ranks.set(team, place);
    };
    for (const round of rounds) {
      if (round.field >= 16) for (const m of round.games) setRank(m.loser, round.field / 2 + 1);
    }
    for (const m of placements) if (!m.place) setRank(m.loser, 7);
    for (const m of matches)
      if (m.place) {
        setRank(m.winner, m.place);
        setRank(m.loser, m.place + 1);
      }
    const finished = matches.filter((m) => m.status === "done").sort((a, b) => b.sequence - a.sequence);
    const held = matches.filter((m) => m.status === "held");
    const dq = new Set(finished.filter((m) => m.forfeit).map((m) => m.loser));
    for (const id of dq) ranks.set(id, "DQ");
    // A missing quarter- or semifinalist also leaves a bye in the playoffs.
    const quarterLosers = rounds.at(-3)?.games.filter((m) => m.status !== "bye" && !m.forfeit).length || 0;
    const semiLosers = rounds.at(-2)?.games.filter((m) => m.status !== "bye" && !m.forfeit).length || 0;
    const total = data.names.length - 1 + Number(semiLosers === 2) + Math.max(0, quarterLosers - 1);
    const complete = matches.every(done);
    const results = Array.from(ranks, ([id, place]) => ({ id, place, name: data.names[id] })).sort(
      (a, b) =>
        (Number(a.place) || Infinity) - (Number(b.place) || Infinity) || a.name.localeCompare(b.name, "en"),
    );
    return { matches, rounds, placements, tables, queue, held, finished, total, complete, results };
  }
  function entrant(input) {
    if (!input.source) return input.seed;
    if (input.side === "loser" && input.source.forfeit) return null;
    return input.source[input.side];
  }
  function correction(data, board, id, team, forfeit = false) {
    const action = { type: "correct", id, team, forfeit };
    const next = { ...data, actions: [...data.actions, action] };
    const preview = tournament(next);
    const affected = board.matches.filter(
      (m) =>
        m.id !== id &&
        m.teams &&
        m.status !== "bye" &&
        m.teams.some((t, i) => preview.matches[m.id - 1].teams?.[i] !== t),
    );
    return { next, affected };
  }
  return { key, clean, empty, shuffle, tournament, entrant, correction };
})();
if (typeof module !== "undefined") module.exports = Pong;
