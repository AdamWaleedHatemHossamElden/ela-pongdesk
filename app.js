"use strict";
const paths = {
  screen: "M2 4h20v13H2zM8 21h8m-4-4v4",
  expand: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
  shrink: "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 14A9 9 0 0 1 10 3 9 9 0 1 0 21 14z",
  pause: "M8 4v16M16 4v16",
  ban: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M5 5l14 14",
  folder: "M3 5h7l3 3h8v12H3z",

  teams:
    "M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3a4 4 0 0 1 0 8m2 4a4 4 0 0 1 4 4v2",
  tables: "M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z",
  bracket: "M3 3h5v6H3M3 15h5v6H3M8 6h5v12H8m5-6h8",
  trophy: "M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5m-5 3v6m-5 0h10",
  check: "M5 12l4 4L19 6",
  saved: "M5 18h-.5a4 4 0 0 1 .6-8A7 7 0 0 1 19 9a4.5 4.5 0 0 1 .5 9H18M8 15l3 3 5-6",
  undo: "M9 5 3 11l6 6m-6-6h11q7 0 7 8",
  menu: "M4 12h.2m7.7 0h.2m7.7 0h.2",
  calendar: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 6v6l4 2",
  plus: "M4 12h16m-8-8v16",
  minus: "M4 12h16",
  close: "M6 6l12 12M6 18 18 6",
  edit: "M15 5l4 4m-9 10-6 1 1-6L16 3q1.5-1.5 3 0l2 2q1 1 0 3z",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  paste: "M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  upload: "M12 15V3M7 8l5-5 5 5M4 15v6h16v-6",
  search: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16m6-2 6 6",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  play: "M6 4l13 8-13 8z",
  table: "M3 5h18v14H3zM12 5v14M3 12h18",
  gear: "M3 6h9m4 0h5M3 18h5m4 0h9M12 3h4v6h-4zM8 15h4v6H8z",
  shuffle: "M3 6h2q3 0 7 6t7 6h2m-4-4 4 4-4 4M3 18h2q3 0 4-2M15 8q2-2 4-2h2m-4-4 4 4-4 4",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 11v5m0-9v.5",
};
const icon = (name) =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="${name === "menu" ? 4 : 1.85}" d="${paths[name]}"/></svg>`;

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const btn = (action, text, ic = "", cls = "secondary", extra = "") =>
  `<button type="button" class="${cls}" data-do="${action}" ${extra}>${ic ? icon(ic) : ""}${text}</button>`;
const small = (action, label, ic, disabled = false) =>
  btn(
    action,
    "",
    ic,
    "icon",
    `aria-label="${esc(label)}" title="${esc(label)}" ${disabled ? "disabled" : ""}`,
  );
const isoToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Athens" }).format(new Date());
const dateLabel = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const storageKey = "ela.pongdesk.v1";
let saved = null,
  stale = false,
  storageOK = true,
  damaged = false,
  demo = false;
let data = Pong.empty(isoToday()),
  board = null,
  view = "teams",
  previous = [],
  filter = "",
  toastTimer;
const modal = $("modal");
let submitDialog = null;
function read() {
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    storageOK = false;
  }
  if (saved) {
    try {
      const raw = JSON.parse(saved);
      board = Pong.tournament(raw);
      data = Cloud.readLocal(raw);
    } catch {
      damaged = true;
    }
  }
}
read();
function defaultView() {
  return board?.complete ? "trophy" : board ? "tables" : "teams";
}
view = defaultView();
function flash(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3100);
}
function store(event = demo ? null : data) {
  if (!event) return;
  const json = JSON.stringify(Cloud.local(event));
  try {
    if (localStorage.getItem(storageKey) !== saved) {
      stale = true;
      return;
    }
    localStorage.setItem(storageKey, json);
    saved = json;
    storageOK = true;
  } catch {
    storageOK = false;
  }
}
window.addEventListener("storage", (e) => {
  if ((!e.key || e.key === storageKey) && !demo) {
    stale = true;
    modal.close();
    render();
  }
});
function preventConflict() {
  if (demo) return;
  try {
    if (localStorage.getItem(storageKey) !== saved) stale = true;
  } catch {}
  if (stale) {
    render();
    throw Error("Event changed in another tab. Reload before editing.");
  }
}
function commit(next, target = view, remember = false, opening = false) {
  preventConflict();
  const computed = Pong.tournament(next);
  const changeScreen =
    Boolean(board) !== Boolean(computed) || target !== view || computed?.complete !== board?.complete;
  if (remember) {
    previous.push(data);
    if (previous.length > 60) previous.shift();
  }
  data = next;
  board = computed;
  Cloud.onEdit(opening);
  store();
  view = board?.complete && (target === "tables" || target === "bracket") ? "trophy" : target;
  render();
  if (changeScreen) window.scrollTo(0, 0);
}
function run(action) {
  commit({ ...data, actions: [...data.actions, action] }, view);
}
function undo() {
  if (board && data.actions.length) {
    const last = data.actions.at(-1);
    const back = () => {
      commit({ ...data, actions: data.actions.slice(0, -1) }, "tables");
      flash("Last action undone");
    };
    if (["correct", "dq"].includes(last.type))
      confirmBox(
        "Undo last change?",
        "Restore the bracket and all table assignments to just before this change?",
        "Undo change",
        back,
      );
    else if (last.type === "win")
      confirmBox(
        "Undo result?",
        `Reopen match ${last.id} and withdraw the win for ${data.names[last.team]}?`,
        "Undo result",
        back,
      );
    else back();
  } else if (board) {
    confirmBox(
      "Reopen registration?",
      "This clears the draw and keeps all registered teams. Starting again will shuffle the teams.",
      "Reopen registration",
      () => commit({ ...data, seeds: null }, "teams"),
    );
  } else if (previous.length) {
    commit(previous.pop(), "teams");
    flash("Last edit undone");
  }
}
function dialog(title, content, button, onSubmit) {
  submitDialog = onSubmit;
  modal.innerHTML = `<form id="dialog-form"><div class="line dialog-title"><h2 id="modal-title">${esc(title)}</h2>${small("cancel", "Close", "close")}</div>${content}<p id="dialog-error" class="error" role="alert"></p>${button ? `<div class="end">${btn("cancel", "Cancel")}<button class="primary" type="submit">${button}</button></div>` : ""}</form>`;
  if (!modal.open) modal.showModal();
  const field = modal.querySelector("input,textarea");
  if (field) {
    field.focus();
    if (field.type === "text" || field.type === "search") field.select();
  }
}
function confirmBox(title, message, button, fn) {
  dialog(title, `<p class="copy">${esc(message)}</p>`, button, fn);
}
function showError(e) {
  if (modal.open) $("dialog-error").textContent = e.message;
  else flash(e.message);
}
function render() {
  const scroll = getTreeScroll();
  const nav = [
    ["teams", board ? "Teams" : "Registration"],
    ["tables", "Tables"],
    ["bracket", "Bracket"],
    ["trophy", "Results"],
  ];
  $("nav").innerHTML = nav
    .map(([id, name]) => btn("tab:" + id, name, id, "nav-btn", view === id ? 'aria-current="page"' : ""))
    .join("");
  $("undo").innerHTML = icon("undo");
  $("undo").disabled = (!previous.length && !board) || stale || damaged;
  $("menu").innerHTML = icon("menu");
  updateTools();
  $("save").classList.toggle("pending", !demo && Cloud.pending());
  $("save").innerHTML =
    icon("saved") +
    "<span>" +
    (demo ? "Practice" : storageOK && !damaged && !stale ? Cloud.status() : "Unsaved") +
    "</span>";
  const notice = $("notice");
  notice.hidden = !(demo || stale || damaged || !storageOK);
  notice.innerHTML = demo
    ? "Practice event · Your tournament is unchanged." + btn("leave", "Exit practice")
    : stale
      ? "This event changed in another tab. Reload to continue." + btn("reload", "Reload")
      : damaged
        ? "Could not read the saved tournament. Download the original before starting again." +
          btn("raw", "Download original") +
          btn("reset", "Reset")
        : !storageOK
          ? "Local saving is unavailable. Back up before closing this page." + btn("backup", "Save backup")
          : "";
  $("stage").inert = stale || damaged;
  const hero = $("hero");
  const state = board?.complete ? "Completed" : board ? "In progress" : "Registration open";
  const date = btn(
    "date",
    dateLabel(data.date) + (board ? "" : icon("edit")),
    "calendar",
    "date",
    board ? "disabled" : 'title="Change event date"',
  );
  hero.innerHTML =
    view === "teams"
      ? `<section class="banner">
 <div class="banner-heading"><span class="status"><i></i>${state}</span><span class="host">Erasmus Life Athens</span></div>
 <h1>Beer Pong Tournament</h1>
 <div class="meta">${date}<span class="divider"></span>${icon("clock")} 21:00 – 21:45 <span class="time-note">registration</span></div></section>`
      : heading();
  if (view !== "teams" && !board) {
    $("stage").innerHTML =
      `<div class="card waiting">${icon(view)}<h2>${view === "tables" ? "No matches assigned" : view === "bracket" ? "No draw yet" : "No results yet"}</h2><p>Add your teams and start the tournament to see ${view === "trophy" ? "results" : "the draw"}.</p>${btn("tab:teams", "Back to registration", "teams", "primary")}${btn("practice", "Try a practice event", "play", "link")}</div>`;
  } else ({ teams: registration, tables: tablesView, bracket: bracketView, trophy: resultsView })[view]();
  restoreTreeScroll(scroll);
  updateScreen();
}
function stepper(count, live = false) {
  return `<div class="line step"><strong>Tables</strong><div class="stepper">${small("minus", "Remove table", "minus", count <= 1 || (live && board.tables.at(-1)?.status === "playing"))}<b id="count">${count}</b>${small("plus", "Add table", "plus", count >= 32)}</div></div>`;
}
function tableArt(n) {
  return `<div class="mini-tables">${Array.from({ length: n }, (_, i) => `<div><div class="mini"><i></i><i></i></div><span>${i + 1}</span></div>`).join("")}</div>`;
}
function registration() {
  const n = data.names.length;
  const count = board ? board.tables.length : data.tables;
  $("stage").innerHTML = `<div class="setup">
 <section class="card roster"><div class="line"><h2>${icon("teams")}Registered teams <span class="badge">${n}</span></h2>${board ? "" : btn("bulk", "Add multiple", "paste", "link")}</div>
 ${board ? "" : `<form id="add"><input id="name" aria-label="Team name" autocomplete="off" maxlength="80" placeholder="Enter team name…"><button class="primary">${icon("plus")}Add team</button></form><div id="error" class="error" role="alert"></div>`}
 ${
   n
     ? `<div class="line roster-head"><span>Team name</span><label class="filter">${icon("search")}<input id="filter" aria-label="Search teams" placeholder="Search teams" value="${esc(filter)}"></label></div><div id="names"></div>`
     : `<div class="empty"><img src="empty.svg" alt="" width="156" height="99"><h3>No teams yet</h3><p>Add your first team above to get started.</p></div>`
 }
 </section>
 <aside class="card config"><h2>${icon("gear")}Tournament setup</h2>
 ${board ? `<div class="line step"><strong>Tables</strong><b>${count}</b></div>` : stepper(count)}
 ${tableArt(count)}
 <div class="spec"><div>${icon("bracket")}Format<strong>Single elimination</strong></div><div>${icon("shuffle")}Draw<strong>Random</strong></div><div>${icon("trophy")}Playoffs<strong>3rd &amp; 5th place</strong></div></div>
 ${board ? btn("tab:" + defaultView(), board.complete ? "View results" : "Go to tables", "arrow", "primary wide trailing") : btn("start", "Start tournament", "arrow", "primary wide trailing", n < 2 ? "disabled" : "")}
 <p class="hint">${board ? "Registration is closed." : n < 2 ? "At least 2 teams needed to start." : "Starting closes registration and draws the bracket."}</p>
 </aside>
 </div>
 ${!board && !demo ? `<div class="practice">${icon("play")} Want to try it first? ${btn("practice", "Run a practice event", "arrow", "link trailing")}</div>` : ""}`;
  if (n) renderNames();
}
function renderNames() {
  const q = Pong.key(filter);
  const names = data.names
    .map((name, id) => ({ name, id }))
    .reverse()
    .filter((t) => Pong.key(t.name).includes(q));
  $("names").innerHTML =
    names
      .map(
        ({ name, id }) =>
          `<div class="roster-row"><span class="index">${String(id + 1).padStart(2, "0")}</span><strong>${board ? btn("profile:" + id, esc(name), "", "name-link") : esc(name)}</strong>${small("edit:" + id, "Edit " + name, "edit")}${board ? "" : small("remove:" + id, "Remove " + name, "trash")}</div>`,
      )
      .join("") || '<p class="hint">No team matches this search.</p>';
}
function addNames(raw, edit = -1) {
  const incoming = raw.split(/\r?\n/).map(Pong.clean).filter(Boolean);
  if (!incoming.length) throw Error("Enter a team name.");
  const names = [...data.names];
  const keys = new Set(names.filter((_, i) => i !== edit).map(Pong.key));
  for (const name of incoming) {
    if (keys.has(Pong.key(name))) throw Error(name + " is already registered.");
    if (name.length > 80) throw Error("Keep each name within 80 characters.");
    keys.add(Pong.key(name));
    if (edit >= 0) names[edit] = name;
    else names.push(name);
  }
  filter = "";
  commit({ ...data, names }, "teams", !board);
  if (edit < 0) {
    $("name").focus();
    if ($("names")) $("names").scrollTop = 0;
  }
}
const points = (place) => [0, 10, 7, 5, 3, 2, 1, 1, 1, 1, 1][place] || 0;
const pointLabel = (place) => (points(place) === 1 ? "1 pt" : points(place) + " pts");
function resultsView() {
  $("stage").innerHTML = `<section class="card results">
 <div class="line"><h2>${icon("trophy")}${board.complete ? "Final standings" : "Confirmed places"}</h2>${board.complete ? btn("print", "Print / PDF", "print") : btn("tab:tables", "Back to tables", "tables")}</div>
 ${board.results.length ? `<table><thead><tr><th>Place</th><th>Team</th><th class="record-col">Record</th><th>Points</th></tr></thead><tbody>${board.results.map((t) => `<tr><td><span class="medal medal-${t.place}">${t.place}</span></td><td>${btn("profile:" + t.id, esc(t.name), "", "name-link")}</td><td class="record-col">${teamRecord(t.id)}</td><td>${points(t.place)}</td></tr>`).join("")}</tbody></table>` : '<p class="copy">No places decided yet. Finish matches on the Tables screen to see results.</p>'}</section>
 ${board.complete ? `<div class="end below">${btn("backup", "Save backup", "download")}${btn("reset", "New tournament", "plus", "dark")}</div>` : ""}`;
}
function download(body, type, ext) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "PongDesk-" + (demo ? "practice-" : "") + data.date + "." + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function csv() {
  const rows = board.results.map((t) => {
    const safe = (/^[=+@-]/.test(t.name) ? "'" : "") + t.name;
    return [data.date, t.place, '"' + safe.replace(/"/g, '""') + '"', points(t.place)].join(",");
  });
  download("\uFEFFDate,Place,Team,Points\r\n" + rows.join("\r\n"), "text/csv;charset=utf-8", "csv");
}
function eventMenu() {
  const item = (a, label, ic) => btn(a, label, ic, "menu-row");
  dialog(
    "Event menu",
    `<div class="menu-items">${board ? item("history", "Match history", "clock") + item("screen", "Open spectator display", "screen") : ""}${item("backup", "Download backup", "download")}${demo ? item("leave", "Exit practice", "close") : item("restore", "Restore from backup", "upload") + item("archives", "Tournament history", "folder") + (Cloud.enabled ? item("cloud", Cloud.menuLabel(), "saved") : "") + item("practice", "Practice event", "play")}${item("reset", "New tournament", "plus")}</div>
 <p class="copy" id="sync-note">${esc(Cloud.message())}</p>`,
  );
}
let realEvent;
function practice() {
  if (!demo) realEvent = { data, view, previous, filter };
  demo = true;
  previous = [];
  filter = "";
  const names = [
    "Blue Sharks",
    "Athens Aces",
    "Spartans",
    "Red Foxes",
    "Lucky Ducks",
    "The Owls",
    "Drop Shots",
    "Double Trouble",
    "Cup Crew",
    "The Rallies",
    "High Rollers",
    "The Comets",
    "The Minotaurs",
    "Rim Shots",
    "Falcons",
    "Aegean Waves",
  ];
  commit({ ...Pong.empty(isoToday()), names, seeds: Pong.shuffle(names.length) }, "tables");
}
function leavePractice() {
  demo = false;
  ({ data, view, previous, filter } = realEvent);
  realEvent = null;
  board = Pong.tournament(data);
  try {
    if (localStorage.getItem(storageKey) !== saved) stale = true;
  } catch {}
  Cloud.resume();
  render();
}
function replaceEvent(next, link) {
  preventConflict();
  if (!demo && !damaged && (data.names.length || Cloud.hasUnsavedEvent())) archiveCurrent();
  damaged = false;
  previous = [];
  filter = "";
  if (!demo) Cloud.attach(link);
  commit(next, !next.seeds ? "teams" : Pong.tournament(next).complete ? "trophy" : "tables", false, true);
}
function replacePrompt(next, heading, ok, link = null) {
  const explanation = demo
    ? "This replaces the practice event only."
    : damaged
      ? "This replaces the unreadable data."
      : Cloud.isConflict()
        ? "Your conflicting copy will stay on this laptop. Reopen it from local history to resolve the conflict."
        : Cloud.hasUnsavedEvent()
          ? "This tournament will stay in local history and continue saving when you’re signed in and online."
          : data.names.length
            ? "The current event will be saved in Tournament history before it is replaced."
            : "";
  dialog(
    heading,
    `<p class="copy">${esc(dateLabel(next.date))} · ${next.names.length} teams</p><p class="copy">${explanation}</p>${!demo && !link && next.names.length && Cloud.isSignedIn() ? '<p class="copy">This local copy will be saved as a shared event.</p>' : ""}${data.names.length || damaged ? btn(damaged ? "raw" : "backup", "Download current backup", "download", "link") : ""}`,
    ok,
    () => replaceEvent(next, link),
  );
}
function act(action) {
  const [op, arg] = action.split(":");
  const id = Number(arg);
  if (Cloud.actOn(op, id) || handleDesk(op, id, arg, action)) return;
  switch (op) {
    case "tab":
      view = arg;
      filter = "";
      render();
      window.scrollTo(0, 0);
      break;
    case "date":
      if (!board)
        dialog(
          "Tournament date",
          `<input aria-label="Tournament date" required type="date" id="event-date" value="${data.date}">`,
          "Save date",
          () => commit({ ...data, date: $("event-date").value }, view, true),
        );
      break;
    case "bulk":
      dialog(
        "Add multiple teams",
        '<label>One team name per line<textarea id="bulk" rows="8" required placeholder="First team&#10;Second team"></textarea></label>',
        "Add teams",
        () => addNames($("bulk").value),
      );
      break;
    case "edit":
      dialog(
        "Edit team",
        `<label>Team name<input type="text" id="rename" required maxlength="80" value="${esc(data.names[id])}"></label>`,
        "Save changes",
        () => addNames($("rename").value, id),
      );
      break;
    case "remove":
      commit({ ...data, names: data.names.filter((_, i) => i !== id) }, "teams", true);
      flash("Team removed · Undo to restore");
      break;
    case "minus":
    case "plus": {
      const count = (board ? board.tables.length : data.tables) + (op === "minus" ? -1 : 1);
      if (board) {
        run({ type: "resize", count });
        adjust();
      } else commit({ ...data, tables: count }, view, true);
      break;
    }
    case "adjust":
      adjust();
      break;
    case "start":
      confirmBox(
        "Start tournament?",
        `Close registration and randomly draw ${data.names.length} teams across ${data.tables} tables? The first matches will be ready to call.`,
        "Start tournament",
        () => commit({ ...data, seeds: Pong.shuffle(data.names.length) }, "tables"),
      );
      break;
    case "play":
      run({ type: "start", id });
      break;
    case "choose": {
      const m = board.matches[id - 1];
      dialog(
        "Report score · Table " + m.table,
        `<p class="copy">${matchTitle(m)} · Select the winning team.</p><div class="winners">${m.teams.map((team) => btn("win:" + m.id + ":" + team, esc(data.names[team]), "trophy", "secondary wide")).join("")}</div>${btn("cancel", "Cancel", "", "link")}`,
      );
      break;
    }
    case "win": {
      const team = Number(action.split(":")[2]);
      run({ type: "win", id, team });
      modal.close();
      flash(data.names[team] + " won");
      break;
    }
    case "menu":
      eventMenu();
      break;
    case "undo":
      undo();
      break;
    case "cancel":
      modal.close();
      break;
    case "backup":
      download(JSON.stringify(data, null, 2), "application/json", "json");
      break;
    case "raw":
      download(saved, "application/json", "json");
      break;
    case "restore":
      $("file").click();
      break;
    case "reset":
      replacePrompt(Pong.empty(isoToday()), "Start a new tournament?", "New tournament");
      break;
    case "practice":
      modal.close();
      practice();
      break;
    case "leave":
      modal.close();
      leavePractice();
      break;
    case "reload":
      location.reload();
      break;
    case "csv":
      csv();
      break;
    case "print":
      window.print();
      break;
  }
}
function adjust() {
  dialog(
    "Manage tables",
    stepper(board.tables.length, true) +
      '<p class="copy">Changes apply immediately. A new table takes the next available match. You can remove the last table unless a match is playing there.</p>' +
      btn("cancel", "Done", "", "dark wide"),
  );
}
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    const next = JSON.parse(await file.text());
    Pong.tournament(next);
    replacePrompt(PongSync.snapshot(next), "Restore tournament?", "Restore event");
  } catch {
    showError(Error("Invalid PongDesk backup. Your current event is unchanged."));
  }
};
document.addEventListener("click", (e) => {
  const action = e.target.closest("[data-do]")?.dataset.do;
  if (!action) return;
  try {
    act(action);
  } catch (error) {
    showError(error);
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "lookup") showTeams();
  if (e.target.id === "past-filter") showPast();
  if (e.target.id === "name") $("error").textContent = "";
  if (e.target.id === "filter") {
    filter = e.target.value;
    renderNames();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.target.id === "add") {
    try {
      addNames($("name").value);
    } catch (error) {
      $("error").textContent = error.message;
      $("name").select();
    }
  } else if (e.target.id === "dialog-form" && submitDialog) {
    try {
      const form = e.target;
      const button = form.querySelector('[type="submit"]');
      if (button?.disabled) return;
      const result = submitDialog();
      if (result?.then) {
        if (button) button.disabled = true;
        try {
          await result;
        } catch (err) {
          if (form.isConnected) throw err;
          return;
        } finally {
          if (button) button.disabled = false;
        }
      }
      if (form.isConnected) modal.close();
    } catch (error) {
      showError(error);
    }
  }
});
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => console.warn("Offline cache unavailable. Keep this tab open."));
}
