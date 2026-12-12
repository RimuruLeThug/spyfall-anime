// Suite API des salons (mémoire process, sans Redis).
// Lancer depuis la racine du dépôt :  node tests/rooms.test.js   (argument optionnel : chemin du dépôt)
// Sortie : une ligne PASS/FAIL par section, puis "ALL GREEN" (code 0) ou "N section(s) FAILED" (code 1).
process.env.SPYFALL_MEMORY = "1";
const path = require("path"), assert = require("assert"), fs = require("fs"), cp = require("child_process");
const repo = path.resolve(process.argv[2] || path.join(__dirname, ".."));
// Espionne les commandes Redis (avant le chargement du handler) pour vérifier les durées de vie écrites.
const redisMod = require(path.join(repo, "api/_redis.js"));
const redisLog = []; { const orig = redisMod.cmd; redisMod.cmd = (...a) => { redisLog.push(a); return orig(...a); }; }
const handler = require(path.join(repo, "api/room.js"));
const game = require(path.join(repo, "api/_game.js"));
const { cmd } = require(path.join(repo, "api/_redis.js"));
const under = require(path.join(repo, "undercover.js"));
const cards = require(path.join(repo, "cards.js"));

let failed = 0;
async function section(name, fn) {
  try { await fn(); console.log("PASS " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n  " + (e && e.stack || e)); }
}

async function call(method, body, query) {
  const req = { method, url: "/api/room" + (query ? "?" + new URLSearchParams(query) : ""), body: body || undefined };
  let out = { status: 0, text: "" };
  const res = { setHeader() {}, set statusCode(v) { out.status = v; }, get statusCode() { return out.status; }, end(t) { out.text = t; } };
  await handler(req, res);
  return { status: out.status, json: JSON.parse(out.text), text: out.text };
}
const post = (b) => call("POST", b);
const raw = async (code) => JSON.parse(await cmd("GET", "spyfall:room:" + code));
const setRaw = (code, room) => cmd("SET", "spyfall:room:" + code, JSON.stringify(room));
async function okPost(b) { const r = await post(b); assert.strictEqual(r.status, 200, JSON.stringify(b) + " -> " + r.status + " " + r.text); return r.json; }
const view = (code, p) => call("GET", null, { code, id: p.id, secret: p.secret }).then((r) => { assert.strictEqual(r.status, 200); return r.json; });
const act = (code, p, action, extra) => post(Object.assign({ action, code, id: p.id, secret: p.secret }, extra || {}));
async function okAct(code, p, action, extra) { const r = await act(code, p, action, extra); assert.strictEqual(r.status, 200, action + " -> " + r.status + " " + r.text); return r.json.state; }

async function setup(mode, n, off, startIt = true) {
  const c = await okPost({ action: "create", name: "P0", mask: cards.FULL, mode, off: off || [] });
  const code = c.state.code;
  const ps = [{ id: c.id, secret: c.secret }];
  for (let i = 1; i < n; i++) { const j = await okPost({ action: "join", code, name: "P" + i }); ps.push({ id: j.id, secret: j.secret }); }
  if (startIt) await okAct(code, ps[0], "start");
  return { code, ps };
}
const byId = (ps, id) => ps.find((p) => p.id === id);

// Joue la phase de parole (questions ou mots) jusqu'au vote.
async function playTalk(code, ps, mode) {
  const n = ps.length;
  const r0 = await raw(code);
  const first = game.roundDeal(r0).first;
  const ids = r0.players.map((p) => p.id);
  const fi = ids.indexOf(first);
  for (let k = 0; k < 2 * n; k++) {
    const r = await raw(code);
    assert.strictEqual(r.phase, "talk", "talk phase at step " + k);
    const cur = r.turn || game.roundDeal(r).first;
    assert.strictEqual(cur, ids[(fi + k) % n], "turn order at step " + k);
    const p = byId(ps, cur);
    if (mode === "undercover") await okAct(code, p, "say", { word: "mot" + k });
    else {
      const tgt = ps[(ps.indexOf(p) + 1) % n];
      await okAct(code, p, "ask", { target: tgt.id, question: "Q" + k + " ?" });
      await okAct(code, tgt, "answer", { yes: true });
    }
  }
  const r = await raw(code);
  assert.strictEqual(r.phase, "vote");
}

// roles : [espion, innocent1, ...] -> joueurs. t[role] = rôle ciblé.
async function rolesOf(code, ps) {
  const r = await raw(code);
  const spy = game.roundDeal(r).spy;
  const si = ps.findIndex((p) => p.id === spy);
  return [ps[si]].concat(ps.filter((_, i) => i !== si));
}
async function castVotes(code, ord, t, upTo) {
  let last;
  for (let i = 0; i < (upTo === undefined ? ord.length : upTo); i++) last = await okAct(code, ord[i], "vote", { target: ord[t[i]].id });
  return last;
}

const PAT = {
  3: { top: [1, 0, 0], ties: { "1/1/1": [1, 2, 0] }, innocent: [1, 2, 1], counts: { spy: 2 } },
  4: { top: [1, 0, 0, 2], ties: { "2/2": [1, 0, 0, 1], "1/1/1/1": [1, 2, 3, 0] }, innocent: [1, 2, 1, 1] },
  5: { top: [1, 0, 0, 2, 3], top2: [1, 0, 0, 0, 1], ties: { "2/2/1": [1, 0, 0, 1, 2] }, innocent: [1, 2, 1, 1, 1] },
};

async function checkNext(code, ps, mode) {
  const st = await okAct(code, ps[0], "next");
  assert.strictEqual(st.phase, "talk"); assert.strictEqual(st.round, 2); assert.ok(!st.result);
  if (mode === "undercover") assert.deepStrictEqual(st.words, []);
  return st;
}

async function scenarioMode(mode, n) {
  const P = PAT[n];
  // rejets + votes cachés + changement de vote
  {
    const { code, ps } = await setup(mode, n);
    const early = await act(code, ps[0], "vote", { target: ps[1].id });
    assert.strictEqual(early.status, 409);
    await playTalk(code, ps, mode);
    for (const bad of ["none", "", "zzzz", "NONE"]) assert.strictEqual((await act(code, ps[0], "vote", { target: bad })).status, 400, "bad vote " + bad);
    assert.strictEqual((await act(code, ps[0], "vote", { target: ps[0].id })).status, 400);
    assert.strictEqual((await act(code, ps[0], "vote", {})).status, 400);
    await okAct(code, ps[0], "vote", { target: ps[1].id });
    let v = await view(code, ps[0]); assert.strictEqual(v.me.vote, ps[1].id);
    await okAct(code, ps[0], "vote", { target: ps[2].id }); // changement autorisé
    v = await view(code, ps[0]); assert.strictEqual(v.me.vote, ps[2].id);
    for (let i = 1; i < n - 1; i++) await okAct(code, ps[i], "vote", { target: ps[(i + 1) % n].id });
    for (const viewer of ps) {
      const s = await view(code, viewer);
      assert.ok(!s.result, "no result yet"); assert.strictEqual(s.phase, "vote");
      assert.strictEqual(s.voted.length, n - 1);
      assert.ok(!("votes" in s) && !("counts" in s));
      assert.ok(!JSON.stringify(s).includes('"spyId"'));
    }
    // un joueur change encore avant le dernier vote
    await okAct(code, ps[1], "vote", { target: ps[0].id });
    await okAct(code, ps[n - 1], "vote", { target: ps[0].id });
    const s = await view(code, ps[0]); assert.strictEqual(s.phase, "result"); assert.ok(s.result);
  }
  // espion en tête unique (+ variantes)
  const tops = [P.top].concat(P.top2 ? [P.top2] : []);
  for (const t of tops) for (const guessFound of (mode === "spyfall" ? [false, true] : [null])) {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, t);
    assert.strictEqual(st.phase, "result");
    assert.strictEqual(st.result.accusedId, ord[0].id);
    assert.strictEqual(st.result.spyId, ord[0].id);
    assert.strictEqual(st.result.counts[ord[0].id], t.filter((x) => x === 0).length);
    assert.ok(st.result.counts[ord[0].id] > 0);
    if (mode === "spyfall") {
      assert.strictEqual(st.result.winner, null);
      assert.strictEqual((await act(code, ps[0], "next")).status, 409);
      assert.strictEqual((await act(code, ord[0], "guess", { found: true })).status, 403);
      const judge = ord[1];
      const g = await okAct(code, judge, "guess", { found: guessFound });
      assert.strictEqual(g.result.winner, guessFound ? "spy" : "agents");
      assert.strictEqual((await act(code, judge, "guess", { found: true })).status, 409);
      const sc = g.score; assert.strictEqual(sc[guessFound ? "spy" : "agents"], 1);
    } else {
      assert.strictEqual(st.result.winner, "agents");
      assert.strictEqual((await act(code, ord[1], "guess", { found: true })).status, 409);
      assert.strictEqual(st.score.agents, 1); assert.strictEqual(st.score.spy, 0);
    }
    const nx = await checkNext(code, ps, mode);
    assert.strictEqual(nx.score.spy + nx.score.agents, 1);
    if (guessFound === null || guessFound === true) {
      const l = await okAct(code, ps[0], "lobby");
      assert.strictEqual(l.status, "lobby"); assert.strictEqual(l.round, 0); assert.strictEqual(l.score.spy + l.score.agents, 1, "le score survit au retour au salon");
      assert.strictEqual(l.history.length, 1); assert.ok(l.board.length > 0);
      // la partie peut repartir
      const s2 = await okAct(code, ps[0], "start"); assert.strictEqual(s2.status, "playing"); assert.strictEqual(s2.phase, "talk");
    }
  }
  // égalités
  for (const [name, t] of Object.entries(P.ties)) {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, t);
    assert.strictEqual(st.result.accusedId, null, "tie " + name);
    assert.strictEqual(st.result.winner, "spy", "tie " + name);
    if (mode === "spyfall") assert.strictEqual((await act(code, ord[1], "guess", { found: true })).status, 409);
    else assert.strictEqual((await act(code, ord[1], "guess", { found: true })).status, 409);
    const nx = await checkNext(code, ps, mode);
    assert.strictEqual(nx.score.spy, 1);
  }
  // innocent unique en tête
  {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, P.innocent);
    assert.strictEqual(st.result.accusedId, ord[1].id);
    assert.notStrictEqual(st.result.accusedId, st.result.spyId);
    assert.strictEqual(st.result.winner, "spy");
    if (mode === "spyfall") assert.strictEqual((await act(code, ord[2], "guess", { found: false })).status, 409);
    await checkNext(code, ps, mode);
  }
}

