// Run with @electric-sql/pglite available on NODE_PATH. No network or project credentials.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
test("ELA membership, write restrictions, concurrent edits and history retention", async () => {
  const db = new PGlite();
  const id = "11111111-1111-4111-8111-111111111111",
    other = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`create role authenticated; create role anon;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${id}'), ('${other}');
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
 grant usage on schema auth to authenticated;
 -- Simulate permissive grants on older projects.
 alter default privileges in schema public grant all on tables to authenticated,anon;`);
    await db.exec(
      fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261220000100_pongdesk.sql"), "utf8"),
    );
    await db.exec(`insert into public.pong_organisers values ('${id}')`);
    const body = JSON.stringify({
      version: 1,
      date: "2026-12-15",
      names: ["A", "B"],
      seeds: null,
      tables: 4,
      actions: [],
    });
    const insert = `insert into public.pong_events(id,payload) values ('${id}','${body}') returning revision`;
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from public.pong_events"), /permission denied/);
    await assert.rejects(db.query(insert), /permission denied/);
    await db.exec(`set role authenticated; set test.uid='${other}'`);
    await assert.rejects(db.query(insert), /row-level security/);
    await assert.rejects(
      db.query(`insert into public.pong_organisers values ('${other}')`),
      /permission denied/,
    );
    await db.exec(`set test.uid='${id}'`);
    assert.equal((await db.query(insert)).rows[0].revision, 1);
    const update = "update pong_events set payload=payload where revision=1 returning revision";
    assert.equal((await db.query(update)).rows[0].revision, 2);
    assert.equal((await db.query(update)).rows.length, 0);
    await assert.rejects(db.query("update pong_events set revision=100"), /permission denied/);
    await assert.rejects(db.query("delete from pong_events"), /permission denied/);
    await assert.rejects(db.query("select * from pong_private.revisions"), /permission denied/);
    await db.exec("update pong_events set payload=payload;".repeat(22));
    await db.exec(`set test.uid='${other}'`);
    assert.equal((await db.query("select * from pong_events")).rows.length, 0);
    assert.equal((await db.query("update pong_events set payload=payload returning *")).rows.length, 0);
    await db.exec("reset role");
    assert.equal((await db.query("select * from pong_private.revisions")).rows.length, 20);
  } finally {
    await db.close();
  }
});
test("an approval applies only once to a verified email and never to an unrelated account", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon;
 create schema auth;
 create table auth.users(id uuid primary key default gen_random_uuid(),email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`);
    for (const file of ["20261220000100_pongdesk.sql", "20261220000200_organiser_approvals.sql"]) {
      await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations", file), "utf8"));
    }
    const count = async () => (await db.query("select * from public.pong_organisers")).rows.length;
    await db.exec(`insert into pong_private.organiser_approvals(email) values ('organiser@example.invalid'), ('second@example.invalid');
 insert into auth.users(email,email_confirmed_at) values ('other@example.invalid',now()),('Organiser@example.invalid',null);`);
    assert.equal(await count(), 0);
    await db.exec("update auth.users set email_confirmed_at=now() where email='Organiser@example.invalid'");
    assert.equal(await count(), 1);
    await db.exec("insert into auth.users(email,email_confirmed_at) values ('second@example.invalid',now())");
    assert.equal(await count(), 2);
    await db.exec("delete from public.pong_organisers; update auth.users set email_confirmed_at=now()");
    assert.equal(await count(), 0);
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("insert into pong_private.organiser_approvals(email) values ('intruder@example.invalid')"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
