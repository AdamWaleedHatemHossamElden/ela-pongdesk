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
function laptop(t, transport, saved = null) {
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
  return { click, el, confirm, local, savedStatus, login, add, network, close: () => w.close() };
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
  assert.equal(api.events.size, 0);
  a.click("connect-event");
  a.confirm();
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
  a.click("connect-event");
  a.confirm();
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
  a.add("Local only");
  assert.equal(a.savedStatus(), "Saved locally");
  assert.equal(api.events.size, 1);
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