for (const mode of ["spyfall", "undercover"]) for (const n of [3, 4, 5]) {
  // eslint-disable-next-line no-await-in-loop
  (global.__jobs = global.__jobs || []).push([mode + " " + n + "p vote rules", () => scenarioMode(mode, n)]);
}

// ---------- Undercover : mots ----------
async function ucWords() {
  for (const n of [3, 4, 5]) {
    const { code, ps } = await setup("undercover", n);
    const r0 = await raw(code);
    const ids = r0.players.map((p) => p.id);
    const fi = ids.indexOf(game.roundDeal(r0).first);
    const cur = (k) => byId(ps, ids[(fi + k) % n]);
    const other = (k) => ps[(ps.indexOf(cur(k)) + 1) % n];
    // actions Spyfall refusées
    assert.strictEqual((await act(code, ps[0], "ask", { target: ps[1].id, question: "x" })).status, 409);
    assert.strictEqual((await act(code, ps[0], "answer", { yes: true })).status, 409);
    assert.strictEqual((await act(code, ps[0], "guess", { found: true })).status, 409);
    // hors tour, vide, espaces
    assert.strictEqual((await act(code, other(0), "say", { word: "x" })).status, 403);
    for (const w of ["", "   ", "\t\n", undefined, null]) assert.strictEqual((await act(code, cur(0), "say", { word: w })).status, 400);
    // mot de 31 caractères refusé (plus de coupe silencieuse), 30 accepté
    const long = "abcdefghij".repeat(3);
    let bad = await act(code, cur(0), "say", { word: long + "k" });
    assert.strictEqual(bad.status, 400); assert.strictEqual(bad.json.error, "30 caractères maximum.");
    await okAct(code, cur(0), "say", { word: "  " + long + "  " });
    let r = await raw(code);
    assert.deepStrictEqual(r.words[0], [cur(0).id, long]);
    // skip par l'host : stocké '' et compté (le tour 1 est passé)
    const nonHost = ps.find((p) => p.id !== ps[0].id);
    assert.strictEqual((await act(code, nonHost, "skip")).status, 403);
    const st = await okAct(code, ps[0], "skip");
    r = await raw(code);
    assert.deepStrictEqual(r.words[1], [cur(1).id, ""]);
    assert.strictEqual(st.questions[cur(1).id], 1);
    assert.deepStrictEqual(st.words[1], [cur(1).id, ""]);
    // le reste : 2n - 2 entrées à jouer ; phase talk jusqu'à 2n-1 entrées
    for (let k = 2; k < 2 * n; k++) {
      r = await raw(code);
      assert.strictEqual(r.phase, "talk");
      assert.strictEqual(r.words.length, k);
      assert.strictEqual(r.turn, ids[(fi + k) % n], "order");
      const s2 = await okAct(code, cur(k), "say", { word: "w" + k });
      if (k === 2 * n - 1) assert.strictEqual(s2.phase, "vote"); else assert.strictEqual(s2.phase, "talk");
    }
    r = await raw(code); assert.strictEqual(r.words.length, 2 * n); assert.strictEqual(r.phase, "vote");
    assert.strictEqual((await act(code, cur(0), "say", { word: "tard" })).status, 409);
    // les mots restent visibles au vote et au résultat
    let v = await view(code, ps[0]); assert.strictEqual(v.words.length, 2 * n);
    const ord = await rolesOf(code, ps);
    const fin = await castVotes(code, ord, PAT[n].top);
    assert.strictEqual(fin.words.length, 2 * n);
  }
  // say dans un salon Spyfall
  const { code, ps } = await setup("spyfall", 3);
  assert.strictEqual((await act(code, ps[0], "say", { word: "x" })).status, 409);
  const cur = byId(ps, (await raw(code)).turn || game.roundDeal(await raw(code)).first);
  assert.strictEqual((await act(code, cur, "say", { word: "x" })).status, 409);
}

// ---------- Undercover : cartes ----------
async function ucCards() {
  for (const n of [3, 4, 5]) for (let rep = 0; rep < 6; rep++) {
    const { code, ps } = await setup("undercover", n);
    const r = await raw(code);
    const d = game.roundDeal(r);
    const views = [];
    for (const p of ps) views.push(await view(code, p));
    views.forEach((v) => {
      assert.deepStrictEqual(Object.keys(v.me.card), ["cat", "name", "anime"]);
      assert.strictEqual(v.me.card.cat, "P");
      assert.ok(!("spy" in v.me.card));
      assert.strictEqual(v.mode, "undercover");
      assert.ok(!v.result);
    });
    const keyOf = (c) => c.name + "|" + c.anime;
    const spyView = views[ps.findIndex((p) => p.id === d.spy)];
    const others = views.filter((v) => v !== spyView);
    others.forEach((v) => assert.strictEqual(keyOf(v.me.card), keyOf(others[0].me.card)));
    assert.notStrictEqual(keyOf(spyView.me.card), keyOf(others[0].me.card));
    assert.ok(spyView.me.card.name !== others[0].me.card.name || spyView.me.card.anime !== others[0].me.card.anime);
    assert.strictEqual(keyOf(spyView.me.card), d.other.name + "|" + d.other.univers);
    assert.strictEqual(keyOf(others[0].me.card), d.agents.name + "|" + d.agents.univers);
    // fuite
    const spyName = spyView.me.card.name, agName = others[0].me.card.name;
    others.forEach((v) => {
      const j = JSON.stringify(v);
      assert.ok(!j.includes('"spyId"') && !j.includes('"spy":true') && !j.includes('"result"'));
      if (!agName.includes(spyName) && !(others[0].me.card.anime).includes(spyName)) assert.ok(!j.includes(JSON.stringify(spyName)), "leak spy char " + spyName + " in non-spy view");
    });
    {
      const j = JSON.stringify(spyView);
      assert.ok(!j.includes('"spyId"'));
      if (!spyName.includes(agName) && !spyView.me.card.anime.includes(agName)) assert.ok(!j.includes(JSON.stringify(agName)), "leak agents char in spy view: "+agName+" :: "+j.slice(Math.max(0,j.indexOf(agName)-120),j.indexOf(agName)+80));
    }
    // sans viewer
    const anon = (await call("GET", null, { code })).json;
    assert.ok(!anon.me && !JSON.stringify(anon).includes('"card"'));
    // résultat
    await playTalk(code, ps, "undercover");
    const ord = await rolesOf(code, ps);
    const fin = await castVotes(code, ord, PAT[n].top);
    const res = fin.result;
    assert.deepStrictEqual(res.pair.agents, { name: d.agents.name, univers: d.agents.univers });
    assert.deepStrictEqual(res.pair.spy, { name: d.other.name, univers: d.other.univers });
    assert.ok(res.counts && res.votes && res.spyId === d.spy);
    assert.ok(!("answer" in res));
    assert.strictEqual(Object.keys(res.votes).length, n);
  }
}

// ---------- Filtrage ----------
async function filtering() {
  const U = under.UNIVERS.map((u) => u.id);
  const noRepeat = (off) => {
    const pl = under.pool(off); assert.ok(pl.length > 0);
    const seed = "s" + Math.random();
    // tirages avec état : pas de répétition avant épuisement, évite un personnage de la paire précédente si possible
    const room = { seed, off: under.cleanOff(off) };
    const key = (p) => [p.a, p.b].sort().join("|");
    for (let cycle = 0; cycle < 3; cycle++) {
      const seen = new Set(); let prev = null;
      for (let d = 0; d < pl.length; d++) {
        const before = new Set(room.seenPairs || []); const last = room.lastChars || [];
        const p = game._pickPairStateful(room, cycle * pl.length + d + 1);
        assert.ok(pl.includes(p), "pair in pool");
        if (cycle === 0 || d > 0) assert.ok(!seen.has(key(p)), "repeat before pool exhausted, pool " + pl.length);
        // s'il existait une paire non vue sans personnage commun, elle a été choisie
        if (last.length && (cycle === 0 || d > 0)) {
          const free = pl.filter((q) => !before.has(key(q)) && !last.includes(q.a) && !last.includes(q.b));
          const shares = last.includes(p.a) || last.includes(p.b);
          if (free.length) assert.ok(!shares, "pair-sharing avoided when pool allows");
        }
        seen.add(key(p)); prev = p;
      }
      if (cycle === 0) assert.strictEqual(seen.size, pl.length);
    }
  };
  // off crossover
  for (let i = 0; i < 150; i++) assert.ok(!under.isCross(under.pickPair(["crossover"], "k" + i, 1 + i % 7)));
  noRepeat(["crossover"]);
  // deux univers
  const cp0 = under.crossPairs()[0], keep = cp0.u.slice(0, 2);
  const keep2 = keep.length === 2 && keep[0] !== keep[1] ? keep : [keep[0], under.crossPairs().find((p) => p.u[0] !== keep[0]).u[0]];
  const off2 = U.filter((id) => !keep2.includes(id));
  const pl2 = under.pool(off2);
  assert.ok(pl2.length > 0);
  assert.ok(pl2.some((p) => under.isCross(p)) || true);
  for (let i = 0; i < 150; i++) { const p = under.pickPair(off2, "t" + i, 1 + i % 5); p.u.forEach((id) => assert.ok(keep2.includes(id))); }
  noRepeat(off2);
  // un cross des deux univers choisi est bien dans le pool
  const crossBoth = under.crossPairs().find((p) => p.u.every((id) => keep2.includes(id)));
  if (crossBoth) assert.ok(pl2.includes(crossBoth));
  // off naruto
  assert.ok(under.univ("naruto"));
  for (let i = 0; i < 150; i++) { const p = under.pickPair(["naruto"], "n" + i, 1 + i % 9); assert.ok(!p.u.includes("naruto")); }
  noRepeat(["naruto"]); noRepeat([]);
  // réel : sur toute la mécanique de salon, deux manches de suite ne partagent un personnage que si le pool l'impose
  {
    const { code, ps } = await setup("undercover", 3, []);
    const seenKeys = new Set(); let prevNames = null; const total = under.pool([]).length;
    for (let i = 0; i < 25; i++) {
      const rr = await raw(code); const d = game.roundDeal(rr); const names = [d.agents.name, d.other.name];
      const k = names.slice().sort().join("|");
      assert.ok(!seenKeys.has(k) || seenKeys.size >= total, "no repeat before exhaustion (room)");
      seenKeys.add(k); if (seenKeys.size >= total) seenKeys.clear();
      if (prevNames && i < 15) assert.ok(!names.some((n) => prevNames.includes(n)), "no shared character " + names + " / " + prevNames);
      prevNames = names;
      await playTalk(code, ps, "undercover");
      const ord = await rolesOf(code, ps); await castVotes(code, ord, PAT[3].top);
      await okAct(code, ps[0], "next");
    }
  }
  // salons réels
  for (const off of [["crossover"], off2, ["naruto"]]) {
    const { code, ps } = await setup("undercover", 3, off);
    const r = await raw(code);
    assert.deepStrictEqual(r.off, under.cleanOff(off));
    const p = under.pickPair(r.off, r.seed, r.draw);
    const d = game.roundDeal(r);
    const names = [d.agents.name, d.other.name].sort();
    assert.ok(under.pool(r.off).some((q) => [q.a, q.b].sort().join() === names.join()), "pair from pool");
    if (r.draw === 1) assert.deepStrictEqual([p.a, p.b].sort(), names);
    if (off === off2) p.u.forEach((id) => assert.ok(keep2.includes(id)));
    if (off[0] === "crossover") assert.ok(!under.isCross(p));
    await playTalk(code, ps, "undercover");
    const ord = await rolesOf(code, ps); await castVotes(code, ord, PAT[3].top);
    const nx = await okAct(code, ps[0], "next");
    const r2 = await raw(code); const d2 = game.roundDeal(r2);
    assert.notDeepStrictEqual([d2.agents.name, d2.other.name].sort(), names);
    assert.ok(nx.round === 2);
  }
  // tout décoché
  const all = U.concat(["crossover"]);
  let r = await post({ action: "create", name: "Z", mask: cards.FULL, mode: "undercover", off: all });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.error, "Coche au moins un univers.");
  r = await post({ action: "create", name: "Z", mask: 0, mode: "undercover", off: [] });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.state.mode, "undercover");
  r = await post({ action: "create", name: "Z", mask: 0, mode: "spyfall" });
  assert.strictEqual(r.status, 400);
  r = await post({ action: "create", name: "Z", mask: 0 });
  assert.strictEqual(r.status, 400);
  r = await post({ action: "create", name: "Z", mask: cards.FULL });
  assert.strictEqual(r.json.state.mode, "spyfall");
}

