"use strict";
// Link metadata is saved with the current local event, never in downloads, practice or cloud payloads.
const Cloud = (() => {
  const { url, publishableKey } = pongCloudConfig;
  const enabled =
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && /^sb_publishable_[\w-]+$/.test(publishableKey);
  let client,
    account,
    link = null,
    timer,
    sending = false,
    error = "",
    rows = [],
    panel = 0;
  // The active event and each local archive carry their own revision. If the
  // organiser switches events mid-save, the archived copy remains retryable.
  let waiting = [];
  function validLink(s) {
    return (
      s &&
      s.project === url &&
      /^[a-f0-9-]{36}$/.test(s.id) &&
      Number.isSafeInteger(s.revision) &&
      s.revision >= 0
    );
  }
  function newLink() {
    return { project: url, id: crypto.randomUUID(), revision: 0, dirty: true };
  }
  function readLocal(raw) {
    if (validLink(raw.sync)) link = raw.sync;
    return PongSync.snapshot(raw);
  }
  function local(event) {
    return link ? { ...event, sync: link } : event;
  }
  function archiveLink(entry) {
    if (validLink(entry.sync)) return entry.sync;
    // Old local snapshots predate sync metadata. Reuse the previously saved
    // copy if this exact snapshot was already reopened and shared.
    const payload = PongSync.snapshot(entry);
    if (link && PongSync.same(payload, PongSync.snapshot(data))) return link;
    return getArchives().find((row) => validLink(row.sync) && PongSync.same(payload, PongSync.snapshot(row)))
      ?.sync;
  }
  function refreshWaiting() {
    const seen = new Set([link?.id]);
    waiting = [];
    for (const event of getArchives()) {
      const s = event.sync;
      if (!validLink(s) || seen.has(s.id)) continue;
      seen.add(s.id);
      if (s.dirty && !s.conflict) waiting.push(event);
    }
  }
  function pending() {
    return !!link?.dirty || waiting.length > 0;
  }
  function pendingStatus() {
    if (!account) return "Sign in to sync";
    if (!navigator.onLine) return "Saved offline";
    if (error) return "Sync paused";
    return "Syncing…";
  }
  function status() {
    if (link?.conflict) return "Sync conflict";
    if (pending()) return pendingStatus();
    if (link && account) return "Synced";
    return account ? "Auto-save on" : "Saved locally";
  }
  function paint() {
    if (demo || stale || damaged || !storageOK) return;
    const label = $("save").querySelector("span");
    if (label) label.textContent = status();
    $("save").classList.toggle("pending", pending());
    const hint = $("sync-note");
    if (hint) hint.textContent = message();
  }
  function message() {
    if (demo) return "Practice is temporary. Your real event stays unchanged.";
    if (link?.conflict)
      return "Another device saved a different version. Your edits are safe locally. Review the shared event or save this version separately.";
    if (pending()) {
      if (!account) return "Changes are saved on this laptop. Sign in to resume automatic saving.";
      if (!navigator.onLine)
        return "Saved offline. Changes will upload when you reconnect and are signed in.";
      return error || "Saving to ELA history. Wait for Synced before switching laptops.";
    }
    if (!link)
      return account
        ? "Auto-save is on. The first team you register starts a shared tournament."
        : "Saved on this laptop. Sign in to save the current tournament to ELA history automatically.";
    if (!account) return "Sign in to keep saving changes to this shared tournament.";
    return "Synced · Changes save automatically. Open Tournament history → Shared on another laptop to continue.";
  }
  function ready() {
    return enabled && account && navigator.onLine && !demo && !stale && storageOK && !damaged;
  }
  function schedule(delay = 450) {
    clearTimeout(timer);
    if (!ready() || (!(link?.dirty && !link.conflict) && !waiting.length)) return;
    timer = setTimeout(flush, delay);
  }
  function autoLink() {
    if (!account || demo || damaged || stale || !storageOK || link || !data.names.length) return false;
    link = newLink();
    return true;
  }
  function onEdit(opening = false) {
    if (demo) return;
    autoLink();
    if (link && !opening) link.dirty = true;
    error = "";
    schedule();
  }
  function attach(next = null) {
    clearTimeout(timer);
    error = "";
    link = validLink(next) ? { ...next } : null;
    if (storageOK) refreshWaiting();
  }
  // This also runs when an existing session is restored after a reload.
  function resume() {
    if (demo || stale || damaged || !storageOK) return;
    if (autoLink()) store();
    if (stale || !storageOK) {
      render();
      return;
    }
    refreshWaiting();
    paint();
    schedule(0);
  }
  function acknowledge(target, payload, revision) {
    if (stale || localStorage.getItem(storageKey) !== saved) return;
    const active = target.id === link?.id;
    const archived = active ? null : getArchives();
    const entry = archived?.find((row) => row.sync?.id === target.id);
    const current = active ? link : entry?.sync;
    if (!current || current.revision !== target.revision) return;
    const currentEvent = active ? (demo ? realEvent.data : data) : entry;
    if (revision === null) current.conflict = true;
    else {
      current.revision = revision;
      current.dirty = !PongSync.same(payload, PongSync.snapshot(currentEvent));
    }
    if (active) {
      if (demo) store(realEvent.data);
      else store();
      if (stale || !storageOK) render();
    } else {
      localStorage.setItem(archivesKey, JSON.stringify(archived));
      refreshWaiting();
      if (current.conflict) flash("An earlier event needs review in local history.");
    }
  }
  async function flush() {
    if (sending || !ready()) return;
    const background = link?.dirty && !link.conflict ? null : waiting[0];
    const target = background?.sync || link;
    if (!target?.dirty || target.conflict) return;
    const payload = PongSync.snapshot(background || data);
    sending = true;
    error = "";
    paint();
    try {
      if (localStorage.getItem(storageKey) !== saved) {
        stale = true;
        render();
        return;
      }
      const revision = await PongSync.upload(client, target, payload);
      acknowledge(target, payload, revision);
    } catch (e) {
      error =
        e.code === "42501"
          ? "Access denied. Check your organiser account. Changes are saved locally."
          : "Cloud sync unavailable. Keep this laptop’s copy and retry after reconnecting.";
    } finally {
      sending = false;
      paint();
      schedule(error ? 30000 : 100);
    }
  }

  function getClient() {
    if (!enabled) throw Error("Shared history is not configured.");
    if (!client) {
      client = window.supabase.createClient(url, publishableKey, {
        auth: { storage: sessionStorage, storageKey: storageKey + ".auth." + url, detectSessionInUrl: false },
        global: {
          fetch: (input, init = {}) =>
            fetch(input, {
              ...init,
              signal: init.signal
                ? AbortSignal.any([init.signal, AbortSignal.timeout(18000)])
                : AbortSignal.timeout(18000),
            }),
        },
      });
      client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          account = null;
          rows = [];
          clearTimeout(timer);
          paint();
        }
      });
    }
    return client;
  }
  async function authorise(user) {
    const { data: member, error: problem } = await getClient()
      .from("pong_organisers")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (problem) throw Error("Cannot check organiser access. Check the connection and try again.");
    if (!member) {
      await client.auth.signOut({ scope: "local" });
      throw Error("This account has not been approved as an ELA organiser.");
    }
    account = user.email;
    error = "";
    resume();
  }
  async function boot() {
    if (!enabled) return;
    try {
      const { data: result } = await getClient().auth.getSession();
      if (result.session) await authorise(result.session.user);
    } catch {
      paint();
    }
  }
  window.addEventListener("online", () => {
    if (!account) boot();
    else schedule(0);
    paint();
  });
  window.addEventListener("offline", paint);
  window.addEventListener("visibilitychange", () => {
    if (!document.hidden) schedule(0);
  });
  function login() {
    dialog(
      "Organiser sign-in",
      `<p class="copy">Signing in automatically saves the current tournament and future events to Shared history for approved ELA organisers. Practice stays private.</p>
      <label>Email<input id="cloud-email" type="email" required autocomplete="username"></label>
      <label>Password<input id="cloud-password" type="password" required autocomplete="current-password"></label>`,
      "Sign in",
      async () => {
        const email = $("cloud-email").value.trim(),
          password = $("cloud-password").value;
        $("cloud-password").value = "";
        const { data: result, error: problem } = await getClient().auth.signInWithPassword({
          email,
          password,
        });
        if (problem)
          throw Error(
            problem.status === 400
              ? "Check your email and password."
              : "Sign-in unavailable. Check your connection.",
          );
        await authorise(result.user);
        if (modal.open && $("cloud-email")) home();
      },
    );
  }
  function home() {
    if (!account) {
      login();
      return;
    }
    const canSave = !damaged && !stale && storageOK;
    const item = (a, title, ic) => btn(a, title, ic, "menu-row");
    dialog(
      "ELA organiser",
      `<p class="copy">${esc(account)}</p><p id="sync-note" class="copy" role="status">${esc(message())}</p>
    <div class="menu-items">
    ${item("shared", "Shared tournaments", "folder")}
    ${link?.conflict && canSave ? item("connect-event", "Save as a separate event", "upload") : ""}
    ${pending() && !link?.conflict ? item("retry-cloud", "Retry sync", "upload") : ""}
    ${item("backup", "Download local backup", "download")}
    ${item("sign-out", "Sign out", "close")}</div>
    <p class="copy">Signing out leaves tournament data in this browser. Use a trusted laptop.</p>`,
    );
  }
  function connect() {
    if (!account || demo || stale || damaged || !storageOK || !link?.conflict) return;
    confirmBox(
      "Save a separate tournament?",
      "Your copy will be saved as another shared event. The other laptop’s version will stay unchanged.",
      "Save separate copy",
      () => {
        preventConflict();
        attach(newLink());
        store();
        render();
        schedule(0);
      },
    );
  }
  function nav(active) {
    const tab = (id, label) =>
      btn(id, label, "", active === id ? "primary" : "secondary", active === id ? 'aria-current="page"' : "");
    return (
      '<div class="history-tabs">' +
      tab("local-history", "This laptop") +
      (enabled ? tab("shared", "Shared") : "") +
      tab("published", "Challonge") +
      "</div>"
    );
  }
  function published() {
    const events = challongeHistory
      .map((event, i) =>
        btn(
          "published-event:" + i,
          "<strong>" + dateLabel(event.date) + "</strong><span>" + esc(event.places[1][0]) + "</span>",
          "",
          "hit",
        ),
      )
      .reverse()
      .join("");
    dialog(
      "Tournament history",
      nav("published") +
        '<p class="copy">Previous Challonge tournaments and their winners. Choose a date to see the published places.</p><div class="event-history" id="hits">' +
        events +
        "</div>",
    );
  }
  function places(results) {
    return (
      '<div class="event-history" id="hits">' +
      results
        .map(
          (r) =>
            `<div class="hit"><strong>${esc(String(r.place))} · ${esc(r.name)}</strong><span>${pointLabel(r.place)}</span></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function past(i) {
    const event = challongeHistory[i];
    const results = Object.entries(event.places).flatMap(([place, names]) =>
      names.map((name) => ({ place, name })),
    );
    dialog(
      dateLabel(event.date),
      '<p class="copy">Published scoring places only · Challonge</p>' +
        places(results) +
        '<div class="end">' +
        btn("published", "Back") +
        '<a class="link" target="_blank" rel="noopener noreferrer" href="https://challonge.com/' +
        encodeURIComponent(event.bracket) +
        '">Original bracket ↗</a></div>',
    );
  }
  async function shared() {
    if (!account) {
      login();
      return;
    }
    const request = ++panel;
    dialog(
      "Tournament history",
      nav("shared") + '<p id="fetching" class="copy">Loading shared tournaments…</p>',
    );
    const root = $("fetching");
    try {
      const response = await client
        .from("pong_events")
        .select("id,revision,updated_at,payload")
        .order("updated_at", { ascending: false });
      if (!root.isConnected || request !== panel || !account || !modal.open) return;
      if (response.error) throw response.error;
      rows = response.data;
      const entries = rows
        .map(({ payload, updated_at }, i) => {
          try {
            const t = Pong.tournament(payload);
            const sub = t?.complete
              ? "Winner · " + t.results[0].name
              : t
                ? t.finished.length + " matches played"
                : "Registration";
            const stamp = new Date(updated_at).toLocaleString("en-GB", {
              dateStyle: "short",
              timeStyle: "short",
            });
            return btn(
              "cloud-event:" + i,
              `<div><strong>${dateLabel(payload.date)}</strong><small>${payload.names.length} teams · ${esc(stamp)}</small></div><span>${esc(sub)}</span>`,
              "",
              "hit",
            );
          } catch {
            return '<p class="copy">One tournament could not be read.</p>';
          }
        })
        .join("");
      dialog(
        "Tournament history",
        nav("shared") +
          '<p class="copy">Most recently updated first. Use one laptop at a time to score a tournament.</p><div class="event-history" id="hits">' +
          (entries ||
            '<p class="copy">No shared events yet. Add a team while signed in to start saving automatically.</p>') +
          '</div><div class="end">' +
          btn("cloud", "Organiser account") +
          btn("shared", "Refresh") +
          "</div>",
      );
    } catch {
      if (root.isConnected)
        root.textContent = "Could not load shared tournaments. Check your connection or sign in again.";
    }
  }
  function detail(i) {
    if (!account) return;
    const { payload, revision } = rows[i],
      t = Pong.tournament(payload);
    dialog(
      dateLabel(payload.date),
      `<p class="copy">${payload.names.length} teams · Version ${revision} · ${t?.complete ? "Final standings" : t ? "In progress" : "Registration"}</p>` +
        (t?.results.length
          ? places(t.results)
          : '<div class="event-history" id="hits">' +
            payload.names.map((n) => '<div class="hit">' + esc(n) + "</div>").join("") +
            "</div>") +
        '<div class="end">' +
        btn("shared", "Back") +
        btn("resume:" + i, t?.complete ? "Open results" : "Resume event", "folder", "primary") +
        "</div>",
    );
  }
  function actOn(op, id) {
    if (demo) return false;
    switch (op) {
      case "local-history":
        archives();
        break;
      case "published":
        published();
        break;
      case "published-event":
        past(id);
        break;
      case "cloud":
        home();
        break;
      case "shared":
        shared();
        break;
      case "cloud-event":
        detail(id);
        break;
      case "resume": {
        if (!account) break;
        const event = rows[id];
        if (
          waiting.some((item) => item.sync.id === event.id) ||
          (link?.id === event.id && link.dirty && !link.conflict)
        )
          throw Error("Wait for this laptop’s changes to sync, then refresh Shared history.");
        replacePrompt(PongSync.snapshot(event.payload), "Open shared tournament?", "Open event", {
          project: url,
          id: event.id,
          revision: event.revision,
          dirty: false,
        });
        break;
      }
      case "connect-event":
        connect();
        break;
      case "retry-cloud":
        error = "";
        schedule(0);
        paint();
        break;
      case "sign-out":
        confirmBox(
          "Sign out?",
          pending()
            ? "Local changes are pending. Sign back in on this laptop to sync them."
            : "Your local tournament and backups will remain on this laptop.",
          "Sign out",
          async () => {
            clearTimeout(timer);
            const { error: problem } = await client.auth.signOut({ scope: "local" });
            if (problem) throw Error("Sign-out failed. Reconnect and try again.");
            account = null;
            rows = [];
            paint();
          },
        );
        break;
      default:
        return false;
    }
    return true;
  }
  return {
    readLocal,
    archiveLink,
    local,
    onEdit,
    status,
    message,
    actOn,
    nav,
    enabled,
    boot,
    attach,
    pending,
    resume,
    hasUnsavedEvent: () => !!link?.dirty,
    isConflict: () => !!link?.conflict,
    isSignedIn: () => !!account,
    menuLabel: () => (account ? "ELA organiser" : "Organiser sign-in"),
  };
})();
