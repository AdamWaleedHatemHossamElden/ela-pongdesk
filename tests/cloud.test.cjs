// Local integration with the actual SDK and a fake Auth/PostgREST transport.
// No credentials or real tournament data leave the test process.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, label) => {
  for (let i = 0; i < 80; i++) {
    if (fn()) return;
    await wait(30);
  }
  throw Error("Timeout: " + label);
};
function transport() {
  const events = new Map();
  const response = (obj, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
  const user = { id: "11111111-1111-4111-8111-111111111111", email: "test@example.invalid" };
  async function fakeFetch(input, init) {
    const u = new URL(input),
      method = init.method || "GET",
      q = u.searchParams;
    if (u.origin !== "https://test.supabase.co") throw Error("Unexpected host");
    if (u.pathname === "/auth/v1/token")
      return response({
        user,
        access_token: "test",
        refresh_token: "test",
        token_type: "bearer",
        expires_in: 3600,
      });
    if (u.pathname === "/auth/v1/logout") return response({});
    if (u.pathname === "/rest/v1/pong_organisers") return response([{ user_id: user.id }]);
    if (u.pathname !== "/rest/v1/pong_events") throw Error("Unexpected path");
    const id = q.get("id")?.slice(3);
    if (method === "GET") return response(id ? events.get(id) : [...events.values()]);
    const req = JSON.parse(init.body);
    const row = events.get(id || req.id);
    if (method === "POST" && row) return response({ code: "23505" }, 409);
    if (method === "PATCH" && Number(q.get("revision")?.slice(3)) !== row.revision) return response([]);
    const next = {
      id: id || req.id,
      revision: (row?.revision || 0) + 1,
      payload: req.payload,
      updated_at: new Date().toISOString(),
    };
    events.set(next.id, next);
    return response([{ revision: next.revision }]);
  }
  return { events, fakeFetch };
}
function laptop(t, transport, saved = null, history = null, session = null) {
  const dom = new JSDOM(source("index.html"), {
    url: "https://example.invalid/pongdesk/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window,
    d = w.document;
  t.after(() => w.close());
  Object.assign(w, {
    scrollTo: () => {},
    fetch: transport.fakeFetch,
    AbortSignal,
    AbortController,
    Request,
    Response,
    Headers,
    TextEncoder,
    TextDecoder,
    structuredClone,
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  if (saved) w.localStorage.setItem("ela.pongdesk.v1", saved);
  if (history) w.localStorage.setItem("ela.pongdesk.v1.history", history);
  if (session) for (const [key, value] of Object.entries(session)) w.sessionStorage.setItem(key, value);
  for (const s of d.querySelectorAll("script[src]")) {
    const file = s.getAttribute("src");
    const script =
      file === "cloud-config.js"
        ? transport.fakeFetch
          ? 'const pongCloudConfig={url:"https://test.supabase.co",publishableKey:"sb_publishable_demo"}'
          : 'const pongCloudConfig={url:"",publishableKey:""}'
        : source(file);
    vm.runInContext(script, dom.getInternalVMContext(), { filename: file });
  }
  const el = (s) => d.querySelector(s);
  function click(name) {
    const b = el('[data-do="' + name + '"]');
    assert(b, "missing " + name + " in " + el("#modal").textContent);
    b.click();
  }
  const confirm = () => el("#modal [type=submit]").click();
  const local = () => w.localStorage.getItem("ela.pongdesk.v1");
  const savedStatus = () => el("#save").textContent;
  async function login() {
    click("menu");
    click("cloud");
    el("#cloud-email").value = "test@example.invalid";
    el("#cloud-password").value = "dummy";
    confirm();
    await until(() => el('[data-do="sign-out"]'), "sign in " + el("#dialog-error").textContent);
  }
  function add(team) {
    el("#name").value = team;
    el("#add button").click();
  }
  function network(online) {
    Object.defineProperty(w.navigator, "onLine", { configurable: true, value: online });
    w.dispatchEvent(new w.Event(online ? "online" : "offline"));
  }
  return {
    click,
    el,
    confirm,
    local,
    savedStatus,
    login,
    add,
    network,
    history: () => w.localStorage.getItem("ela.pongdesk.v1.history"),
    session: () => ({ ...w.sessionStorage }),
    close: () => w.close(),
  };
}
test("published history and offline mode without a project", (t) => {
  const a = laptop(t, {});
  a.add("Desk");
  a.click("menu");
  assert(!a.el('[data-do="cloud"]'));
  a.click("archives");
  a.click("published");
  assert.equal(a.el("#hits").children.length, 10);
  a.click("published-event:9");
  assert.match(a.el("#hits").textContent, /1 · Tsougrana/);
  assert.equal(a.el("#hits").children.length, 16);
  assert.deepEqual(JSON.parse(a.local()).names, ["Desk"]);
});
test("two laptops, real SDK, offline reload, conflict, practice isolation and sign-out", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  a.add("Alpha");
  a.add("Berlin");
  await a.login();
  assert(!a.el('[data-do="connect-event"]'));
  a.click("cancel");
  await until(() => a.savedStatus() === "Synced", "initial upload");
  const id = [...api.events.keys()][0];
  assert.equal(api.events.get(id).payload.sync, undefined);
  a.click("practice");
  a.click("play:1");
  a.click("leave");
  assert.equal(JSON.parse(a.local()).sync.dirty, false);
  const b = laptop(t, api);
  await b.login();
  b.click("shared");
  await until(() => b.el('[data-do="cloud-event:0"]'), "shared history");
  b.click("cloud-event:0");
  b.click("resume:0");
  b.confirm();
  assert.deepEqual(JSON.parse(b.local()).names, ["Alpha", "Berlin"]);
  a.network(false);
  a.add("Offline");
  assert.equal(a.savedStatus(), "Saved offline");
  const backup = a.local();
  a.close();
  const c = laptop(t, api, backup);
  await c.login();
  await until(() => api.events.get(id).revision === 2, "resumed offline edits");
  b.add("On laptop B");
  await until(() => b.savedStatus() === "Sync conflict", "conflict");
  assert.equal(api.events.get(id).payload.names.at(-1), "Offline");
  assert.equal(JSON.parse(b.local()).names.at(-1), "On laptop B");
  b.click("menu");
  b.click("cloud");
  b.click("connect-event");
  b.confirm();
  await until(() => b.savedStatus() === "Synced", "saving separate copy");
  assert.equal(api.events.size, 2);
  b.click("menu");
  b.click("cloud");
  b.click("sign-out");
  b.confirm();
  await until(() => !b.el("#modal").open, "sign-out");
  b.add("After logout");
  assert.equal(b.savedStatus(), "Sign in to sync");
});
test("a shared draw can finish on a second device and be viewed from the first", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  a.add("A");
  a.add("B");
  a.click("start");
  a.confirm();
  a.click("play:1");
  await a.login();
  a.click("cancel");
  await until(() => a.savedStatus() === "Synced", "initial match");
  const b = laptop(t, api);
  await b.login();
  b.click("shared");
  await until(() => b.el('[data-do="cloud-event:0"]'), "history");
  b.click("cloud-event:0");
  b.click("resume:0");
  b.confirm();
  b.click("choose:1");
  b.click("win:1:1");
  await until(() => b.savedStatus() === "Synced", "saved winner");
  a.click("menu");
  a.click("archives");
  a.click("shared");
  await until(() => a.el('[data-do="cloud-event:0"]'), "updated history");
  assert.match(a.el("#hits").textContent, /Winner · B/);
  a.click("cloud-event:0");
  assert.match(a.el("#hits").textContent, /1 · B/);
  a.click("resume:0");
  a.confirm();
  assert.equal(a.el("tbody tr").textContent.includes("B"), true);
  a.click("reset");
  a.confirm();
  assert.equal(a.savedStatus(), "Auto-save on");
  assert.equal(api.events.size, 1);
  a.add("Next Tuesday");
  await until(() => a.savedStatus() === "Synced", "automatic save on next tournament");
  assert.equal(api.events.size, 2);
});
test("lost insert response retries without duplicating a tournament", async () => {
  const { upload } = require("../sync.js");
  const payload = { version: 1, names: ["X"], actions: [], seeds: null, date: "2026-12-15", tables: 4 };
  const stub = {
    from() {
      return this;
    },
    insert() {
      return this;
    },
    select() {
      return this;
    },
    eq() {
      return this;
    },
    maybeSingle() {
      return { error: { code: "23505" } };
    },
    single() {
      return {
        data: {
          revision: 1,
          payload: { tables: 4, date: "2026-12-15", version: 1, names: ["X"], seeds: null, actions: [] },
        },
      };
    },
  };
  assert.equal(await upload(stub, { id: "test", revision: 0 }, payload), 1);
  assert.equal(await upload(stub, { id: "test", revision: 0 }, { ...payload, names: ["Y"] }), null);
});
test("signed-in blank registration and practice stay out of Shared until the first real team", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  await a.login();
  a.click("cancel");
  assert.equal(a.savedStatus(), "Auto-save on");
  a.click("plus");
  a.click("practice");
  a.click("play:1");
  a.click("leave");
  assert.equal(JSON.parse(a.local()).sync, undefined);
  assert.equal(api.events.size, 0);
  a.add("Club One");
  a.add("Club Two");
  await until(() => a.savedStatus() === "Synced", "new registration");
  assert.deepEqual([...api.events.values()][0].payload.names, ["Club One", "Club Two"]);
  assert.equal(api.events.size, 1);
  const b = laptop(t, api, a.local(), null, a.session());
  await until(() => {
    b.click("menu");
    return b.el("#modal").textContent.includes("ELA organiser");
  }, "restored login");
  b.click("cancel");
  b.add("Club Three");
  await until(() => b.savedStatus() === "Synced", "existing event after reload");
  assert.equal(api.events.size, 1);
  assert.equal([...api.events.values()][0].payload.names.length, 3);
});
test("pending results survive a switch to another event, closing the browser, and signing back in", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  await a.login();
  a.click("cancel");
  a.add("A");
  a.add("B");
  await until(() => a.savedStatus() === "Synced", "teams");
  a.network(false);
  a.click("start");
  a.confirm();
  a.click("play:1");
  a.click("choose:1");
  a.click("win:1:0");
  a.click("reset");
  a.confirm();
  a.add("Second");
  a.click("menu");
  a.click("reset");
  a.confirm();
  a.add("Third");
  assert.equal(a.savedStatus(), "Saved offline");
  const history = a.history(),
    saved = a.local();
  a.close();
  const b = laptop(t, api, saved, history);
  await b.login();
  await until(() => b.savedStatus() === "Synced", "pending events");
  assert.equal(api.events.size, 3);
  const first = [...api.events.values()].find((x) => x.payload.names[0] === "A");
  assert.equal(first.revision, 2);
  assert.equal(first.payload.actions.at(-1).type, "win");
  assert(JSON.parse(b.history()).every((e) => !e.sync.dirty));
  b.click("cancel");
  b.click("menu");
  b.click("archives");
  b.click("past:1");
  b.click("reopen:1");
  b.confirm();
  assert.equal(b.savedStatus(), "Synced");
  assert.equal(JSON.parse(b.local()).sync.id, first.id);
  assert.equal(api.events.size, 3);
});
test("switching tournaments while an upload is in flight preserves the last score", async (t) => {
  const api = transport();
  const fetch = api.fakeFetch;
  let resume;
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  api.fakeFetch = async (url, options) => {
    const result = await fetch(url, options);
    if (options.method === "POST" && api.events.size === 1) await gate;
    return result;
  };
  const a = laptop(t, api);
  await a.login();
  a.click("cancel");
  a.add("First");
  await until(() => api.events.size === 1, "first request");
  a.add("Last team");
  a.click("menu");
  a.click("reset");
  a.confirm();
  a.add("Second event");
  resume();
  await until(() => a.savedStatus() === "Synced", "first and second event");
  assert.equal(api.events.size, 2);
  assert.deepEqual([...api.events.values()][0].payload.names, ["First", "Last team"]);
  assert.deepEqual([...api.events.values()][1].payload.names, ["Second event"]);
});
test("sign-in saves only the active event, leaves older local history alone, and never duplicates on login", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  a.add("Old");
  a.click("menu");
  a.click("reset");
  a.confirm();
  a.add("Current");
  assert.equal(api.events.size, 0);
  await a.login();
  await until(() => a.savedStatus() === "Synced", "auto link after login");
  assert.equal(api.events.size, 1);
  assert.deepEqual([...api.events.values()][0].payload.names, ["Current"]);
  assert.equal(JSON.parse(a.history())[0].sync, undefined);
  a.click("sign-out");
  a.confirm();
  await until(() => !a.el("#modal").open, "logout");
  a.click("menu");
  a.click("reset");
  a.confirm();
  a.add("Signed out");
  assert.equal(a.savedStatus(), "Saved locally");
  assert.equal(api.events.size, 1);
  await a.login();
  await until(() => api.events.size === 2, "new login");
  assert.equal(api.events.size, 2);
});
test("legacy laptop event is uploaded on reopen and can be reopened again without another cloud record", async (t) => {
  const api = transport(),
    a = laptop(t, api);
  a.add("Last Tuesday");
  a.click("menu");
  a.click("reset");
  a.confirm();
  await a.login();
  a.click("cancel");
  a.add("Next Tuesday");
  await until(() => a.savedStatus() === "Synced", "first event");
  assert.equal(api.events.size, 1);
  function open(i) {
    a.click("menu");
    a.click("archives");
    a.click("past:" + i);
    a.click("reopen:" + i);
    a.confirm();
  }
  open(0);
  await until(() => a.savedStatus() === "Synced", "legacy event");
  assert.equal(api.events.size, 2);
  const id = JSON.parse(a.local()).sync.id;
  open(0);
  open(2);
  assert.equal(JSON.parse(a.local()).sync.id, id);
  assert.equal(a.savedStatus(), "Synced");
  assert.equal(api.events.size, 2);
});
test("a real save finishing during practice never sends or stores practice teams", async (t) => {
  const api = transport(),
    fetch = api.fakeFetch;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  api.fakeFetch = async (url, opts) => {
    const res = await fetch(url, opts);
    if (opts.method === "POST" && new URL(url).pathname === "/rest/v1/pong_events") await gate;
    return res;
  };
  const a = laptop(t, api);
  await a.login();
  a.click("cancel");
  a.add("Real team");
  await until(() => api.events.size === 1, "started saving");
  a.click("menu");
  a.click("practice");
  a.click("play:1");
  release();
  await until(() => !JSON.parse(a.local()).sync.dirty, "acknowledgement");
  assert.deepEqual(JSON.parse(a.local()).names, ["Real team"]);
  a.click("leave");
  assert.equal(a.savedStatus(), "Synced");
  assert.deepEqual([...api.events.values()][0].payload.names, ["Real team"]);
});