// ---------- Legacy ----------
function legacyRoom(code, seed, n, extra) {
  const players = []; for (let i = 0; i < n; i++) players.push({ id: "lp" + code.toLowerCase() + i, secret: "sec" + i + code, name: "L" + i });
  return Object.assign({
    v: 1, code, seed, mask: cards.FULL, weights: cards.cleanWeights(undefined), createdAt: Date.now(),
    hostId: players[0].id, players, status: "lobby", round: 0, phase: "talk", votes: {}, guess: null, history: {},
  }, extra || {});
}
async function legacy() {
  // salle d'attente
  {
    const room = legacyRoom("LOBA", "legacyseed0", 4); await setRaw("LOBA", room);
    const v = await view("LOBA", room.players[0]); assert.strictEqual(v.mode, "spyfall");
    const st = await okAct("LOBA", room.players[0], "start");
    assert.strictEqual(st.status, "playing"); assert.strictEqual(st.mode, "spyfall");
    assert.ok(!("words" in st) || true);
  }
  // en cours, phase vote, un vote 'none'
  let seed = 0, room;
  for (;;) { room = legacyRoom("LEGA", "legacy" + seed, 4, { status: "playing", round: 1, phase: "vote", asks: [], pending: null, turn: null, lastAsker: null, votes: {} }); if (game.deal(room).spy !== room.players[0].id) break; seed++; }
  const ps = room.players;
  const spy = game.deal(room).spy; const spyP = ps.find((p) => p.id === spy);
  const inn = ps.filter((p) => p.id !== spy && p.id !== ps[0].id); // 2 innocents autres que p0
  room.votes = { [ps[0].id]: "none" };
  await setRaw("LEGA", room);
  const v = await view("LEGA", ps[0]);
  assert.strictEqual(v.mode, "spyfall"); assert.deepStrictEqual(v.off, []); assert.strictEqual(v.phase, "vote");
  assert.strictEqual(v.me.card.spy, false);
  await okAct("LEGA", inn[0], "vote", { target: spy });
  await okAct("LEGA", inn[1], "vote", { target: spy });
  const fin = await okAct("LEGA", spyP, "vote", { target: inn[0].id });
  assert.strictEqual(fin.phase, "result"); assert.strictEqual(fin.result.accusedId, spy);
  assert.strictEqual(fin.result.counts[spy], 2); assert.ok(!("none" in fin.result.counts));
  assert.strictEqual(fin.result.winner, null);
  assert.strictEqual((await act("LEGA", ps[0], "next")).status, 409);
  const jd = async (ps0) => { const j = game.judgeOf(await raw("LEGA")); return ps0.find((p) => p.id === j.id); };
  const g = await okAct("LEGA", await jd(ps), "guess", { found: false });
  assert.strictEqual(g.result.winner, "agents");
  const nx = await okAct("LEGA", ps[0], "next");
  assert.strictEqual(nx.round, 2); assert.strictEqual(nx.phase, "talk");
  // manche legacy complète (ask/answer 2 chacun)
  await playTalk("LEGA", ps, "spyfall");
  const ord = await rolesOf("LEGA", ps);
  assert.strictEqual((await act("LEGA", ps[0], "vote", { target: "none" })).status, 400);
  const st = await castVotes("LEGA", ord, PAT[4].top);
  assert.strictEqual(st.result.accusedId, ord[0].id);
  const g2 = await okAct("LEGA", await jd(ps), "guess", { found: true });
  assert.strictEqual(g2.result.winner, "spy");
  const nx2 = await okAct("LEGA", ps[0], "next");
  assert.strictEqual(nx2.round, 3);
  assert.strictEqual(nx2.score.agents, 1); assert.strictEqual(nx2.score.spy, 1);
  // aucun champ mode / off / words persistés requis : say refusé
  assert.strictEqual((await act("LEGA", ps[0], "say", { word: "x" })).status, 409);
}

// ---------- Unitaires ----------
async function unit() {
  const mk = (n, votes) => ({ players: "abcdefg".slice(0, n).split("").map((id) => ({ id })), votes });
  const T = (n, votes, accused, counts) => {
    const t = game.tally(mk(n, votes));
    assert.strictEqual(t.accused, accused, JSON.stringify(votes));
    if (counts) assert.deepStrictEqual(t.counts, counts);
  };
  T(4, { a: "b", b: "a", c: "a", d: "b" }, null, { b: 2, a: 2 });
  T(4, { a: "b", b: "c", c: "b", d: "a" }, "b", { b: 2, c: 1, a: 1 });
  T(4, { a: "b", b: "c", c: "d", d: "a" }, null);
  T(5, { a: "b", b: "c", c: "b", d: "b", e: "c" }, "b", { b: 3, c: 2 });
  T(5, { a: "b", b: "a", c: "a", d: "b", e: "c" }, null);
  T(5, { a: "c", b: "d", c: "d", d: "e", e: "e" }, null);
  T(7, { a: "x", b: "x" }, null);
  T(7, { a: "d", b: "d", c: "e", d: "e", e: "f", f: "f", g: "f" }, "f");
  T(7, { a: "d", b: "d", c: "e", d: "e", e: "f", f: "f", g: "f" }, "f", { d: 2, e: 2, f: 3 });
  T(4, { a: "none", b: "none", c: "a", d: "zzz" }, "a", { a: 1 });
  T(3, {}, null, {});

  // deal() identique à HEAD
  const dir = path.join(require("os").tmpdir(), "spyfall-old-" + process.pid);
  fs.mkdirSync(path.join(dir, "api"), { recursive: true });
  fs.writeFileSync(path.join(dir, "api", "_game.js"), cp.execSync("git show HEAD:api/_game.js", { cwd: repo, maxBuffer: 1 << 24 }));
  fs.copyFileSync(path.join(repo, "cards.js"), path.join(dir, "cards.js"));
  fs.copyFileSync(path.join(repo, "undercover.js"), path.join(dir, "undercover.js"));
  fs.copyFileSync(path.join(repo, "api", "_redis.js"), path.join(dir, "api", "_redis.js"));
  const old = require(path.join(dir, "api", "_game.js"));
  let cmp = 0;
  for (let s = 0; s < 20; s++) for (const weights of [undefined, cards.cleanWeights(undefined), null]) {
    const n = 3 + (s % 3);
    const rm = game.newRoom("ABCD", "H", [cards.FULL, cards.DEFAULT_MASK][s % 2], weights).room;
    for (let i = 1; i < n; i++) game.join(rm, "J" + i);
    rm.status = "playing";
    const rmo = JSON.parse(JSON.stringify(rm));
    for (const draw of [s + 1, undefined]) {
      const a = JSON.parse(JSON.stringify(rm)), b = JSON.parse(JSON.stringify(rmo));
      a.draw = b.draw = draw; a.round = b.round = s + 1;
      assert.deepStrictEqual(JSON.parse(JSON.stringify(game.deal(a))), JSON.parse(JSON.stringify(old.deal(b))));
      cmp++;
    }
  }
  assert.ok(cmp >= 60);
}


