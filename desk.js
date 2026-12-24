"use strict";
let zoom = 100;
const themeKey = storageKey + ".theme";
const archivesKey = storageKey + ".history";
const root = document.documentElement;
try {
  root.dataset.theme = localStorage.getItem(themeKey) === "light" ? "light" : "dark";
} catch {
  root.dataset.theme = "dark";
}
function updateTools() {
  const dark = root.dataset.theme === "dark";
  $("theme").innerHTML = icon(dark ? "sun" : "moon");
  $("theme").title = dark ? "Switch to light mode" : "Switch to dark mode";
  $("theme").setAttribute("aria-label", $("theme").title);
  $("full").innerHTML = icon(document.fullscreenElement ? "shrink" : "expand");
  $("full").title = document.fullscreenElement ? "Exit full screen" : "Full screen";
  $("full").setAttribute("aria-label", $("full").title);
  $("full").hidden = !document.fullscreenEnabled;
}
document.addEventListener("fullscreenchange", updateTools);
function heading() {
  const title = { tables: "Tables", bracket: "Bracket", trophy: "Results" }[view];
  let tools = "";
  if (board) {
    tools =
      btn("find", "Find team", "search", "finder", 'title="Find a team (/)"') +
      btn("history", "History", "clock");
    if (view === "tables") tools += small("screen", "Open spectator display", "screen");
    if (view === "tables" && !board.complete)
      tools += btn("adjust", "Tables · " + board.tables.length, "gear");
    if (view === "trophy" && board.complete) tools += btn("csv", "Export CSV", "download", "primary");
  }
  return `<div class="summary line"><div><div class="kicker">Beer Pong · ${dateLabel(data.date)}</div><h1>${title}</h1></div><div class="summary-tools">${tools}</div></div>`;
}
function seed(id) {
  return data.seeds.indexOf(id) + 1;
}
function sideName(m, i) {
  const input = m.inputs[i],
    team = Pong.entrant(input);
  if (team === undefined) return (input.side === "winner" ? "Winner" : "Loser") + " of #" + input.source.id;
  return team === null ? "Bye" : esc(data.names[team]);
}
const matchTitle = (m) => "#" + m.id + " · " + m.title;
const label = (m) =>
  ({
    ready: "Ready",
    playing: "Playing",
    held: "Postponed",
    queued: "Queued",
    waiting: "Waiting",
    done: m.forfeit ? "DQ" : "Completed",
    bye: "Bye",
  })[m.status];
