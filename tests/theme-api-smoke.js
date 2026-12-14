// Fumée API : confirme que le travail sur le thème n'a pas touché la logique de jeu.
// Spyfall (créer, rejoindre x3, démarrer, question, vote, résultat) puis un tour Undercover.
// Lancer depuis la racine :  node tests/theme-api-smoke.js
process.env.SPYFALL_MEMORY = "1";
process.env.SPYFALL_NOSPY = "never";
const path = require("path"), assert = require("assert");
const handler = require(path.join(__dirname, "..", "api", "room.js"));
const cards = require(path.join(__dirname, "..", "cards.js"));

async function call(method, body, query) {
  const req = { method, url: "/api/room" + (query ? "?" + new URLSearchParams(query) : ""), body: body || undefined };
  const out = { status: 0, text: "" };
  const res = { setHeader() {}, set statusCode(v) { out.status = v; }, get statusCode() { return out.status; }, end(t) { out.text = t; } };
  await handler(req, res);
  return { status: out.status, json: JSON.parse(out.text) };
}
async function act(code, p, action, extra) {
  const r = await call("POST", Object.assign({ action, code, id: p.id, secret: p.secret }, extra || {}));
  assert.strictEqual(r.status, 200, action + " -> " + r.status + " " + JSON.stringify(r.json));
  return r.json.state;
}
const view = async (code, p) => (await call("GET", null, { code, id: p.id, secret: p.secret })).json;

async function room(mode, n) {
  const c = await call("POST", { action: "create", name: "P0", themes: cards.ALL_IDS, mode, off: [] });
  assert.strictEqual(c.status, 200);
  const code = c.json.state.code, ps = [{ id: c.json.id, secret: c.json.secret }];
  for (let i = 1; i < n; i++) {
    const j = await call("POST", { action: "join", code, name: "P" + i });
    assert.strictEqual(j.status, 200); ps.push({ id: j.json.id, secret: j.json.secret });
  }
  await act(code, ps[0], "start");
  return { code, ps, mode };
}
async function playTalk(R) {
  for (let g = 0; g < 80; g++) {
    const v = await view(R.code, R.ps[0]);
    if (v.phase !== "talk") return v;
    const cur = R.ps.find((p) => p.id === v.turn);
    if (R.mode === "undercover") {
      for (let k = 0; k < 400; k++) { const r = await call("POST", { action: "say", code: R.code, id: cur.id, secret: cur.secret, word: "mot" + g + "x" + k }); if (r.status === 200) break; }
    } else if (v.pending) {
      await act(R.code, R.ps.find((p) => p.id === v.pending.to), "answer", { yes: g % 2 === 0 });
    } else {
      const tgt = R.ps.find((p) => p.id !== cur.id);
      await act(R.code, cur, "ask", { target: tgt.id, question: "Est-ce grand " + g + " ?" });
      await act(R.code, tgt, "answer", { yes: g % 2 === 0 });
    }
  }
  throw new Error("talk phase never ended");
}
async function spyOf(R) {
  const vs = await Promise.all(R.ps.map((p) => view(R.code, p)));
  if (R.mode === "undercover") { const n = vs.map((v) => v.me.card.name); return R.ps[n.findIndex((x) => n.filter((y) => y === x).length === 1)]; }
  return R.ps[vs.findIndex((v) => v.me.card.spy)];
}
async function voteAll(R, target) {
  for (const p of R.ps) await act(R.code, p, "vote", { target: (p === target ? R.ps.find((q) => q !== target) : target).id });
}
(async () => {
  // Spyfall
  let R = await room("spyfall", 3);
  let v = await playTalk(R);
  assert.strictEqual(v.phase, "vote");
  await voteAll(R, await spyOf(R));
  v = await view(R.code, R.ps[0]);
  assert.strictEqual(v.phase, "result", "spyfall reaches result");
  console.log("PASS spyfall: create, 3 players, start, ask/answer, vote, result");
  // Undercover
  R = await room("undercover", 3);
  v = await playTalk(R);
  assert.strictEqual(v.phase, "vote");
  await voteAll(R, await spyOf(R));
  v = await view(R.code, R.ps[0]);
  assert.strictEqual(v.phase, "result", "undercover reaches result");
  console.log("PASS undercover: create, 3 players, start, words, vote, result");
  console.log("ALL GREEN");
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