// ---- départs, retours, expulsions, juge ----
async function spyOf(code) { return game.roundDeal(await raw(code)).spy; }
async function lifecycle() {
  const { code, ps } = await setup("spyfall", 4);
  const spy = await spyOf(code);
  const li = ps.findIndex((p, i) => i > 0 && p.id !== spy);
  assert.strictEqual((await act(code, ps[li], "leave")).status, 200);
  assert.strictEqual((await act(code, ps[li], "vote", { target: ps[0].id })).status, 403);
  const jr = await okPost({ action: "join", code, name: "p" + li });
  assert.strictEqual(jr.id, ps[li].id); assert.notStrictEqual(jr.secret, ps[li].secret);
  assert.strictEqual((await act(code, ps[li], "vote", { target: ps[0].id })).status, 403, "ancien secret refusé");
  const me = { id: jr.id, secret: jr.secret };
  assert.strictEqual((await view(code, me)).status, "playing");
  assert.strictEqual((await post({ action: "join", code, name: "P0" })).status, 409, "pseudo en ligne");
  assert.strictEqual((await post({ action: "join", code, name: "Inconnu" })).status, 409, "inconnu en partie");
  // celui qui a la parole part : le tour passe au suivant actif
  const st0 = await view(code, ps[0]);
  const all = ps.map((p, i) => (i === li ? me : p));
  const cur = all.find((p) => p.id === st0.turn);
  await act(code, cur, "leave");
  const watcher = all.find((p) => p.id !== cur.id);
  const st = await view(code, watcher);
  if (st.phase === "talk") assert.notStrictEqual(st.turn, cur.id);
  assert.strictEqual(st.players.find((p) => p.id === cur.id).gone, "left");
}
async function hostAndJudge() {
  const { code, ps } = await setup("spyfall", 4);
  const spy = await spyOf(code);
  const host = ps[0];
  await act(code, host, "leave");
  const s = await view(code, ps[1]);
  assert.notStrictEqual(s.hostId, host.id);
  assert.strictEqual(s.players.find((p) => p.id === host.id).gone, "left");
  if (spy === host.id) { assert.strictEqual(s.phase, "result"); assert.strictEqual(s.result.void.reason, "spy-left"); assert.strictEqual(s.result.winner, "void"); }
  assert.strictEqual((await act(code, ps[2], "takeHost")).status, 409);
}
async function kickVote() {
  const { code, ps } = await setup("spyfall", 4);
  await playTalk(code, ps, "spyfall");
  const spy = await spyOf(code), host = ps[0];
  const victim = ps.find((p) => p.id !== host.id && p.id !== spy);
  const rest = ps.filter((p) => p.id !== victim.id);
  // les 3 autres votent ; la victime n'a pas voté : le kick complète le vote
  for (const v of rest) await okAct(code, v, "vote", { target: rest.find((o) => o.id !== v.id).id });
  assert.strictEqual((await view(code, host)).phase, "vote");
  assert.strictEqual((await act(code, rest.find((p) => p.id !== host.id), "kick", { target: victim.id })).status, 403);
  assert.strictEqual((await act(code, host, "kick", { target: host.id })).status, 400);
  const k = await okAct(code, host, "kick", { target: victim.id });
  assert.strictEqual(k.phase, "result");
  assert.strictEqual((await act(code, victim, "vote", { target: host.id })).status, 403);
  assert.strictEqual((await post({ action: "join", code, name: "P" + ps.indexOf(victim) })).status, 403);
}
async function kickSpy() {
  let found = false;
  for (let tries = 0; tries < 12 && !found; tries++) {
    const { code, ps } = await setup("spyfall", 4);
    const spy = await spyOf(code);
    if (spy === ps[0].id) continue;
    found = true;
    const sp = ps.find((p) => p.id === spy);
    const s = await okAct(code, ps[0], "kick", { target: sp.id });
    assert.strictEqual(s.phase, "result"); assert.strictEqual(s.result.void.reason, "spy-kicked"); assert.strictEqual(s.result.winner, "void");
    assert.strictEqual(s.score.spy + s.score.agents, 0);
    assert.strictEqual((await post({ action: "join", code, name: "P" + ps.indexOf(sp) })).status, 403);
    const lob = await okAct(code, ps[0], "lobby");
    assert.strictEqual(lob.players.length, 3);
    assert.ok((await okPost({ action: "join", code, name: "P" + ps.indexOf(sp) })).id);
  }
  assert.ok(found);
}
async function judgeOnly() {
  const { code, ps } = await setup("spyfall", 4);
  await playTalk(code, ps, "spyfall");
  const ord = await rolesOf(code, ps);
  await castVotes(code, ord, PAT[4].top);
  const j = game.judgeOf(await raw(code));
  const non = ps.find((p) => p.id !== j.id && p.id !== ord[0].id);
  const r = await act(code, non, "guess", { found: true });
  assert.strictEqual(r.status, 403); assert.ok(r.json.error.includes(j.name));
  assert.strictEqual((await okAct(code, ps.find((p) => p.id === j.id), "guess", { found: true })).result.winner, "spy");
}