function tableLabel(m) {
  return m.table ? "Table " + m.table : "Match #" + m.id;
}
function pair(m) {
  return `<div class="pair">${sideName(m, 0)}<span>vs</span>${sideName(m, 1)}</div>`;
}
function sides(m, score) {
  return [0, 1]
    .map((i) => {
      const id = Pong.entrant(m.inputs[i]),
        winner = m.winner != null && m.winner === id;
      const result = m.status === "done" ? (winner ? "1" : m.forfeit ? "DQ" : "0") : winner ? "✓" : "";
      return `<span class="competitor ${winner ? "won" : ""} ${id == null ? "placeholder" : ""}"><span class="seed">${id == null ? "" : seed(id)}</span><span class="entrant" title="${sideName(m, i)}">${sideName(m, i)}</span>${score ? "<b>" + result + "</b>" : ""}</span>`;
    })
    .join("");
}
function tableCard(m, i, readonly = false) {
  const live = m?.status === "playing";
  return `<article class="card table-card ${live ? "live" : m ? "assigned" : "free"}">
 <div class="line"><h2>Table ${i + 1}</h2><span class="pill">${m ? label(m) : "Free"}</span></div>
 ${
   m
     ? `<div class="sub">${matchTitle(m)}</div><div class="competitors">${sides(m, false)}</div>
 ${readonly ? "" : `<div class="buttons">${live ? btn("choose:" + m.id, "Report score", "trophy", "primary wide") : btn("play:" + m.id, "Start match", "play", "dark wide")}${small("match:" + m.id, "Table " + (i + 1) + " options · Postpone or disqualify", "menu")}</div>`}`
     : `<div class="idle">${icon("table")}${board.complete ? "Finished" : "Waiting for a match"}</div>`
 }
 </article>`;
}
function nextRows(queue, readonly = false) {
  return (
    queue
      .map(
        (m) =>
          `<div class="queue-row"><span class="index">#${m.id}</span>${pair(m)}<span class="sub">${m.title}</span>${readonly ? "" : small("match:" + m.id, "Match " + m.id + " options", "menu")}</div>`,
      )
      .join("") ||
    '<p class="copy">' + (board.complete ? "All matches complete." : "No more pairs ready yet.") + "</p>"
  );
}
function tablesView() {
  const count = board.tables.filter((m) => m?.status === "playing").length;
  const stats = [
    ["Registered teams", data.names.length],
    ["Teams remaining", data.names.length - board.results.length],
    ["Tables in play", count + " / " + board.tables.length],
    ["Matches complete", board.finished.length + " / " + board.total],
  ];
  const held = board.held.length
    ? `<section class="card held"><h2>${icon("pause")} Postponed <span class="badge">${board.held.length}</span></h2>${board.held.map((m) => `<div class="queue-row"><span class="index">#${m.id}</span>${pair(m)}${btn("recall:" + m.id, "Recall", "undo", "secondary")}${small("match:" + m.id, "Postponed match " + m.id, "menu")}</div>`).join("")}</section>`
    : "";
  $("stage").innerHTML =
    `<div class="numbers">${stats.map(([k, v]) => "<div><span>" + k + "</span><b>" + v + "</b></div>").join("")}</div>
 <div class="table-grid">${board.tables.map((m, i) => tableCard(m, i)).join("")}</div>
 ${held}
 <div class="activity"><section class="card"><h2>${icon("list")}Up next <span class="badge">${board.queue.length}</span></h2>
 <div class="scroll">${nextRows(board.queue)}</div></section>
 <section class="card"><div class="line"><h2>${icon("clock")}Recent results</h2>${btn("history", "View all", "", "link")}</div>
 ${
   board.finished
     .slice(0, 6)
     .map((m) =>
       btn(
         "match:" + m.id,
         "<strong>" +
           esc(data.names[m.winner]) +
           '</strong><span class="sub">#' +
           m.id +
           (m.table ? " · T" + m.table : "") +
           (m.forfeit ? " · DQ" : "") +
           "</span>",
         "check",
         "result-line",
       ),
     )
     .join("") || '<p class="copy">Winners appear here after score reporting.</p>'
 }</section></div>`;
}
function bracketGame(m) {
  return `<button data-do="match:${m.id}" id="game-${m.id}" class="game ${m.status}"><span class="match-id">#${m.id}</span><span class="box">${sides(m, true)}</span><span class="under">${m.table && m.status !== "done" ? tableLabel(m) + " · " : ""}${["ready", "playing", "held", "queued"].includes(m.status) ? label(m) : ""}</span></button>`;
}
function bracketView() {
  const placement = board.placements.length;
  const rounds = board.rounds.map((round, i) => `<option value="${i}">${round.title}</option>`).join("");
  $("stage").innerHTML = `<div class="bracketbar">
 <select aria-label="Jump to round" id="jump"><option value="">Jump to round</option>${rounds}${placement ? '<option value="playoffs">Placement matches</option>' : ""}</select>
 ${btn("current", "Active match", "play", "link", board.complete ? "disabled" : "")}
 <div class="zoom">${small("out", "Zoom out", "minus")}${btn("normal", zoom + "%", "", "percent")}${small("in", "Zoom in", "plus")}</div></div>
 <div class="tree" id="tree" tabindex="0" aria-label="Bracket, scroll for more rounds"><div class="draw" style="zoom:${zoom}%">${board.rounds.map((round) => `<div class="round"><h3>${round.title}</h3>${round.games.map((m) => `<div class="slot">${bracketGame(m)}</div>`).join("")}</div>`).join("")}</div></div>
 ${placement ? `<section class="card play-offs"><h2>${icon("trophy")}Placement matches</h2><div class="table-grid">${board.placements.map((m) => `<div><h3>${m.title}</h3>${bracketGame(m)}</div>`).join("")}</div></section>` : ""}`;
  $("jump").onchange = ({ target }) => {
    if (!target.value) return;
    if (target.value === "playoffs") document.querySelector(".play-offs").scrollIntoView();
    else {
      const round = board.rounds[Number(target.value)];
      focusGame(
        round.games.find((m) => ["ready", "playing", "held"].includes(m.status)) ||
          round.games.find((m) => m.status !== "bye") ||
          round.games[0],
      );
    }
    target.value = "";
  };
  updateZoom(zoom);
}
function getTreeScroll() {
  return $("tree") ? [$("tree").scrollLeft, $("tree").scrollTop] : null;
}
function restoreTreeScroll(pos) {
  if (pos && $("tree")) $("tree").scrollTo(...pos);
}
function updateZoom(amount) {
  const tree = $("tree"),
    ratio = amount / zoom;
  document.querySelector(".draw").style.zoom = amount + "%";
  tree.scrollTo(
    (tree.scrollLeft + tree.clientWidth / 2) * ratio - tree.clientWidth / 2,
    (tree.scrollTop + tree.clientHeight / 2) * ratio - tree.clientHeight / 2,
  );
  zoom = amount;
  document.querySelector(".percent").textContent = amount + "%";
  document.querySelector('[data-do="out"]').disabled = amount <= 50;
  document.querySelector('[data-do="in"]').disabled = amount >= 150;
}
function focusGame(m) {
  if (!m) return;
  modal.close();
  if (view !== "bracket") {
    view = "bracket";
    render();
  }
  const target = $("game-" + m.id);
  target.scrollIntoView({ block: "center", inline: "center" });
  target.focus({ preventScroll: true });
}
function matchInfo(m) {
  const choices = [];
  const choice = (op, caption, ic, style = "menu-row") =>
    choices.push(btn(op + ":" + m.id, caption, ic, style));
  if (m.status === "ready") choice("play", "Start match", "play", "primary wide");
  if (m.status === "playing") choice("choose", "Report score", "trophy", "primary wide");
  if (m.status === "held") choice("recall", "Recall match", "undo", "primary wide");
  if (["ready", "playing", "queued"].includes(m.status)) choice("postpone", "Postpone match", "pause");
  if (["ready", "playing", "queued", "held"].includes(m.status))
    choice("disqualify", "Disqualify team", "ban");
  if (m.status === "done") choice("correct", "Correct result", "edit", "primary wide");
  if (view !== "bracket") choice("locate", "Show in bracket", "bracket");
  const info =
    m.status === "done"
      ? esc(data.names[m.winner]) + " won" + (m.forfeit ? " by disqualification" : "")
      : label(m);
  dialog(
    matchTitle(m),
    `<p class="copy">${m.table ? tableLabel(m) + " · " : ""}${info}</p><div class="competitors">${sides(m, true)}</div><div class="menu-items">${choices.join("")}</div>`,
  );
}
function missing(m) {
  dialog(
    "Disqualify which team?",
    `<p class="copy">Select the absent team. Its opponent advances. The absent team gets zero points and leaves all remaining playoffs.</p><div class="winners">${m.teams.map((id) => btn("dq:" + m.id + ":" + id, esc(data.names[id]), "ban", "secondary wide")).join("")}</div>${btn("cancel", "Cancel", "", "link")}`,
  );
}
function correct(m) {
  const choices = m.teams
    .map((team) =>
      btn(
        "change:" + m.id + ":" + team,
        esc(data.names[team]),
        "trophy",
        "secondary wide",
        team === m.winner && !m.forfeit ? "disabled" : "",
      ),
    )
    .join("");
  dialog(
    "Correct result · #" + m.id,
    `<p class="copy">Recorded winner: <b>${esc(data.names[m.winner])}</b>${m.forfeit ? " (opponent disqualified)" : ""}. Choose the actual winner.</p><div class="winners">${choices}</div>
 ${m.forfeit ? "" : btn("disqualify:" + m.id, "Disqualify a team instead", "ban", "link")}`,
  );
}
function changeResult(m, team, forfeit) {
  const { next, affected } = Pong.correction(data, board, m.id, team, forfeit);
  const resets = affected.filter((a) => ["playing", "done", "held"].includes(a.status));
  const notice = resets.length
    ? '<div class="caution">These matches must be reset because their teams change.<ul>' +
      resets
        .map(
          (a) =>
            "<li>" +
            matchTitle(a) +
            " · " +
            label(a) +
            (a.table ? " · " + tableLabel(a) : "") +
            "<br>" +
            sideName(a, 0) +
            " vs " +
            sideName(a, 1) +
            "</li>",
        )
        .join("") +
      "</ul></div>"
    : "";
  dialog(
    "Confirm correction",
    `<p class="copy">Match #${m.id} · ${esc(data.names[team])} wins${forfeit ? " by disqualification. " + esc(data.names[m.teams.find((t) => t !== team)]) + " receives zero points." : "."}</p>${notice}
 <p class="copy">${affected.length ? "Affected pairings will be updated. " : ""}Unrelated matches keep their results.</p>`,
    "Apply correction",
    () => {
      commit(next, view === "trophy" ? "tables" : view);
      flash("Match #" + m.id + " corrected");
    },
  );
}
function teamRecord(id) {
  return board.finished
    .filter((m) => m.teams.includes(id))
    .reverse()
    .map(
      (m) =>
        `<span class="record ${m.winner === id ? "win" : "loss"}" title="Match #${m.id}">${m.winner === id ? "W" : m.forfeit ? "DQ" : "L"}</span>`,
    )
    .join("");
}
function currentTeam(id) {
  const result = board.results.find((t) => t.id === id);
  const game = board.matches.find(
    (m) => !["done", "bye"].includes(m.status) && m.inputs.some((i) => Pong.entrant(i) === id),
  );
  if (result)
    return {
      description:
        result.place === "DQ"
          ? "Disqualified"
          : result.place === 1
            ? "Champion"
            : "Finished · #" + result.place,
    };
  if (!game) return { description: "Waiting for opponent" };
  const description = game.table
    ? tableLabel(game) + " · " + label(game)
    : game.status === "queued"
      ? "Queue · " + (board.queue.indexOf(game) + 1)
      : game.status === "held"
        ? "Postponed"
        : "Waiting for opponent";
  return { game, description };
}
function profile(id) {
  const { game, description } = currentTeam(id);
  const past = board.finished.filter((m) => m.teams.includes(id));
  const next = game
    ? btn(
        "match:" + game.id,
        `<span>${matchTitle(game)}<br>vs ${sideName(
          game,
          game.inputs.findIndex((i) => Pong.entrant(i) !== id),
        )}</span>`,
        "arrow",
        "menu-row trailing",
      ) + btn("locate:" + game.id, "Show in bracket", "bracket", "link")
    : "";
  dialog(
    data.names[id],
    `<p class="copy">${description}</p>${next}<h3>Match history</h3>${past.map((m) => btn("match:" + m.id, `#${m.id} · ${m.winner === id ? "Won" : m.forfeit ? "DQ" : "Lost"} vs ${esc(data.names[m.teams.find((t) => t !== id)])}`, "arrow", "menu-row trailing")).join("") || '<p class="copy">No completed matches.</p>'}${btn("find", "Find another team", "search", "link")}`,
  );
}
function showTeams() {
  const q = Pong.key($("lookup").value);
  $("hits").innerHTML =
    data.names
      .map((name, id) => ({ name, id }))
      .filter((t) => Pong.key(t.name).includes(q))
      .map((t) =>
        btn(
          "profile:" + t.id,
          `<strong>${esc(t.name)}</strong><span>${currentTeam(t.id).description}</span>`,
          "",
          "hit",
        ),
      )
      .join("") || '<p class="copy">No matching teams.</p>';
}
function showPast() {
  const q = Pong.key($("past-filter").value);
  $("hits").innerHTML =
    board.finished
      .filter(
        (m) => !q || m.teams.some((t) => Pong.key(data.names[t]).includes(q)) || ("#" + m.id).includes(q),
      )
      .map((m) =>
        btn(
          "match:" + m.id,
          `<span><strong>${esc(data.names[m.winner])}</strong> beat ${esc(data.names[m.loser])}${m.forfeit ? " · DQ" : ""}<small>${matchTitle(m)}${m.table ? " · " + tableLabel(m) : ""}</small></span>`,
          "edit",
          "hit trailing",
        ),
      )
      .join("") || '<p class="copy">No matching results.</p>';
}
function getArchives() {
  return JSON.parse(localStorage.getItem(archivesKey) || "[]");
}
function archiveCurrent() {
  try {
    const list = getArchives();
    const snapshot = Cloud.local(data);
    if (JSON.stringify(list[0]) !== JSON.stringify(snapshot)) {
      list.unshift(snapshot);
      localStorage.setItem(archivesKey, JSON.stringify(list));
    }
  } catch {
    throw Error("Could not archive this event. Download a backup before clearing space in your browser.");
  }
}
function archives() {
  const list = getArchives();
  dialog(
    "Tournament history",
    `${Cloud.nav("local-history")}<p class="copy">Previous events saved in this browser. Choose an event to review or reopen it.</p><div class="event-history" id="hits">${
      list
        .map((item, i) => {
          const t = Pong.tournament(item);
          return btn(
            "past:" + i,
            `<strong>${dateLabel(item.date)}</strong><span>${item.names.length} teams · ${item.sync?.conflict ? "Sync conflict" : item.sync?.dirty ? "Pending save" : t?.complete ? "Winner · " + esc(t.results[0].name) : t ? "In progress" : "Registration"}</span>`,
            "",
            "hit",
          );
        })
        .join("") || '<p class="copy">No previous events yet.</p>'
    }</div>`,
  );
}
function archiveDetails(index) {
  const entry = getArchives()[index],
    t = Pong.tournament(entry);
  dialog(
    dateLabel(entry.date),
    `<p class="copy">${entry.names.length} teams${t ? " · " + t.finished.length + " matches complete" : ""}</p>
 <div id="hits">${t?.results.length ? t.results.map((r) => `<div class="hit"><strong>${r.place} · ${esc(r.name)}</strong><span>${pointLabel(r.place)}</span></div>`).join("") : entry.names.map((n) => '<div class="hit">' + esc(n) + "</div>").join("")}</div>
 <div class="end">${btn("archives", "Back")}${btn("reopen:" + index, "Reopen event", "folder", "primary")}</div>`,
  );
}
function handleDesk(op, id, arg, action) {
  const m = board?.matches[id - 1];
  const team = Number(action.split(":")[2]);
  switch (op) {
    case "theme":
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(themeKey, root.dataset.theme);
      } catch {}
      updateTools();
      updateScreen();
      break;
    case "full":
      (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() =>
        flash("Use your browser’s full screen command."),
      );
      break;
    case "screen":
      modal.close();
      openScreen();
      break;
    case "match":
      matchInfo(m);
      break;
    case "postpone":
      confirmBox(
        "Postpone match #" + id + "?",
        "This pair will stay off the tables until you recall it. Any other ready pair can take the table.",
        "Postpone",
        () => run({ type: "hold", id }),
      );
      break;
    case "recall":
      run({ type: "recall", id });
      modal.close();
      flash(
        "Match #" +
          id +
          " recalled · " +
          (board.matches[id - 1].table ? tableLabel(board.matches[id - 1]) : "Next available table"),
      );
      break;
    case "disqualify":
      missing(m);
      break;
    case "dq": {
      const opponent = m.teams.find((t) => t !== team);
      if (m.status === "done") changeResult(m, opponent, true);
      else
        confirmBox(
          "Disqualify " + data.names[team] + "?",
          data.names[opponent] +
            " advances. " +
            data.names[team] +
            " leaves the tournament with zero points.",
          "Disqualify",
          () => run({ type: "dq", id, team: opponent }),
        );
      break;
    }
    case "correct":
      correct(m);
      break;
    case "change":
      changeResult(m, team, false);
      break;
    case "locate":
      focusGame(m);
      break;
    case "current":
      focusGame(
        board.tables.find((t) => t?.status === "playing") || board.tables.find(Boolean) || board.held[0],
      );
      break;
    case "out":
    case "in":
    case "normal":
      updateZoom(op === "normal" ? 100 : zoom + (op === "out" ? -10 : 10));
      break;
    case "find":
      dialog(
        "Find team",
        '<input id="lookup" aria-label="Find team" type="search" placeholder="Search team names…" autocomplete="off"><div id="hits"></div>',
      );
      showTeams();
      break;
    case "profile":
      profile(id);
      break;
    case "history":
      dialog(
        "Match history",
        '<input id="past-filter" aria-label="Search match history" type="search" placeholder="Team name or match number"><div id="hits"></div>',
      );
      showPast();
      break;
    case "archives":
      if (getArchives().length) archives();
      else Cloud.actOn("published");
      break;
    case "past":
      archiveDetails(id);
      break;
    case "reopen": {
      const entry = getArchives()[id];
      replacePrompt(
        PongSync.snapshot(entry),
        "Reopen saved tournament?",
        "Reopen event",
        Cloud.archiveLink(entry),
      );
      break;
    }
    case "play":
      modal.close();
      return false;
    default:
      return false;
  }
  return true;
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    board &&
    !modal.open &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.matches("input,textarea,select")
  ) {
    e.preventDefault();
    act("find");
  }
});
// Keep the second window read-only. Only send rendered table, queue and podium data.
let screenWindow;
function openScreen() {
  screenWindow =
    screenWindow && !screenWindow.closed
      ? screenWindow
      : window.open("", "_blank", "popup,width=1180,height=720");
  if (!screenWindow) {
    flash("Allow popups for the spectator display.");
    return;
  }
  const win = screenWindow;
  let doc;
  try {
    doc = win.document;
  } catch {
    screenWindow = null;
    openScreen();
    return;
  }
  doc.documentElement.lang = "en";
  doc.head.innerHTML =
    '<meta charset="utf-8"><title>PongDesk · Spectator display</title><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="desk.css">';
  doc.body.className = "audience";
  doc.body.ondblclick = () => {
    if (doc.fullscreenElement) doc.exitFullscreen();
    else doc.documentElement.requestFullscreen?.();
  };
  updateScreen();
  win.focus();
  flash("Double-click the display to enter full screen.");
}
function updateScreen() {
  if (!screenWindow || screenWindow.closed) return;
  let doc;
  try {
    doc = screenWindow.document;
  } catch {
    screenWindow = null;
    return;
  }
  doc.documentElement.dataset.theme = root.dataset.theme;
  const title = board?.complete ? "Final standings" : board ? "Now playing" : "Registration open";
  const content = board?.complete
    ? board.results
        .slice(0, 8)
        .map(
          (t) =>
            '<div class="result-line"><span class="index">' +
            t.place +
            "</span><strong>" +
            esc(t.name) +
            "</strong></div>",
        )
        .join("")
    : board
      ? '<div class="table-grid">' +
        board.tables.map((m, i) => tableCard(m, i, true)).join("") +
        "</div><h2>Up next</h2>" +
        nextRows(board.queue.slice(0, 5), true)
      : "<p>Give your team name to the organiser.</p>";
  doc.body.innerHTML = `<main><div class="audience-heading"><div><div class="kicker">${demo ? "Practice · " : ""}Erasmus Life Athens · Beer Pong · ${dateLabel(data.date)}</div><h1>${title}</h1></div><img class="ela-logo" src="ela-logo.png" alt="" width="80" height="80" /></div>${content}</main>`;
}
window.addEventListener("pagehide", () => {
  if (screenWindow && !screenWindow.closed) screenWindow.close();
});
render();
Cloud.boot();
