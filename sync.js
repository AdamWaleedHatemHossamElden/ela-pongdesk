"use strict";
// Each successful update must match the last server revision seen on this laptop.
// A lost response is safe to retry, including the very first insert.
const PongSync = (() => {
  function snapshot(event) {
    const { version, date, names, tables, seeds, actions } = event;
    return { version, date, names, tables, seeds, actions };
  }
  const normal = (k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((key) => [key, v[key]]),
        )
      : v;
  function same(a, b) {
    return JSON.stringify(a, normal) === JSON.stringify(b, normal);
  }
  async function upload(client, link, payload) {
    const { id, revision } = link;
    const table = () => client.from("pong_events");
    const request =
      revision === 0
        ? table().insert({ id, payload })
        : table().update({ payload }).eq("id", id).eq("revision", revision);
    const result = await request.select("revision").maybeSingle();
    if (result.error && result.error.code !== "23505") throw result.error;
    if (result.data) return result.data.revision;
    const current = await table().select("revision,payload").eq("id", id).single();
    if (current.error) throw current.error;
    if (same(payload, current.data.payload)) return current.data.revision;
    return null;
  }
  return { snapshot, upload, same };
})();
if (typeof module !== "undefined") module.exports = PongSync;