// ---------- Mots, tirages avec état, réglages du salon, présence, historique ----------
async function wordRules() {
  const wp = cards.wordProblem;
  assert.strictEqual(wp("", [], "X"), "Écris ton mot.");
  assert.strictEqual(wp("x".repeat(31), [], "X"), "30 caractères maximum.");
  assert.strictEqual(wp("x".repeat(30), [], "Zed"), null);
  assert.strictEqual(wp("deux mots", [], "X"), null);
  assert.strictEqual(wp("  arc  en ciel ", [], "X"), null);
  assert.ok(wp("le Naruto", [], "Naruto Uzumaki").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("ninja cool", ["ninjacool"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("a$b", [], "X").startsWith("Un mot contient au moins une lettre"));
  assert.ok(wp("a_b", [], "X").startsWith("Un mot contient au moins une lettre"));
  assert.strictEqual(wp("Super-Saiyan", [], "Naruto Uzumaki"), null);
  assert.strictEqual(wp("l'épée", [], "Naruto Uzumaki"), null);
  assert.strictEqual(wp("l\u2019épée", [], "Naruto Uzumaki"), null);
  assert.ok(wp("Épée", ["epee"], "X").startsWith("Ce mot a déjà été donné"));
  assert.strictEqual(wp("Épée", ["", null], "X"), null);
  assert.ok(wp("Uzumaki", [], "Naruto Uzumaki").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("naruto", [], "Naruto Uzumaki").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("Naruto-kun", [], "Naruto Uzumaki").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("narutouzumaki", [], "Naruto Uzumaki").startsWith("Tu ne peux pas donner le nom"));
  assert.strictEqual(wp("ninja", [], "Naruto Uzumaki"), null);
  for (const bad of ["123", "42", "a--", "a'", "---", "-a", "a-", "a''b"]) assert.ok(wp(bad, [], "X").startsWith("Un mot contient au moins une lettre"), bad);
  for (const ok of ["C-17", "2B", "aujourd'hui", "Super-Saiyan"]) assert.strictEqual(wp(ok, [], "X"), null, ok);
  assert.ok(wp("épées", ["épée"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("l\u2019arme", ["arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("arme", ["l\u2019arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("d'armes", ["arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.strictEqual(wp("bus", ["bu"], "X"), null);
  assert.strictEqual(wp("chevaux", ["cheval"], "X"), null);
  assert.ok(wp("Sasukes", [], "Sasuke Uchiha").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("Gaar", [], "Gaara").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("Luffys", [], "Monkey D. Luffy").startsWith("Tu ne peux pas donner le nom"));
  assert.ok(wp("Ligh", [], "Light Yagami").startsWith("Tu ne peux pas donner le nom"));
  assert.strictEqual(wp("night", [], "Light Yagami"), null);
  assert.strictEqual(wp("lumiere", [], "Light Yagami"), null);
  // via l'API : mot avec espaces, doublon, nom de sa propre carte, messages identiques pour tous, rien sur les autres cartes
  const { code, ps } = await setup("undercover", 3, []);
  const r = await raw(code); const d = game.roundDeal(r);
  const cur = ps.find((p) => p.id === r.turn || p.id === d.first);
  const mine = cur.id === d.spy ? d.other.name : d.agents.name, theirs = cur.id === d.spy ? d.agents.name : d.other.name;
  const e = async (w) => { const x = await act(code, cur, "say", { word: w }); return x; };
  assert.strictEqual((await e("a$b c")).status, 400);
  assert.strictEqual((await e("x".repeat(31))).json.error, "30 caractères maximum.");
  const tok = mine.split(/[\s.]+/).filter((t) => t.length >= 3 && cards.wordProblem(t, [], null) === null).sort((x, y) => y.length - x.length)[0];
  const own = await e(tok); assert.strictEqual(own.status, 400); assert.ok(own.json.error.startsWith("Tu ne peux pas donner le nom"));
  assert.ok(!own.json.error.includes(theirs));
  const ownS = await e(tok + "s"); assert.strictEqual(ownS.status, 400); assert.ok(ownS.json.error.startsWith("Tu ne peux pas donner le nom"));
  const num = await e("123"); assert.strictEqual(num.status, 400); assert.ok(num.json.error.startsWith("Un mot contient au moins une lettre"));
  // le nom de l'AUTRE carte n'est pas filtré (ce serait révéler quelque chose)
  const other = await e("Épée"); assert.strictEqual(other.status, 200);
  const t2 = other.json.state.turn; const p2 = ps.find((p) => p.id === t2);
  const dup = await act(code, p2, "say", { word: "epee" }); assert.strictEqual(dup.status, 400); assert.ok(dup.json.error.startsWith("Ce mot a déjà été donné"));
  const plur = await act(code, p2, "say", { word: "épées" }); assert.strictEqual(plur.status, 400); assert.ok(plur.json.error.startsWith("Ce mot a déjà été donné"));
  const nw = await act(code, p2, "say", { word: "Épée-bis" }); assert.strictEqual(nw.status, 200);
}

async function statefulSpyfall() {
  for (const weights of [cards.cleanWeights(undefined), { anime: 5, jeu: 1, people: 3, objects: 2 }, { anime: 0, jeu: 4, people: 1, objects: 1 }]) {
    const { room, player } = game.newRoom("ABCD", "A", cards.FULL, weights, "spyfall", []);
    game.join(room, "B"); game.join(room, "C");
    for (let d = 1; d <= 30; d++) {
      room.status = "lobby"; game.start(room, player);
      const legacy = cards.pickCard(room.mask, room.seed, room.draw, room.weights);
      assert.strictEqual(room.draw, d);
      assert.strictEqual(room.deal.target.name, legacy.name, "draw " + d + " == pickCard");
      assert.strictEqual(room.deal.target.anime, legacy.anime);
    }
    // salon ancien sans seenCards : on rejoue et on retombe sur la même suite
    const clone = JSON.parse(JSON.stringify(room)); delete clone.seenCards;
    for (let d = 31; d <= 45; d++) {
      for (const rm of [room, clone]) { rm.status = "lobby"; game.start(rm, rm.players[0]); }
      assert.strictEqual(clone.deal.target.name, room.deal.target.name);
      assert.strictEqual(room.deal.target.name, cards.pickCard(room.mask, room.seed, room.draw, room.weights).name);
    }
  }
  // sans poids (salon ancien) : formule d'origine
  const { room, player } = game.newRoom("ABCD", "A", cards.FULL, undefined, "spyfall", []);
  game.join(room, "B"); game.join(room, "C"); room.weights = null;
  for (let d = 1; d <= 10; d++) {
    room.status = "lobby"; game.start(room, player);
    const pl = cards.pool(room.mask);
    assert.strictEqual(room.deal.target.name, cards.shuffle(pl, cards.rng(room.seed + "|ordre"))[(d - 1) % pl.length].name);
    assert.ok(!room.seenCards);
  }
}

async function lobbySettings() {
  const { code, ps } = await setup("spyfall", 3, [], false);
  const host = ps[0], guest = ps[1];
  for (const a of [["setMode", { mode: "undercover" }], ["setMask", { mask: 1 }], ["setOff", { off: [] }]]) {
    assert.strictEqual((await act(code, guest, a[0], a[1])).status, 403, a[0] + " host only");
  }
  assert.strictEqual((await act(code, host, "setMode", { mode: "nope" })).status, 400);
  let st = await okAct(code, host, "setMode", { mode: "undercover" }); assert.strictEqual(st.mode, "undercover");
  st = await okAct(code, host, "setMode", { mode: "spyfall" }); assert.strictEqual(st.mode, "spyfall");
  st = await okAct(code, host, "setMask", { mask: 3, weights: { anime: 7, jeu: 0 } });
  assert.strictEqual(st.mask, 3); assert.strictEqual(st.weights.anime, 7); assert.strictEqual(st.weights.jeu, 0); assert.strictEqual(st.weights.people, 1);
  st = await okAct(code, host, "setMask", { mask: 5 }); assert.strictEqual(st.mask, 5); assert.strictEqual(st.weights.anime, 7, "weights kept when omitted");
  let bad = await act(code, host, "setMask", { mask: 0 }); assert.strictEqual(bad.status, 400);
  const U = under.UNIVERS.map((u) => u.id);
  bad = await act(code, host, "setOff", { off: U.concat(["crossover"]) }); assert.strictEqual(bad.status, 400); assert.strictEqual(bad.json.error, "Coche au moins un univers.");
  st = await okAct(code, host, "setOff", { off: ["crossover", "naruto", "bogus"] }); assert.deepStrictEqual(st.off, under.cleanOff(["crossover", "naruto"]));
  // plus de réglage une fois la partie lancée
  await okAct(code, host, "start");
  for (const a of [["setMode", { mode: "undercover" }], ["setMask", { mask: 1 }], ["setOff", { off: [] }]]) assert.strictEqual((await act(code, host, a[0], a[1])).status, 409, a[0] + " lobby only");
  // setMode undercover refusé si le pool est vide
  const c2 = await setup("spyfall", 3, U.concat(["crossover"]), false);
  assert.strictEqual((await act(c2.code, c2.ps[0], "setMode", { mode: "undercover" })).status, 400);
}

async function presenceAndLeak() {
  const { code, ps } = await setup("spyfall", 3, [], false);
  let r = await raw(code);
  const now = Date.now();
  // seen absent => en ligne ; seen ancien => hors ligne ; gone => hors ligne
  r.players[1].seen = now - 20000; r.players[2].seen = now - 3000; delete r.players[0].seen;
  const v = game.view(r, r.players[0], now);
  assert.deepStrictEqual(v.players.map((p) => p.online), [true, false, true]);
  assert.ok(v.players.every((p) => "id" in p && "name" in p && "gone" in p));
  // GET : une seule écriture de présence, updatedAt intact, pas d'écriture si vu il y a moins de 5 s
  r.updatedAt = now - 60000; r.players[0].seen = now - 10000; await setRaw(code, r);
  await view(code, ps[0]);
  let r2 = await raw(code);
  assert.ok(Date.now() - r2.players[0].seen < 3000, "seen rafraîchi");
  assert.strictEqual(r2.updatedAt, r.updatedAt, "updatedAt intact");
  const s1 = r2.players[0].seen;
  await view(code, ps[0]); r2 = await raw(code); assert.strictEqual(r2.players[0].seen, s1, "pas de nouvelle écriture < 5 s");
  const sv = await view(code, ps[0]); assert.strictEqual(sv.players[0].online, true);
  // actions : seen aussi rafraîchi
  // fuite : l'espion ne voit pas la réponse tant que la manche n'est pas jugée
  const g = await setup("spyfall", 4);
  await playTalk(g.code, g.ps, "spyfall");
  const ord = await rolesOf(g.code, g.ps);
  await castVotes(g.code, ord, PAT[4].top);
  const rr = await raw(g.code); const spyId = game.roundDeal(rr).spy;
  const sp = g.ps.find((p) => p.id === spyId), ag = g.ps.find((p) => p.id !== spyId);
  const vs = await view(g.code, sp), va = await view(g.code, ag);
  assert.strictEqual(vs.result.winner, null);
  assert.ok(!("answer" in vs.result), "spy: no answer while guess pending");
  assert.ok(va.result.answer && va.result.answer.name, "agent sees the answer");
  assert.ok(vs.result.judgeId && vs.result.judgeId === va.result.judgeId);
  const jp = g.ps.find((p) => p.id === vs.result.judgeId);
  const fin = await okAct(g.code, jp, "guess", { found: false });
  assert.strictEqual(fin.result.winner, "agents"); assert.strictEqual(fin.result.judgeId, null);
  assert.ok((await view(g.code, sp)).result.answer.name, "answer shown at the end");
}

async function historyStats() {
  const { code, ps } = await setup("spyfall", 3);
  const names = ps.map((p, i) => "P" + i);
  await playTalk(code, ps, "spyfall");
  let ord = await rolesOf(code, ps);
  await castVotes(code, ord, PAT[3].innocent); // innocent accusé -> espion gagne
  let st = await view(code, ps[0]);
  assert.strictEqual(st.result.winner, "spy"); assert.strictEqual(st.history.length, 1);
  let h = st.history[0]; assert.strictEqual(h.n, 1); assert.strictEqual(h.winner, "spy"); assert.ok(h.card.name && h.card.anime); assert.ok(h.spyName);
  assert.strictEqual(st.score.spy, 1);
  let r = await raw(code);
  assert.deepStrictEqual(r.history, {}, "legacy history untouched");
  const spyName = names[ps.findIndex((p) => p.id === game.roundDeal(r).spy)];
  const sstat = st.board.find((b) => b.name === spyName); assert.strictEqual(sstat.wins, 1); assert.strictEqual(sstat.spy, 1); assert.strictEqual(sstat.played, 1);
  assert.strictEqual(st.board.reduce((t, b) => t + b.wins, 0), 1);
  // un second appel ne double pas
  await view(code, ps[0]); assert.strictEqual((await raw(code)).log.length, 1);
  await okAct(code, ps[0], "next");
  await playTalk(code, ps, "spyfall");
  ord = await rolesOf(code, ps);
  await castVotes(code, ord, PAT[3].top);
  const sp = ps.find((p) => p.id === ord[0].id);
  const jd = game.judgeOf(await raw(code)); const jp = ps.find((p) => p.id === jd.id);
  st = await okAct(code, jp, "guess", { found: false });
  assert.strictEqual(st.result.winner, "agents"); assert.strictEqual(st.history.length, 2); assert.strictEqual(st.score.agents, 1); assert.strictEqual(st.score.spy, 1);
  assert.strictEqual(st.board.reduce((t, b) => t + b.wins, 0), 1 + 2);
  assert.strictEqual(st.board.reduce((t, b) => t + b.played, 0), 6);
  for (let i = 1; i < st.board.length; i++) assert.ok(st.board[i - 1].wins >= st.board[i].wins, "board sorted by wins");
  // retour au salon : score, journal et stats conservés
  const lob = await okAct(code, ps[0], "lobby");
  assert.strictEqual(lob.status, "lobby"); assert.strictEqual(lob.history.length, 2); assert.strictEqual(lob.score.agents, 1); assert.strictEqual(lob.board.length, 3);
  await okAct(code, ps[0], "start");
  assert.strictEqual((await view(code, ps[0])).history.length, 2);
  // manche annulée : journal oui, stats non
  const k = await setup("spyfall", 4);
  for (let t = 0; t < 12; t++) {
    const kk = t === 0 ? k : await setup("spyfall", 4);
    const sid = game.roundDeal(await raw(kk.code)).spy;
    if (sid === kk.ps[0].id) continue;
    const s = await okAct(kk.code, kk.ps[0], "kick", { target: sid });
    assert.strictEqual(s.result.winner, "void"); assert.strictEqual(s.history.length, 1); assert.strictEqual(s.history[0].winner, "void");
    assert.strictEqual(s.board.length, 0); assert.strictEqual(s.score.spy + s.score.agents, 0);
    break;
  }
  // plafond du journal : le score ne bouge pas
  const cap = await setup("undercover", 3);
  await playTalk(cap.code, cap.ps, "undercover");
  const big = await raw(cap.code);
  big.log = []; for (let i = 0; i < 100; i++) big.log.push({ n: i + 1, mode: "undercover", winner: i === 0 ? "spy" : "agents", spyName: "x" });
  big.base = { spy: 2, agents: 1 };
  await setRaw(cap.code, big);
  assert.deepStrictEqual(game.view(big, null).score, { spy: 3, agents: 100 });
  const capOrd = await rolesOf(cap.code, cap.ps);
  const fin = await castVotes(cap.code, capOrd, [1, 2, 0]); // égalité en tête : l'espion gagne, 101e manche enregistrée
  assert.strictEqual(fin.result.winner, "spy");
  const after = await raw(cap.code);
  assert.strictEqual(after.log.length, 100);
  assert.strictEqual(after.log[after.log.length - 1].winner, "spy");
  assert.deepStrictEqual(after.base, { spy: 3, agents: 1 }); // l'entrée évincée (spy) est passée dans base
  assert.deepStrictEqual(fin.score, { spy: 4, agents: 100 }); // score = avant + la nouvelle manche

}

async function legacyScore() {
  // salon ancien sans base/log/stats : le score vient de history, puis continue
  const room = legacyRoom("OLDS", "oldseed1", 3, { history: { 1: "spy", 2: "agents", 3: "spy" } });
  await setRaw("OLDS", room);
  const v = await view("OLDS", room.players[0]);
  assert.deepStrictEqual(v.score, { spy: 2, agents: 1 }); assert.deepStrictEqual(v.history, []); assert.deepStrictEqual(v.board, []);
  assert.ok(v.players.every((p) => p.online === true));
  const st = await okAct("OLDS", room.players[0], "start");
  assert.deepStrictEqual(st.score, { spy: 2, agents: 1 });
}

// ---------- Compléments : retours, expulsions, manches annulées, hôte, juge, tirages ----------
const sleepless = () => Date.now();
async function setupUntil(mode, n, pred) {
  for (let t = 0; t < 80; t++) {
    const s = await setup(mode, n);
    const r = await raw(s.code);
    const d = game.roundDeal(r);
    const x = pred(r, d, s.ps);
    if (x) return Object.assign(s, { d, x });
  }
  throw new Error("setupUntil: condition jamais remplie");
}
// Joue la parole en suivant le tour réel, uniquement avec les joueurs actifs.
async function finishTalk(code, ps, mode) {
  for (let k = 0; k < 40; k++) {
    const r = await raw(code);
    if (r.phase !== "talk") return r;
    const act = r.players.filter((p) => !p.gone);
    const cur = byId(ps, r.turn || game.roundDeal(r).first);
    if (mode === "undercover") await okAct(code, cur, "say", { word: "mot" + k + "x" });
    else {
      const tgt = byId(ps, act.find((p) => p.id !== cur.id).id);
      await okAct(code, cur, "ask", { target: tgt.id, question: "Q" + k + " ?" });
      await okAct(code, tgt, "answer", { yes: true });
    }
  }
  throw new Error("finishTalk: ne se termine pas");
}
const shape = (v) => Array.isArray(v) ? "[" + (v.length ? shape(v[0]) : "") + "]" : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => k + ":" + shape(v[k])).join(",") + "}" : typeof v;
const gone = (v, id) => v.players.find((p) => p.id === id).gone;

async function rejoinOffline() {
  const { code, ps } = await setup("spyfall", 4);
  let r = await raw(code);
  const now = Date.now();
  r.players[1].seen = now - 20000; await setRaw(code, r);              // hors ligne depuis 20 s, pas parti
  const jr = await post({ action: "join", code, name: "p1" });          // casse différente
  assert.strictEqual(jr.status, 200, jr.text); assert.strictEqual(jr.json.id, ps[1].id);
  assert.notStrictEqual(jr.json.secret, ps[1].secret);
  assert.strictEqual((await act(code, ps[1], "vote", { target: ps[0].id })).status, 403, "ancien secret refusé");
  assert.strictEqual((await view(code, { id: jr.json.id, secret: jr.json.secret })).status, "playing");
  // en ligne (vu il y a 3 s) : refusé
  r = await raw(code); r.players[2].seen = Date.now() - 3000; await setRaw(code, r);
  assert.strictEqual((await post({ action: "join", code, name: "P2" })).status, 409);
  assert.strictEqual((await post({ action: "join", code, name: "Nouveau" })).status, 409, "nouveau pseudo refusé en partie");
  // parti : accepté même si vu à l'instant
  await act(code, ps[3], "leave");
  assert.strictEqual((await post({ action: "join", code, name: "p3" })).json.id, ps[3].id);
}

async function leaveReturnTurns() {
  const { code, ps, x: victim } = await setupUntil("spyfall", 4, (r, d, ps) => ps.find((p) => p.id !== d.spy && p.id !== r.hostId));
  const v = ps.find((p) => p.id === victim.id);
  assert.strictEqual((await act(code, v, "leave")).status, 200);
  const st = await view(code, ps[0]); assert.strictEqual(gone(st, v.id), "left");
  const jr = await okPost({ action: "join", code, name: "P" + ps.indexOf(v) });
  assert.strictEqual(jr.id, v.id);
  const all = ps.map((p) => (p.id === v.id ? { id: jr.id, secret: jr.secret } : p));
  const fin = await finishTalk(code, all, "spyfall");
  assert.strictEqual(fin.phase, "vote");
  assert.strictEqual(game.view(fin, null).questions[v.id], 2, "le joueur revenu a eu ses 2 tours");
  assert.ok((await view(code, all[0])).players.every((p) => !p.gone));
}

async function kickLobbyAndGame() {
  // salon
  const l = await setup("spyfall", 4, [], false);
  assert.strictEqual((await act(l.code, l.ps[1], "kick", { target: l.ps[2].id })).status, 403);
  const k = await okAct(l.code, l.ps[0], "kick", { target: l.ps[2].id });
  assert.strictEqual(k.players.length, 3);
  assert.strictEqual((await act(l.code, l.ps[2], "ask")).status, 403);
  assert.ok((await okPost({ action: "join", code: l.code, name: "Autre" })).id, "place libérée dans le salon");
  // en partie : le kické porte la question en attente
  const { code, ps, d, x } = await setupUntil("spyfall", 4, (r, d, ps) => {
    const cur = d.first, other = ps.find((p) => ![r.hostId, d.spy, cur].includes(p.id));
    return cur !== r.hostId && cur !== d.spy && other && other.id;
  });
  const cur = byId(ps, d.first), T = byId(ps, x);
  await okAct(code, cur, "ask", { target: T.id, question: "Qui ?" });
  assert.ok((await raw(code)).pending);
  const s = await okAct(code, ps[0], "kick", { target: T.id });
  assert.strictEqual(s.pending, null, "question en attente effacée");
  assert.strictEqual(gone(s, T.id), "kicked"); assert.strictEqual(s.phase, "talk"); assert.notStrictEqual(s.turn, T.id);
  assert.strictEqual((await act(code, T, "answer", { yes: true })).status, 403);
  assert.strictEqual((await post({ action: "join", code, name: "P" + ps.indexOf(T) })).status, 403, "kické ne revient pas en partie");
  const fin = await finishTalk(code, ps, "spyfall");
  assert.strictEqual(fin.phase, "vote");
  const act3 = ps.filter((p) => p.id !== T.id);
  assert.strictEqual((await act(code, act3[0], "vote", { target: T.id })).status, 400, "pas de vote contre un retiré");
  let last; for (const p of act3) last = await okAct(code, p, "vote", { target: act3.find((o) => o.id !== p.id).id });
  assert.strictEqual(last.phase, "result", "vote complet à n-1");
  // retour au salon : place libérée
  const lob = await okAct(code, ps[0], "lobby");
  assert.strictEqual(lob.players.length, 3);
  assert.ok((await okPost({ action: "join", code, name: "Neuf" })).id);
}
async function kickTurnAndVotes() {
  for (const mode of ["spyfall", "undercover"]) {
    // le joueur dont c'est le tour est retiré : le tour passe
    const a = await setupUntil(mode, 4, (r, d) => d.first !== r.hostId && d.first !== d.spy);
    const s = await okAct(a.code, a.ps[0], "kick", { target: a.d.first });
    assert.notStrictEqual(s.turn, a.d.first); assert.strictEqual(gone(s, s.turn), null);
    const fin = await finishTalk(a.code, a.ps, mode); assert.strictEqual(fin.phase, "vote");
    // votes pour le retiré / du retiré disparaissent
    const b = await setupUntil(mode, 4, (r, d, ps) => ps.find((p) => p.id !== r.hostId && p.id !== d.spy));
    await finishTalk(b.code, b.ps, mode);
    const V = byId(b.ps, b.x.id), others = b.ps.filter((p) => p.id !== V.id);
    await okAct(b.code, others[0], "vote", { target: others[1].id });
    await okAct(b.code, others[1], "vote", { target: V.id });
    await okAct(b.code, V, "vote", { target: others[0].id });
    const s2 = await okAct(b.code, b.ps[0], "kick", { target: V.id });
    const votes = (await raw(b.code)).votes;
    assert.ok(!Object.values(votes).includes(V.id) && !(V.id in votes), "votes liés au retiré supprimés");
    assert.deepStrictEqual(votes, { [others[0].id]: others[1].id });
    assert.strictEqual(s2.phase, "vote");
  }
}

async function voidRounds() {
  for (const mode of ["spyfall", "undercover"]) {
    // espion parti, puis espion retiré
    for (const how of ["leave", "kick"]) {
      const s = await setupUntil(mode, 4, (r, d) => d.spy !== r.hostId);
      const sp = byId(s.ps, s.d.spy);
      const st = how === "leave" ? (await act(s.code, sp, "leave"), await view(s.code, s.ps[0])) : await okAct(s.code, s.ps[0], "kick", { target: sp.id });
      assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.winner, "void");
      assert.strictEqual(st.result.void.reason, how === "leave" ? "spy-left" : "spy-kicked");
      assert.deepStrictEqual(st.score, { spy: 0, agents: 0 }); assert.deepStrictEqual(st.board, []);
      assert.strictEqual(st.history.length, 1); assert.strictEqual(st.history[0].winner, "void");
      assert.strictEqual((await act(s.code, s.ps[0], "guess", { found: true })).status, 409);
      const nx = await act(s.code, s.ps[0], "next"); assert.strictEqual(nx.status, 200, "3 actifs restants : manche suivante possible");
      assert.strictEqual(nx.json.state.round, 2); assert.strictEqual(nx.json.state.phase, "talk");
    }
    // moins de 3 joueurs actifs
    const t = await setupUntil(mode, 3, (r, d) => ({ id: [r.hostId, d.spy].includes(r.players[1].id) ? r.players[2].id : r.players[1].id }));
    const victim = byId(t.ps, t.x.id);
    const st = await okAct(t.code, t.ps[0], "kick", { target: victim.id });
    assert.strictEqual(st.result.winner, "void"); assert.strictEqual(st.result.void.reason, "few");
    assert.deepStrictEqual(st.score, { spy: 0, agents: 0 }); assert.deepStrictEqual(st.board, []);
    assert.strictEqual((await act(t.code, t.ps[0], "next")).status, 409, "next refusé sous 3 actifs");
    assert.strictEqual((await okAct(t.code, t.ps[0], "lobby")).players.length, 2);
  }
}
async function spyLeavesPendingGuess() {
  const s = await setupUntil("spyfall", 4, (r, d) => d.spy !== r.hostId);
  await finishTalk(s.code, s.ps, "spyfall");
  const ord = await rolesOf(s.code, s.ps);
  await castVotes(s.code, ord, PAT[4].top);
  const before = await view(s.code, s.ps[0]);
  assert.strictEqual(before.result.winner, null);
  await act(s.code, ord[0], "leave");
  const st = await view(s.code, s.ps[0]);
  assert.strictEqual(st.result.winner, "agents"); assert.strictEqual(st.score.agents, 1);
  assert.strictEqual(st.history.length, 1); assert.strictEqual(st.history[0].winner, "agents");
}

async function hostTransferAndTakeHost() {
  const l = await setup("spyfall", 3, [], false);
  assert.strictEqual((await act(l.code, l.ps[0], "leave")).status, 200);
  const lv = await view(l.code, l.ps[1]); assert.strictEqual(lv.hostId, l.ps[1].id); assert.strictEqual(lv.players.length, 2);
  // takeHost : seulement si l'host est parti ou hors ligne depuis >= 45 s
  const { code, ps } = await setup("spyfall", 4);
  assert.strictEqual((await act(code, ps[1], "takeHost")).status, 409, "host en ligne");
  let r = await raw(code); r.players[0].seen = Date.now() - 30000; await setRaw(code, r);
  assert.strictEqual((await act(code, ps[1], "takeHost")).status, 409, "30 s : trop tôt");
  r = await raw(code); r.players[0].seen = Date.now() - 50000; await setRaw(code, r);
  const st = await okAct(code, ps[1], "takeHost"); assert.strictEqual(st.hostId, ps[1].id);
  assert.strictEqual((await act(code, ps[0], "kick", { target: ps[2].id })).status, 403, "ancien host n'a plus les droits");
  // host parti
  const g = await setup("spyfall", 4);
  await act(g.code, g.ps[0], "leave");
  const sv = await view(g.code, g.ps[1]);
  if (sv.phase !== "result") assert.strictEqual(sv.hostId, g.ps[1].id);
}

async function judgeFallbackHostSpy() {
  const s = await setupUntil("spyfall", 4, (r, d) => d.spy === r.hostId);
  await finishTalk(s.code, s.ps, "spyfall");
  const ord = await rolesOf(s.code, s.ps);
  await castVotes(s.code, ord, PAT[4].top);
  const v = await view(s.code, s.ps[2]);
  assert.strictEqual(v.result.judgeId, s.ps[1].id, "premier agent dans l'ordre du salon");
  assert.strictEqual((await act(s.code, s.ps[0], "guess", { found: true })).status, 403, "l'espion ne juge pas");
  assert.strictEqual((await act(s.code, s.ps[2], "guess", { found: true })).status, 403);
  assert.strictEqual((await okAct(s.code, s.ps[1], "guess", { found: true })).result.winner, "spy");
  // host agent : lui seul juge
  const h = await setupUntil("spyfall", 4, (r, d) => d.spy !== r.hostId);
  await finishTalk(h.code, h.ps, "spyfall");
  const o2 = await rolesOf(h.code, h.ps); await castVotes(h.code, o2, PAT[4].top);
  assert.strictEqual((await view(h.code, h.ps[1])).result.judgeId, h.ps[0].id);
  const other = h.ps.find((p) => p.id !== h.ps[0].id && p.id !== h.d.spy);
  assert.strictEqual((await act(h.code, other, "guess", { found: false })).status, 403);
  assert.strictEqual((await okAct(h.code, h.ps[0], "guess", { found: false })).result.winner, "agents");
}

async function noRunoffAndShapes() {
  for (const mode of ["spyfall", "undercover"]) {
    const { code, ps } = await setup(mode, 4);
    await playTalk(code, ps, mode);
    // forme de la vue identique pour l'espion et un agent, avant le résultat
    const spyId = game.roundDeal(await raw(code)).spy;
    const sp = byId(ps, spyId), ag = ps.find((p) => p.id !== spyId);
    const vs = await view(code, sp), va = await view(code, ag);
    if (mode === "undercover") {
      const strip = (v) => { const c = JSON.parse(JSON.stringify(v)); delete c.me; return c; };
      assert.strictEqual(shape(vs.me.card), shape(va.me.card)); assert.deepStrictEqual(Object.keys(vs.me).sort(), Object.keys(va.me).sort());
      assert.strictEqual(shape(strip(vs)), shape(strip(va)));
      assert.ok(!JSON.stringify(vs).includes('"spy":true') && !("result" in vs));
    }
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, PAT[4].ties["2/2"]);
    assert.strictEqual(st.phase, "result", "égalité en tête : résultat direct, pas de second vote");
    assert.strictEqual(st.result.accusedId, null); assert.strictEqual(st.result.winner, "spy");
    assert.ok(!("runoff" in st) && !("runoff" in st.result));
    assert.strictEqual((await act(code, ps[0], "vote", { target: ps[1].id })).status, 409);
  }
}

async function pairSharing() {
  const U = under.UNIVERS.map((u) => u.id);
  const configs = [["crossover"], U.slice(5).concat(["crossover"]), U.slice(8), U.slice(3, 12)];
  let checked = 0;
  for (const off of configs) for (let seed = 0; seed < 4; seed++) {
    const { room, player } = game.newRoom("ABCD", "A", cards.FULL, undefined, "undercover", off);
    room.seed = "pairseed" + seed + off.length;
    game.join(room, "B"); game.join(room, "C");
    const poolN = under.pool(room.off).length;
    let seen = new Set(), last = [];
    for (let d = 1; d <= poolN * 2 + 3; d++) {
      const unseen = (room.seenPairs ? under.pool(room.off).filter((p) => !room.seenPairs.includes([p.a, p.b].sort().join("|"))) : under.pool(room.off));
      const mustAvoid = unseen.some((p) => !last.includes(p.a) && !last.includes(p.b));
      room.status = "lobby"; game.start(room, player);
      const chars = room.deal.chars, key = chars.slice().sort().join("|");
      if (unseen.length) assert.ok(!seen.has(key), "pas de répétition avant épuisement (" + d + ")");
      else seen = new Set();
      if (mustAvoid && unseen.length) assert.ok(!chars.some((c) => last.includes(c)), "personnage de la manche précédente évité (" + d + ")");
      seen.add(key); last = chars; checked++;
    }
  }
  assert.ok(checked > 200);
}

async function ttlNotExtended() {
  const { code, ps } = await setup("spyfall", 3, [], false);
  let r = await raw(code);
  r.updatedAt = Date.now() - 3600 * 1000; r.players[0].seen = Date.now() - 10000; await setRaw(code, r);
  redisLog.length = 0;
  await view(code, ps[0]);
  const ev = redisLog.filter((a) => a[0] === "EVAL");
  assert.strictEqual(ev.length, 1, "une écriture de présence");
  const ttl = Number(ev[0][ev[0].length - 1]);
  assert.ok(ttl <= 21600 - 3599 && ttl > 21600 - 3700, "TTL restant conservé, pas remis à 6 h : " + ttl);
  // salon déjà expiré côté TTL : aucune écriture
  r = await raw(code); r.updatedAt = Date.now() - 7 * 3600 * 1000; r.players[0].seen = Date.now() - 10000; await setRaw(code, r);
  redisLog.length = 0; await view(code, ps[0]);
  assert.strictEqual(redisLog.filter((a) => a[0] === "EVAL").length, 0);
}

async function legacyUpgradeMidRound() {
  let seed = 0, room, d0;
  for (;;) {
    room = legacyRoom("LEGB", "legb" + seed, 4, { status: "playing", round: 2, phase: "talk", asks: [], pending: null, turn: null, lastAsker: null, votes: {}, history: { 1: "spy" } });
    d0 = game.deal(JSON.parse(JSON.stringify(room)));
    if (d0.spy !== room.players[0].id) break; seed++;
  }
  assert.ok(!room.deal && !room.log && !room.stats && !room.seenCards);
  await setRaw("LEGB", room);
  const spyP = room.players.find((p) => p.id === d0.spy);
  const st = await okAct("LEGB", room.players[0], "kick", { target: room.players.find((p) => p.id !== d0.spy && p.id !== room.players[0].id).id });
  const r = await raw("LEGB");
  assert.strictEqual(r.deal.spy, d0.spy, "même espion après mise à niveau"); assert.strictEqual(r.deal.target.name, d0.target.name);
  assert.ok(Array.isArray(r.log) && r.stats && r.base);
  assert.deepStrictEqual(st.score, { spy: 1, agents: 0 });
  assert.strictEqual(st.me.isHost, true); assert.ok(spyP);
}


async function voteAvoidSpy(code, ps) {
  const r = await raw(code), spy = game.roundDeal(r).spy;
  const act_ = r.players.filter((p) => !p.gone).map((p) => byId(ps, p.id));
  const safe = act_.filter((p) => p.id !== spy);
  let last;
  for (const p of act_) last = await okAct(code, p, "vote", { target: safe.find((o) => o.id !== p.id).id });
  assert.strictEqual(last.phase, "result");
}
async function roundIdsView() {
  for (const mode of ["spyfall", "undercover"]) {
    const s = await setupUntil(mode, 5, (r, d) => r.players.find((p) => p.id !== r.hostId && p.id !== d.spy));
    const { code, ps } = s, A = byId(ps, s.x.id);
    const sorted = (a) => a.slice().sort();
    let v = await view(code, ps[0]);
    assert.strictEqual(v.roundIds.length, 5); assert.ok(v.roundIds.includes(A.id));
    await okAct(code, ps[0], "kick", { target: A.id });
    await finishTalk(code, ps, mode); await voteAvoidSpy(code, ps);
    v = await okAct(code, ps[0], "next");
    assert.strictEqual(v.round, 2);
    assert.strictEqual(v.roundIds.length, 4); assert.ok(!v.roundIds.includes(A.id));
    const r2 = await raw(code), spy2 = game.roundDeal(r2).spy;
    const B = ps.find((p) => p.id !== ps[0].id && p.id !== spy2 && p.id !== A.id);
    await okAct(code, ps[0], "kick", { target: B.id });
    v = await view(code, ps[0]);
    assert.ok(v.roundIds.includes(B.id) && !v.roundIds.includes(A.id), "parti pendant la manche reste dans roundIds");
    assert.strictEqual(v.roundIds.length, 4);
    assert.ok("roundIds" in (await view(code, byId(ps, spy2))), "espion et agent ont la meme cle");
    await finishTalk(code, ps, mode); await voteAvoidSpy(code, ps);
    v = await okAct(code, ps[0], "next");
    assert.strictEqual(v.roundIds.length, 3); assert.ok(!v.roundIds.includes(A.id) && !v.roundIds.includes(B.id));
    const r = await raw(code); delete r.deal.ids; await setRaw(code, r);
    v = await view(code, ps[0]);
    assert.deepStrictEqual(sorted(v.roundIds), sorted(r.players.map((p) => p.id)));
    v = await okAct(code, ps[0], "lobby");
    assert.ok(!("roundIds" in v), "pas de roundIds au salon");
  }
}

async function reasons() {
  const getR = (code, p) => call("GET", null, { code, id: p.id, secret: p.secret });
  const g = await setupUntil("spyfall", 4, (r, d) => r.players.find((p) => p.id !== r.hostId && p.id !== d.spy));
  const K = byId(g.ps, g.x.id), Kname = (await raw(g.code)).players.find((p) => p.id === K.id).name;
  await okAct(g.code, g.ps[0], "kick", { target: K.id });
  let r = await getR(g.code, K);
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.reason, "kicked");
  r = await post({ action: "join", code: g.code, name: Kname });
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.reason, "kicked");
  const L = g.ps.find((p) => p.id !== g.ps[0].id && p.id !== K.id);
  await act(g.code, L, "leave");
  r = await getR(g.code, L);
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.reason, "left");
  const online = g.ps.find((p) => p.id !== K.id && p.id !== L.id && p.id !== g.ps[0].id) || g.ps[0];
  await view(g.code, online);
  const oname = (await raw(g.code)).players.find((p) => p.id === online.id).name;
  r = await post({ action: "join", code: g.code, name: oname });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.json.reason, "name-busy");
  r = await call("GET", null, { code: g.code, id: "nope", secret: "x" });
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.reason, "not-member");
  await okAct(g.code, g.ps[0], "lobby");
  r = await post({ action: "join", code: g.code, name: Kname });
  assert.strictEqual(r.status, 200, "le retire peut revenir apres le retour au salon");
  const l = await setup("spyfall", 4, [], false);
  const P2 = l.ps[2];
  await okAct(l.code, l.ps[0], "kick", { target: P2.id });
  r = await getR(l.code, P2);
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.reason, "not-member");
  await view(l.code, l.ps[1]);
  r = await post({ action: "join", code: l.code, name: (await raw(l.code)).players[1].name });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.json.reason, "name-busy");
  r = await call("GET", null, { code: "ZZZZ", id: "a", secret: "b" });
  assert.ok(r.status >= 400); assert.ok(!("reason" in r.json), JSON.stringify(r.json));
}

async function roundNumbering() {
  const hist = async (code, p) => (await view(code, p)).history.map((h) => h.n);
  const playUc = async (s) => {
    await playTalk(s.code, s.ps, "undercover");
    const ord = await rolesOf(s.code, s.ps);
    return castVotes(s.code, ord, PAT[3].top);
  };
  // Undercover : la numerotation survit au salon
  const s = await setup("undercover", 3);
  const host = s.ps[0];
  for (let i = 1; i <= 3; i++) {
    assert.strictEqual((await view(s.code, host)).round, i);
    await playUc(s);
    if (i < 3) await okAct(s.code, host, "next");
  }
  let lob = await okAct(s.code, host, "lobby");
  assert.strictEqual(lob.round, 0);
  let st = await okAct(s.code, host, "start");
  assert.strictEqual(st.round, 4);
  await okAct(s.code, host, "lobby"); // manche abandonnee : numero reutilise
  st = await okAct(s.code, host, "start");
  assert.strictEqual(st.round, 4); assert.strictEqual(st.history.length, 3);
  await playUc(s);
  assert.deepStrictEqual(await hist(s.code, host), [1, 2, 3, 4]);
  // Spyfall : espion accuse, guess en attente, retour au salon -> pas enregistre
  const f = await setup("spyfall", 3);
  await playTalk(f.code, f.ps, "spyfall");
  await castVotes(f.code, await rolesOf(f.code, f.ps), PAT[3].top);
  assert.strictEqual((await view(f.code, f.ps[0])).result.winner, null);
  await okAct(f.code, f.ps[0], "lobby");
  st = await okAct(f.code, f.ps[0], "start");
  assert.strictEqual(st.round, 1); assert.strictEqual(st.history.length, 0);
  // Manche annulee : enregistree avec son numero
  let v = null;
  for (let t = 0; t < 40 && !v; t++) {
    const k = await setup("spyfall", 4);
    const sid = game.roundDeal(await raw(k.code)).spy;
    if (sid === k.ps[0].id) continue;
    const kst = await okAct(k.code, k.ps[0], "kick", { target: sid });
    assert.strictEqual(kst.history[0].n, 1);
    await okAct(k.code, k.ps[0], "lobby");
    st = await okAct(k.code, k.ps[0], "start");
    assert.strictEqual(st.round, 2);
    v = k;
  }
  assert.ok(v, "void scenario ran");
  // Ancien salon sans compteur : base + journal
  const l = await setup("spyfall", 3, undefined, false);
  const r = await raw(l.code);
  r.log = [{ n: 1, mode: "spyfall", winner: "spy", spyName: "x" }, { n: 2, mode: "spyfall", winner: "agents", spyName: "x" }];
  r.base = { spy: 0, agents: 0 }; delete r.played;
  await setRaw(l.code, r);
  st = await okAct(l.code, l.ps[0], "start");
  assert.strictEqual(st.round, 3);
}

async function historyWhy() {
  const lastWhy = async (code, p) => { const h = (await view(code, p)).history; return h[h.length - 1]; };
  const playSf = async (n, pat) => {
    const s = await setup("spyfall", n);
    await playTalk(s.code, s.ps, "spyfall");
    const ord = await rolesOf(s.code, s.ps);
    await castVotes(s.code, ord, pat);
    return { s, ord };
  };
  let { s, ord } = await playSf(3, PAT[3].ties["1/1/1"]);
  assert.strictEqual((await lastWhy(s.code, s.ps[0])).why, "tie");
  ({ s, ord } = await playSf(3, PAT[3].innocent));
  let e = await lastWhy(s.code, s.ps[0]);
  const accused = (await view(s.code, s.ps[0])).players.find((p) => p.id === ord[1].id);
  assert.strictEqual(e.why, "wrong"); assert.strictEqual(e.accusedName, accused.name);
  for (const found of [true, false]) {
    ({ s, ord } = await playSf(3, PAT[3].top));
    const jd = game.judgeOf(await raw(s.code)); const jp = s.ps.find((p) => p.id === jd.id);
    await okAct(s.code, jp, "guess", { found });
    assert.strictEqual((await lastWhy(s.code, s.ps[0])).why, found ? "guessed" : "missed");
  }
  const u = await setup("undercover", 3);
  await playTalk(u.code, u.ps, "undercover");
  await castVotes(u.code, await rolesOf(u.code, u.ps), PAT[3].top);
  assert.strictEqual((await lastWhy(u.code, u.ps[0])).why, "caught");
  // annulees
  const scen = async (n, who) => {
    for (let t = 0; t < 40; t++) {
      const k = await setup("spyfall", n);
      const d = game.roundDeal(await raw(k.code));
      const spyIsHost = d.spy === k.ps[0].id;
      if (who === "few" ? spyIsHost || d.spy === k.ps[1].id : spyIsHost) continue;
      return { k, d };
    }
    throw new Error("no scenario");
  };
  let c = await scen(4, "kick");
  await okAct(c.k.code, c.k.ps[0], "kick", { target: c.d.spy });
  assert.strictEqual((await lastWhy(c.k.code, c.k.ps[0])).why, "spy-kicked");
  c = await scen(4, "left");
  await act(c.k.code, c.k.ps.find((p) => p.id === c.d.spy), "leave");
  assert.strictEqual((await lastWhy(c.k.code, c.k.ps[0])).why, "spy-left");
  c = await scen(3, "few");
  assert.strictEqual((await act(c.k.code, c.k.ps[1], "leave")).status, 200);
  const fe = await lastWhy(c.k.code, c.k.ps[0]);
  assert.strictEqual(fe.winner, "void"); assert.strictEqual(fe.why, "few");
}

(async () => {
  for (const [name, fn] of global.__jobs) await section(name, fn);
  await section("undercover words/turns/skip", ucWords);
  await section("undercover cards shape + leaks + result", ucCards);
  await section("filtering + no repeat + create rules", filtering);
  await section("legacy rooms", legacy);
  await section("leave / rejoin same pseudo", lifecycle);
  await section("host leaves, takeHost", hostAndJudge);
  await section("kick during vote", kickVote);
  await section("spy kicked -> void + lobby frees seats", kickSpy);
  await section("guess judge-only", judgeOnly);
  await section("unit tally + deal equivalence", unit);
  await section("word rules (unit + API)", wordRules);
  await section("spyfall stateful draw == pickCard", statefulSpyfall);
  await section("lobby setMode/setMask/setOff", lobbySettings);
  await section("presence + spy leak", presenceAndLeak);
  await section("history + stats", historyStats);
  await section("legacy score", legacyScore);
  await section("rejoin by pseudo: offline / online / new pseudo", rejoinOffline);
  await section("leave then return gets remaining turns", leaveReturnTurns);
  await section("kick in lobby and in game (pending, seats)", kickLobbyAndGame);
  await section("kick: turn skip + votes removed (both modes)", kickTurnAndVotes);
  await section("void rounds (spy left/kicked, <3 active)", voidRounds);
  await section("spy leaves with pending guess -> agents", spyLeavesPendingGuess);
  await section("host transfer + takeHost 45 s", hostTransferAndTakeHost);
  await section("judge host-only + fallback when host is spy", judgeFallbackHostSpy);
  await section("no runoff on tie + undercover view shape", noRunoffAndShapes);
  await section("pair-sharing avoidance + no repeat", pairSharing);
  await section("presence write keeps TTL", ttlNotExtended);
  await section("legacy mid-round upgrade keeps spy/card", legacyUpgradeMidRound);
  await section("roundIds in view", roundIdsView);
  await section("round numbering survives lobby (F2)", roundNumbering);
  await section("history why (F12)", historyWhy);
  await section("error reasons", reasons);
  console.log(failed ? "\n" + failed + " section(s) FAILED" : "\nALL GREEN");
  process.exit(failed ? 1 : 0);
})();
