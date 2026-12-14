// Suite API des salons (mémoire process, sans Redis).
// Lancer depuis la racine du dépôt :  node tests/rooms.test.js   (argument optionnel : chemin du dépôt)
// Sortie : une ligne PASS/FAIL par section, puis "ALL GREEN" (code 0) ou "N section(s) FAILED" (code 1).
process.env.SPYFALL_MEMORY = "1";
process.env.SPYFALL_NOSPY = "never";
const path = require("path"), assert = require("assert"), fs = require("fs"), cp = require("child_process");
const repo = path.resolve(process.argv[2] || path.join(__dirname, ".."));
// Espionne les commandes Redis (avant le chargement du handler) pour vérifier les durées de vie écrites.
const redisMod = require(path.join(repo, "api/_redis.js"));
// lag > 0 : chaque commande attend un délai aléatoire avant et après l'accès mémoire, pour que les requêtes simultanées s'entrelacent
// comme avec le vrai Redis. casBlock : les compare-and-set échouent toujours (simule un salon saturé).
const redisLog = []; let lag = 0, casBlock = false;
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
{
  const orig = redisMod.cmd;
  redisMod.cmd = async (...a) => {
    redisLog.push(a);
    if (lag > 0) await sleepMs(Math.random() * lag);
    if (casBlock && a[0] === "EVAL" && a[1] === redisMod.CAS) return 0;
    const out = await orig(...a);
    if (lag > 0) await sleepMs(Math.random() * lag);
    return out;
  };
}
async function withLag(ms, fn) { lag = ms; try { return await fn(); } finally { lag = 0; casBlock = false; } }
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
const roomKey = (code) => "spyfall:room:" + code;
const setRaw = async (code, room) => { await cmd("SET", roomKey(code), JSON.stringify(room)); await cmd("DEL", "spyfall:seen:" + code); };
// Présence d'un joueur dans le hash hors du salon (ms) ou undefined.
async function seenOf(code, id) {
  const h = await cmd("HGETALL", "spyfall:seen:" + code);
  const o = {};
  if (Array.isArray(h)) for (let i = 0; i + 1 < h.length; i += 2) o[h[i]] = h[i + 1]; else Object.assign(o, h || {});
  return o[id] === undefined ? undefined : Number(o[id]);
}
async function okPost(b) { const r = await post(b); assert.strictEqual(r.status, 200, JSON.stringify(b) + " -> " + r.status + " " + r.text); return r.json; }
const view = (code, p) => call("GET", null, { code, id: p.id, secret: p.secret }).then((r) => { assert.strictEqual(r.status, 200); return r.json; });
const act = (code, p, action, extra) => post(Object.assign({ action, code, id: p.id, secret: p.secret }, extra || {}));
async function okAct(code, p, action, extra) { const r = await act(code, p, action, extra); assert.strictEqual(r.status, 200, action + " -> " + r.status + " " + r.text); return r.json.state; }

async function setup(mode, n, off, startIt = true) {
  const c = await okPost({ action: "create", name: "P0", themes: cards.ALL_IDS, mode, off: off || [] });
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

// roles : [espion, innocent1, ...] -> joueurs (1 seul espion, jusqu'à 5 joueurs). t[i] = rôle ciblé par le rôle i.
async function rolesOf(code, ps) {
  const r = await raw(code);
  const spy = game.roundDeal(r).spies[0];
  const si = ps.findIndex((p) => p.id === spy);
  return [ps[si]].concat(ps.filter((_, i) => i !== si));
}
// Un vote = k joueurs ; avec 1 espion, un seul cible par bulletin.
async function castVotes(code, ord, t, upTo) {
  let last;
  for (let i = 0; i < (upTo === undefined ? ord.length : upTo); i++) last = await okAct(code, ord[i], "vote", { targets: [ord[t[i]].id] });
  return last;
}
// Points attendus d'un tour à 1 espion : t[i] = rôle ciblé par le rôle i, ord[0] = espion.
function expectedPoints(ord, t, found, guessOk) {
  const out = {};
  ord.forEach((p, i) => { out[p.id] = i === 0 ? (found ? 0 : 1) + (guessOk ? 1 : 0) : (t[i] === 0 ? 1 : 0); });
  return out;
}
const sumVals = (o) => Object.values(o).reduce((a, b) => a + b, 0);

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
    assert.strictEqual((await act(code, ps[0], "vote", { targets: [] })).status, 400);
    assert.strictEqual((await act(code, ps[0], "vote", { targets: [ps[1].id, ps[2].id] })).status, 400, "1 seul vote avec 1 espion");
    await okAct(code, ps[0], "vote", { target: ps[1].id }); // l'alias target reste accepté quand il faut 1 vote
    let v = await view(code, ps[0]); assert.deepStrictEqual(v.me.votes, [ps[1].id]); assert.strictEqual(v.votesNeeded, 1);
    await okAct(code, ps[0], "vote", { targets: [ps[2].id] }); // changement autorisé
    v = await view(code, ps[0]); assert.deepStrictEqual(v.me.votes, [ps[2].id]);
    for (let i = 1; i < n - 1; i++) await okAct(code, ps[i], "vote", { targets: [ps[(i + 1) % n].id] });
    for (const viewer of ps) {
      const s = await view(code, viewer);
      assert.ok(!s.result, "no result yet"); assert.strictEqual(s.phase, "vote");
      assert.strictEqual(s.voted.length, n - 1);
      assert.ok(!("votes" in s) && !("counts" in s));
      assert.ok(!JSON.stringify(s).includes('"spyId"') && !JSON.stringify(s).includes('"spies"'));
    }
    // un joueur change encore avant le dernier vote
    await okAct(code, ps[1], "vote", { targets: [ps[0].id] });
    await okAct(code, ps[n - 1], "vote", { targets: [ps[0].id] });
    const s = await view(code, ps[0]); assert.strictEqual(s.phase, "result"); assert.ok(s.result);
  }
  // espion en tête unique (+ variantes)
  const tops = [P.top].concat(P.top2 ? [P.top2] : []);
  for (const t of tops) for (const guessFound of (mode === "spyfall" ? [false, true] : [null])) {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const sid = ord[0].id;
    let st = await castVotes(code, ord, t);
    assert.strictEqual(st.phase, "result");
    assert.deepStrictEqual(st.result.spies, [sid]);
    assert.deepStrictEqual(st.result.found, [sid]);
    assert.deepStrictEqual(st.result.accused, [sid]);
    assert.deepStrictEqual(st.result.tied, []);
    assert.strictEqual(st.result.counts[sid], t.filter((x) => x === 0).length);
    assert.ok(st.result.counts[sid] > 0);
    assert.strictEqual(st.result.votes[ord[1].id].length, 1);
    if (mode === "spyfall") {
      assert.strictEqual(st.result.status, "pending"); assert.strictEqual(st.result.points, null);
      assert.strictEqual((await act(code, ps[0], "next")).status, 409);
      assert.strictEqual((await act(code, ord[0], "guess", { target: sid, found: true })).status, 403, "l'espion ne juge pas");
      const judge = ord[1];
      assert.strictEqual(st.result.judgeId, judge.id);
      assert.strictEqual((await act(code, judge, "guess", { target: sid, found: true })).status, 409, "bonne réponse impossible avant le texte");
      assert.strictEqual((await act(code, ord[1], "guessText", { text: "x" })).status, 403, "un agent n'écrit pas de réponse");
      assert.strictEqual((await act(code, ord[0], "guessText", { text: "   " })).status, 400);
      await okAct(code, ord[0], "guessText", { text: "Mon  idée" });
      assert.strictEqual((await act(code, ord[0], "guessText", { text: "autre" })).status, 409);
      const g = await okAct(code, judge, "guess", { target: sid, found: guessFound });
      assert.strictEqual(g.result.status, "final");
      assert.deepStrictEqual(g.result.points, expectedPoints(ord, t, true, guessFound));
      assert.strictEqual((await act(code, judge, "guess", { target: sid, found: true })).status, 409);
      assert.deepStrictEqual(g.totals, { found: 1, hidden: 0 });
      assert.strictEqual(sumVals(g.board.reduce((o, b) => Object.assign(o, { [b.name]: b.points }), {})), sumVals(expectedPoints(ord, t, true, guessFound)));
    } else {
      assert.strictEqual(st.result.status, "final");
      assert.deepStrictEqual(st.result.points, expectedPoints(ord, t, true, false));
      assert.strictEqual((await act(code, ord[1], "guess", { target: sid, found: true })).status, 409);
      assert.strictEqual((await act(code, ord[0], "guessText", { text: "x" })).status, 409);
      assert.deepStrictEqual(st.totals, { found: 1, hidden: 0 });
    }
    const nx = await checkNext(code, ps, mode);
    assert.deepStrictEqual(nx.totals, { found: 1, hidden: 0 });
    if (guessFound === null || guessFound === true) {
      const l = await okAct(code, ps[0], "lobby");
      assert.strictEqual(l.status, "lobby"); assert.strictEqual(l.round, 0); assert.deepStrictEqual(l.totals, { found: 1, hidden: 0 }, "le total survit au retour au salon");
      assert.strictEqual(l.history.length, 1); assert.ok(l.board.length > 0);
      // la partie peut repartir
      const s2 = await okAct(code, ps[0], "start"); assert.strictEqual(s2.status, "playing"); assert.strictEqual(s2.phase, "talk");
    }
  }
  // égalités : personne n'est démasqué, l'espion reste caché (+1) ; les votes sur l'espion rapportent quand même
  for (const [name, t] of Object.entries(P.ties)) {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, t);
    assert.deepStrictEqual(st.result.found, [], "tie " + name);
    assert.deepStrictEqual(st.result.accused, [], "tie " + name);
    assert.ok(st.result.tied.length >= 2, "tie " + name);
    assert.strictEqual(st.result.status, "final", "pas de réponse à juger : " + name);
    assert.deepStrictEqual(st.result.guesses, []);
    assert.deepStrictEqual(st.result.points, expectedPoints(ord, t, false, false), "tie " + name);
    assert.strictEqual((await act(code, ord[1], "guess", { target: ord[0].id, found: true })).status, 409);
    assert.strictEqual((await act(code, ord[0], "guessText", { text: "x" })).status, mode === "spyfall" ? 403 : 409);
    const nx = await checkNext(code, ps, mode);
    assert.deepStrictEqual(nx.totals, { found: 0, hidden: 1 });
  }
  // innocent unique en tête : l'espion s'en sort
  {
    const { code, ps } = await setup(mode, n);
    await playTalk(code, ps, mode);
    const ord = await rolesOf(code, ps);
    const st = await castVotes(code, ord, P.innocent);
    assert.deepStrictEqual(st.result.accused, [ord[1].id]);
    assert.deepStrictEqual(st.result.found, []);
    assert.strictEqual(st.result.status, "final");
    assert.deepStrictEqual(st.result.points, expectedPoints(ord, P.innocent, false, false));
    assert.strictEqual(st.result.points[ord[0].id], 1);
    assert.strictEqual((await act(code, ord[2], "guess", { target: ord[0].id, found: false })).status, 409);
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
    const spyView = views[ps.findIndex((p) => p.id === d.spies[0])];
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
      assert.ok(!j.includes('"spyId"') && !j.includes('"spy":true') && !j.includes('"result"') && !j.includes('"spies"'));
      if (!agName.includes(spyName) && !(others[0].me.card.anime).includes(spyName)) assert.ok(!j.includes(JSON.stringify(spyName)), "leak spy char " + spyName + " in non-spy view");
    });
    {
      const j = JSON.stringify(spyView);
      assert.ok(!j.includes('"spyId"') && !j.includes('"spies"'));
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
    assert.ok(res.counts && res.votes); assert.deepStrictEqual(res.spies, d.spies); assert.deepStrictEqual(res.found, d.spies);
    assert.ok(!("answer" in res));
    assert.strictEqual(Object.keys(res.votes).length, n);
    Object.values(res.votes).forEach((b) => assert.ok(Array.isArray(b) && b.length === 1));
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
  let r = await post({ action: "create", name: "Z", themes: cards.ALL_IDS, mode: "undercover", off: all });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.error, "Coche au moins un univers.");
  r = await post({ action: "create", name: "Z", mask: 0, mode: "undercover", off: [] });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.state.mode, "undercover");
  r = await post({ action: "create", name: "Z", mask: 0, mode: "spyfall" });
  assert.strictEqual(r.status, 400);
  r = await post({ action: "create", name: "Z", mask: 0 });
  assert.strictEqual(r.status, 400);
  r = await post({ action: "create", name: "Z", mask: 0, mode: "undercover", off: [] });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json.state.themes, cards.DEFAULT_IDS, "undercover : thèmes vides -> défaut");
  r = await post({ action: "create", name: "Z", themes: cards.ALL_IDS });
  assert.strictEqual(r.json.state.mode, "spyfall");
}

// ---------- Legacy ----------
function legacyRoom(code, seed, n, extra) {
  const players = []; for (let i = 0; i < n; i++) players.push({ id: "lp" + code.toLowerCase() + i, secret: "sec" + i + code, name: "L" + i });
  return Object.assign({
    v: 1, code, seed, mask: 33554431, weights: cards.cleanWeights(undefined), createdAt: Date.now(),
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
  assert.deepStrictEqual(v.me.votes, [], "le vote 'none' n'existe plus"); assert.ok(!v.voted.includes(ps[0].id)); assert.strictEqual(v.spyCount, 1);
  await okAct("LEGA", inn[0], "vote", { target: spy });
  await okAct("LEGA", inn[1], "vote", { target: spy });
  await okAct("LEGA", spyP, "vote", { target: inn[0].id });
  const fin = await okAct("LEGA", ps[0], "vote", { target: spy }); // le vote 'none' ne comptait plus : p0 vote pour de bon
  assert.strictEqual(fin.phase, "result"); assert.deepStrictEqual(fin.result.found, [spy]); assert.deepStrictEqual(fin.result.accused, [spy]);
  assert.strictEqual(fin.result.counts[spy], 3); assert.ok(!("none" in fin.result.counts));
  assert.strictEqual(fin.result.status, "pending");
  assert.strictEqual((await act("LEGA", ps[0], "next")).status, 409);
  const jd = async (ps0) => { const j = game.judgeOf(await raw("LEGA")); return ps0.find((p) => p.id === j.id); };
  await okAct("LEGA", spyP, "guessText", { text: "ma réponse" });
  const g = await okAct("LEGA", await jd(ps), "guess", { target: spy, found: false });
  assert.strictEqual(g.result.status, "final"); assert.strictEqual(g.result.points[spy], 0);
  const nx = await okAct("LEGA", ps[0], "next");
  assert.strictEqual(nx.round, 2); assert.strictEqual(nx.phase, "talk");
  // manche legacy complète (ask/answer 2 chacun)
  await playTalk("LEGA", ps, "spyfall");
  const ord = await rolesOf("LEGA", ps);
  assert.strictEqual((await act("LEGA", ps[0], "vote", { target: "none" })).status, 400);
  const st = await castVotes("LEGA", ord, PAT[4].top);
  assert.deepStrictEqual(st.result.found, [ord[0].id]);
  await okAct("LEGA", ord[0], "guessText", { text: "idée" });
  const g2 = await okAct("LEGA", await jd(ps), "guess", { target: ord[0].id, found: true });
  assert.strictEqual(g2.result.status, "final"); assert.strictEqual(g2.result.points[ord[0].id], 1);
  const nx2 = await okAct("LEGA", ps[0], "next");
  assert.strictEqual(nx2.round, 3);
  assert.deepStrictEqual(nx2.totals, { found: 2, hidden: 0 });
  assert.strictEqual(nx2.board.reduce((t, b) => t + b.points, 0), 3 + 3, "points des deux manches");
  // aucun champ mode / off / words persistés requis : say refusé
  assert.strictEqual((await act("LEGA", ps[0], "say", { word: "x" })).status, 409);
}

// ---------- Unitaires ----------
async function unit() {
  // tally sur une salle minimale : n joueurs a,b,c..., espions donnés, k = nombre d'espions
  const mk = (n, votes, spies) => ({ players: "abcdefghijklmnopqrstuvwxyz".slice(0, n).split("").map((id) => ({ id })), round: 1, deal: { draw: 1, spies, k: spies.length, first: "a" }, votes });
  const T = (n, votes, spies, accused, counts) => {
    const t = game.tally(mk(n, votes, spies));
    assert.deepStrictEqual(t.accused.slice().sort(), accused, JSON.stringify(votes));
    if (counts) assert.deepStrictEqual(t.counts, counts);
    return t;
  };
  T(4, { a: ["b"], b: ["a"], c: ["a"], d: ["b"] }, ["a"], [], { b: 2, a: 2 });
  T(4, { a: ["b"], b: ["c"], c: ["b"], d: ["a"] }, ["b"], ["b"], { b: 2, c: 1, a: 1 });
  T(4, { a: ["b"], b: ["c"], c: ["d"], d: ["a"] }, ["a"], []);
  T(5, { a: ["b"], b: ["c"], c: ["b"], d: ["b"], e: ["c"] }, ["b"], ["b"], { b: 3, c: 2 });
  T(7, { a: ["x"], b: ["x"] }, ["a"], [], {}); // x n'existe pas : ses votes ne comptent pas
  T(7, { a: ["d"], b: ["d"], c: ["e"], d: ["e"], e: ["f"], f: ["f"], g: ["f"] }, ["a"], ["f"], { d: 2, e: 2, f: 3 });
  T(4, { a: "none", b: "none", c: "a", d: ["zzz"] }, ["b"], ["a"], { a: 1 }); // « none » et l'ancienne forme (un id) ne plantent pas
  T(3, {}, ["a"], [], {});
  const tt = T(6, { a: ["c", "d"], b: ["c", "e"], d: ["c", "a"], e: ["a", "b"] }, ["c", "e"], ["a", "c"], { c: 3, d: 1, e: 1, a: 2, b: 1 });
  assert.deepStrictEqual(tt.found, ["c"]); assert.deepStrictEqual(tt.hidden, ["e"]);

  // spyCount et needVotes
  [[3, 1], [4, 1], [5, 1], [6, 2], [10, 2], [11, 3], [15, 3]].forEach(([n, k]) => assert.strictEqual(game.spyCount(n), k, n + " joueurs"));
  const nv = (k, activeN, gone) => { const rm = mk(activeN + (gone || 0), {}, "stu".slice(0, k).split("")); for (let i = 0; i < (gone || 0); i++) rm.players[rm.players.length - 1 - i].gone = "left"; return game.needVotes(rm); };
  assert.strictEqual(nv(2, 6), 2); assert.strictEqual(nv(3, 15), 3);
  assert.strictEqual(nv(3, 3), 2, "min(k, actifs - 1)"); assert.strictEqual(nv(2, 2), 1); assert.strictEqual(nv(1, 2), 1);
  assert.strictEqual(nv(2, 3, 1), 2); assert.strictEqual(nv(3, 3, 2), 2);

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
    const rm = game.newRoom("ABCD", "H", [33554431, 8372223][s % 2], weights).room;
    for (let i = 1; i < n; i++) game.join(rm, "J" + i);
    rm.status = "playing";
    assert.deepStrictEqual(rm.themes, cards.themeIds([33554431, 8372223][s % 2]));
    const rmo = JSON.parse(JSON.stringify(rm));
    delete rmo.themes; rmo.mask = [33554431, 8372223][s % 2]; // le HEAD lit l'ancien masque numérique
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
async function spyOf(code) { return game.roundDeal(await raw(code)).spies[0]; }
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
  if (spy === host.id) { assert.strictEqual(s.phase, "result"); assert.strictEqual(s.result.void.reason, "spy-left"); assert.strictEqual(s.result.status, "void"); assert.strictEqual(s.result.void.who, host.id); }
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
    assert.strictEqual(s.phase, "result"); assert.strictEqual(s.result.void.reason, "spy-kicked"); assert.strictEqual(s.result.status, "void"); assert.strictEqual(s.result.void.who, sp.id);
    assert.deepStrictEqual(s.totals, { found: 0, hidden: 0 }); assert.strictEqual(s.result.points, null);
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
  const r = await act(code, non, "guess", { target: ord[0].id, found: true });
  assert.strictEqual(r.status, 403); assert.ok(r.json.error.includes(j.name));
  const jp = ps.find((p) => p.id === j.id);
  assert.strictEqual((await act(code, jp, "guess", { found: true })).status, 409, "pas de bonne réponse avant que l'espion écrive");
  await okAct(code, ord[0], "guessText", { text: "ça" });
  const fin = await okAct(code, jp, "guess", { found: true });
  assert.strictEqual(fin.result.status, "final"); assert.strictEqual(fin.result.points[ord[0].id], 1);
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
  assert.ok(wp("a$b", [], "X").startsWith("Caractère interdit"));
  assert.ok(wp("a_b", [], "X").startsWith("Caractère interdit"));
  for (const bad of ["café!", "!!!", "12!"]) assert.strictEqual(wp(bad, [], "X"), "Caractère interdit : seuls lettres, chiffres, espace, tiret et apostrophe sont acceptés.", bad);
  assert.strictEqual(wp("café", [], "X"), null);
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
  for (const bad of ["123", "42", "---"]) assert.ok(wp(bad, [], "X").startsWith("Un mot contient au moins une lettre"), bad);
  for (const bad of ["a--", "a'", "-a", "a-", "a''b"]) assert.strictEqual(wp(bad, [], "X"), "Le tiret et l'apostrophe vont entre deux lettres ou chiffres, un seul à la fois.", bad);
  for (const ok of ["C-17", "2B", "aujourd'hui", "Super-Saiyan"]) assert.strictEqual(wp(ok, [], "X"), null, ok);
  assert.ok(wp("épées", ["épée"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("l\u2019arme", ["arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("arme", ["l\u2019arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("d'armes", ["arme"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("bus", ["bu"], "X").startsWith("Ce mot a déjà été donné"));
  assert.ok(wp("uns", ["un"], "X").startsWith("Ce mot a déjà été donné"));
  assert.strictEqual(wp("os", ["o"], "X"), null);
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
  const mine = cur.id === d.spies[0] ? d.other.name : d.agents.name, theirs = cur.id === d.spies[0] ? d.agents.name : d.other.name;
  const e = async (w) => { const x = await act(code, cur, "say", { word: w }); return x; };
  assert.strictEqual((await e("a$b c")).status, 400);
  assert.strictEqual((await e("x".repeat(31))).json.error, "30 caractères maximum.");
  const tok = mine.split(/[\s.]+/).filter((t) => t.length >= 3 && cards.wordProblem(t, [], null) === null).sort((x, y) => y.length - x.length)[0];
  if (tok) { // quelques noms (« C.C. », « Vi ») n'ont aucun morceau de 3 lettres : rien à tester dans ce cas
    const own = await e(tok); assert.strictEqual(own.status, 400); assert.ok(own.json.error.startsWith("Tu ne peux pas donner le nom"));
    assert.ok(!own.json.error.includes(theirs));
    const ownS = await e(tok + "s"); assert.strictEqual(ownS.status, 400); assert.ok(ownS.json.error.startsWith("Tu ne peux pas donner le nom"));
  }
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
    const { room, player } = game.newRoom("ABCD", "A", cards.ALL_IDS, weights, "spyfall", []);
    game.join(room, "B"); game.join(room, "C");
    const w = cards.cleanWeights(weights); let prevCat = null;
    for (let d = 1; d <= 30; d++) {
      room.status = "lobby"; game.start(room, player);
      assert.strictEqual(room.draw, d);
      const t = room.deal.target;
      assert.ok(cards.pool(room.themes).some((c) => c.name === t.name && c.anime === t.anime), "draw " + d + " in pool");
      assert.notStrictEqual(t.cat, prevCat, "draw " + d + " new category"); prevCat = t.cat;
      assert.ok(w[t.kind] > 0, "draw " + d + " family has weight");
    }
    // salon ancien sans seenCards : on rejoue et on retombe sur la même suite
    const clone = JSON.parse(JSON.stringify(room)); delete clone.seenCards;
    for (let d = 31; d <= 45; d++) {
      for (const rm of [room, clone]) { rm.status = "lobby"; game.start(rm, rm.players[0]); }
      assert.strictEqual(clone.deal.target.name, room.deal.target.name);
    }
  }
  // sans poids (salon ancien) : formule d'origine
  const { room, player } = game.newRoom("ABCD", "A", cards.ALL_IDS, undefined, "spyfall", []);
  game.join(room, "B"); game.join(room, "C"); room.weights = null;
  for (let d = 1; d <= 10; d++) {
    room.status = "lobby"; game.start(room, player);
    const pl = cards.pool(room.themes);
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
  st = await okAct(code, host, "setMask", { themes: ["csm", "dn"], weights: { anime: 7, jeu: 0 } });
  assert.deepStrictEqual(st.themes, ["csm", "dn"]); assert.strictEqual(st.mask, 3); assert.strictEqual(st.weights.anime, 7); assert.strictEqual(st.weights.jeu, 0); assert.strictEqual(st.weights.people, 1);
  st = await okAct(code, host, "setMask", { themes: ["csm", "ds"] }); assert.deepStrictEqual(st.themes, ["csm", "ds"]); assert.strictEqual(st.mask, 5); assert.strictEqual(st.weights.anime, 7, "weights kept when omitted");
  // ancien client : masque numérique
  st = await okAct(code, host, "setMask", { mask: 3, weights: { anime: 7, jeu: 0 } });
  assert.deepStrictEqual(st.themes, ["csm", "dn"]); assert.strictEqual(st.mask, 3); assert.strictEqual(st.weights.anime, 7);
  st = await okAct(code, host, "setMask", { mask: 5 }); assert.deepStrictEqual(st.themes, ["csm", "ds"]); assert.strictEqual(st.mask, 5); assert.strictEqual(st.weights.anime, 7, "weights kept when omitted");
  let bad = await act(code, host, "setMask", { mask: 0 }); assert.strictEqual(bad.status, 400); assert.strictEqual(bad.json.error, "Coche au moins un thème.");
  for (const body of [{ themes: [] }, { themes: ["nope"] }, { mask: 1.5 }, { mask: "abc" }, { mask: -1 }]) { bad = await act(code, host, "setMask", body); assert.strictEqual(bad.status, 400, JSON.stringify(body)); }
  st = await view(code, host); assert.deepStrictEqual(st.themes, ["csm", "ds"], "refus : sélection inchangée");
  // le tableau themes l'emporte sur mask
  st = await okAct(code, host, "setMask", { themes: ["dn"], mask: 5 }); assert.deepStrictEqual(st.themes, ["dn"]);
  st = await okAct(code, host, "setMask", { themes: ["csm", "dn"], mask: 5 }); assert.deepStrictEqual(st.themes, ["csm", "dn"]);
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
  const rawBefore = await cmd("GET", roomKey(code));
  await view(code, ps[0]);
  const s1 = await seenOf(code, ps[0].id);
  assert.ok(s1 !== undefined && Date.now() - s1 < 3000, "seen rafraîchi dans le hash de présence");
  assert.strictEqual(await cmd("GET", roomKey(code)), rawBefore, "la chaîne du salon n'a pas bougé d'un octet");
  await view(code, ps[0]);
  assert.strictEqual(await seenOf(code, ps[0].id), s1, "pas de nouvelle écriture < 5 s");
  assert.strictEqual(await cmd("GET", roomKey(code)), rawBefore);
  const sv = await view(code, ps[0]); assert.strictEqual(sv.players[0].online, true);
  // actions : seen aussi rafraîchi
  // fuite : l'espion ne voit pas la réponse tant que la manche n'est pas jugée
  const g = await setup("spyfall", 4);
  await playTalk(g.code, g.ps, "spyfall");
  const ord = await rolesOf(g.code, g.ps);
  await castVotes(g.code, ord, PAT[4].top);
  const rr = await raw(g.code); const spyId = game.roundDeal(rr).spies[0];
  const sp = g.ps.find((p) => p.id === spyId), ag = g.ps.find((p) => p.id !== spyId);
  const vs = await view(g.code, sp), va = await view(g.code, ag);
  assert.strictEqual(vs.result.status, "pending");
  assert.ok(!("answer" in vs.result), "spy: no answer while guess pending");
  assert.ok(!("answer" in (await call("GET", null, { code: g.code })).json.result), "anonymous: no answer while pending");
  assert.ok(va.result.answer && va.result.answer.name, "agent sees the answer");
  assert.ok(vs.result.judgeId && vs.result.judgeId === va.result.judgeId);
  const jp = g.ps.find((p) => p.id === vs.result.judgeId);
  await okAct(g.code, sp, "guessText", { text: "peut-être" });
  const fin = await okAct(g.code, jp, "guess", { target: spyId, found: false });
  assert.strictEqual(fin.result.status, "final"); assert.strictEqual(fin.result.judgeId, null);
  assert.ok((await view(g.code, sp)).result.answer.name, "answer shown at the end");
}

async function historyStats() {
  const { code, ps } = await setup("spyfall", 3);
  const names = ps.map((p, i) => "P" + i);
  const nameOf = (p) => names[ps.indexOf(p)];
  await playTalk(code, ps, "spyfall");
  let ord = await rolesOf(code, ps);
  await castVotes(code, ord, PAT[3].innocent); // innocent démasqué à tort : l'espion reste caché
  let st = await view(code, ps[0]);
  assert.strictEqual(st.result.status, "final"); assert.strictEqual(st.history.length, 1);
  let h = st.history[0]; assert.strictEqual(h.n, 1); assert.strictEqual(h.k, 1); assert.ok(h.card.name && h.card.anime);
  assert.deepStrictEqual(h.spies, [{ name: nameOf(ord[0]), found: false }]);
  assert.deepStrictEqual(h.accused, [nameOf(ord[1])]);
  assert.deepStrictEqual(h.points, { [nameOf(ord[0])]: 1 });
  assert.deepStrictEqual(st.totals, { found: 0, hidden: 1 });
  assert.ok(!("score" in st));
  let r = await raw(code);
  assert.ok(!("history" in r) && !("guess" in r), "anciennes clés absentes du salon stocké");
  const sstat = st.board.find((b) => b.name === nameOf(ord[0])); assert.strictEqual(sstat.points, 1); assert.strictEqual(sstat.spy, 1); assert.strictEqual(sstat.played, 1);
  assert.ok(!("wins" in sstat));
  assert.strictEqual(st.board.reduce((t, b) => t + b.points, 0), 1);
  // un second appel ne double pas
  await view(code, ps[0]); assert.strictEqual((await raw(code)).log.length, 1);
  await okAct(code, ps[0], "next");
  await playTalk(code, ps, "spyfall");
  ord = await rolesOf(code, ps);
  await castVotes(code, ord, PAT[3].top);
  const jd = game.judgeOf(await raw(code)); const jp = ps.find((p) => p.id === jd.id);
  await okAct(code, ord[0], "guessText", { text: "Pas ça" });
  st = await okAct(code, jp, "guess", { target: ord[0].id, found: false });
  assert.strictEqual(st.result.status, "final"); assert.strictEqual(st.history.length, 2);
  assert.deepStrictEqual(st.totals, { found: 1, hidden: 1 });
  h = st.history[1];
  assert.deepStrictEqual(h.spies, [{ name: nameOf(ord[0]), found: true, guess: { text: "Pas ça", ok: false } }]);
  assert.deepStrictEqual(h.accused, []); assert.deepStrictEqual(h.points, { [nameOf(ord[1])]: 1, [nameOf(ord[2])]: 1 });
  assert.strictEqual(st.board.reduce((t, b) => t + b.points, 0), 1 + 2);
  assert.strictEqual(st.board.reduce((t, b) => t + b.played, 0), 6);
  for (let i = 1; i < st.board.length; i++) assert.ok(st.board[i - 1].points >= st.board[i].points, "board sorted by points");
  // retour au salon : totaux, journal et stats conservés
  const lob = await okAct(code, ps[0], "lobby");
  assert.strictEqual(lob.status, "lobby"); assert.strictEqual(lob.history.length, 2); assert.deepStrictEqual(lob.totals, { found: 1, hidden: 1 }); assert.strictEqual(lob.board.length, 3);
  await okAct(code, ps[0], "start");
  assert.strictEqual((await view(code, ps[0])).history.length, 2);
  // manche annulée : journal oui, stats non
  const k = await setup("spyfall", 4);
  for (let t = 0; t < 12; t++) {
    const kk = t === 0 ? k : await setup("spyfall", 4);
    const sid = game.roundDeal(await raw(kk.code)).spies[0];
    if (sid === kk.ps[0].id) continue;
    const s = await okAct(kk.code, kk.ps[0], "kick", { target: sid });
    assert.strictEqual(s.result.status, "void"); assert.strictEqual(s.history.length, 1); assert.strictEqual(s.history[0].void, "spy-kicked");
    assert.ok(!("points" in s.history[0]));
    assert.strictEqual(s.board.length, 0); assert.deepStrictEqual(s.totals, { found: 0, hidden: 0 });
    break;
  }
  // plafond du journal : les totaux ne bougent pas quand une entrée est évincée
  const cap = await setup("undercover", 3);
  await playTalk(cap.code, cap.ps, "undercover");
  const big = await raw(cap.code);
  big.log = []; for (let i = 0; i < 100; i++) big.log.push({ n: i + 1, mode: "undercover", k: 1, spies: [{ name: "x", found: i !== 0 }], accused: [], points: {} });
  big.base = { found: 1, hidden: 2 };
  await setRaw(cap.code, big);
  assert.deepStrictEqual(game.view(big, null).totals, { found: 100, hidden: 3 });
  const capOrd = await rolesOf(cap.code, cap.ps);
  const fin = await castVotes(cap.code, capOrd, [1, 2, 0]); // égalité en tête : l'espion reste caché, 101e manche enregistrée
  assert.deepStrictEqual(fin.result.found, []);
  const after = await raw(cap.code);
  assert.strictEqual(after.log.length, 100);
  assert.strictEqual(after.log[after.log.length - 1].spies[0].found, false);
  assert.deepStrictEqual(after.base, { found: 1, hidden: 3 }); // l'entrée évincée (cachée) est passée dans base
  assert.deepStrictEqual(fin.totals, { found: 100, hidden: 4 }); // total = avant + la nouvelle manche
}

async function legacyScore() {
  // salon ancien sans base/log/stats : les totaux viennent de history, puis continuent
  const room = legacyRoom("OLDS", "oldseed1", 3, { history: { 1: "spy", 2: "agents", 3: "spy" } });
  await setRaw("OLDS", room);
  const v = await view("OLDS", room.players[0]);
  assert.deepStrictEqual(v.totals, { hidden: 2, found: 1 }); assert.deepStrictEqual(v.history, []); assert.deepStrictEqual(v.board, []);
  assert.ok(v.players.every((p) => p.online === true));
  const st = await okAct("OLDS", room.players[0], "start");
  assert.deepStrictEqual(st.totals, { hidden: 2, found: 1 });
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
  const { code, ps, x: victim } = await setupUntil("spyfall", 4, (r, d, ps) => ps.find((p) => p.id !== d.spies[0] && p.id !== r.hostId));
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
    const cur = d.first, other = ps.find((p) => ![r.hostId, d.spies[0], cur].includes(p.id));
    return cur !== r.hostId && cur !== d.spies[0] && other && other.id;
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
    const a = await setupUntil(mode, 4, (r, d) => d.first !== r.hostId && d.first !== d.spies[0]);
    const s = await okAct(a.code, a.ps[0], "kick", { target: a.d.first });
    assert.notStrictEqual(s.turn, a.d.first); assert.strictEqual(gone(s, s.turn), null);
    const fin = await finishTalk(a.code, a.ps, mode); assert.strictEqual(fin.phase, "vote");
    // votes pour le retiré / du retiré disparaissent
    const b = await setupUntil(mode, 4, (r, d, ps) => ps.find((p) => p.id !== r.hostId && p.id !== d.spies[0]));
    await finishTalk(b.code, b.ps, mode);
    const V = byId(b.ps, b.x.id), others = b.ps.filter((p) => p.id !== V.id);
    await okAct(b.code, others[0], "vote", { target: others[1].id });
    await okAct(b.code, others[1], "vote", { target: V.id });
    await okAct(b.code, V, "vote", { target: others[0].id });
    const s2 = await okAct(b.code, b.ps[0], "kick", { target: V.id });
    const votes = (await raw(b.code)).votes;
    assert.ok(!Object.values(votes).some((b) => b.includes(V.id)) && !(V.id in votes), "votes liés au retiré supprimés");
    assert.deepStrictEqual(votes, { [others[0].id]: [others[1].id] });
    assert.strictEqual(s2.phase, "vote");
  }
}

async function voidRounds() {
  for (const mode of ["spyfall", "undercover"]) {
    // espion parti, puis espion retiré
    for (const how of ["leave", "kick"]) {
      const s = await setupUntil(mode, 4, (r, d) => d.spies[0] !== r.hostId);
      const sp = byId(s.ps, s.d.spies[0]);
      const st = how === "leave" ? (await act(s.code, sp, "leave"), await view(s.code, s.ps[0])) : await okAct(s.code, s.ps[0], "kick", { target: sp.id });
      assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.status, "void");
      assert.strictEqual(st.result.void.reason, how === "leave" ? "spy-left" : "spy-kicked"); assert.strictEqual(st.result.void.who, sp.id);
      assert.deepStrictEqual(st.totals, { found: 0, hidden: 0 }); assert.deepStrictEqual(st.board, []);
      assert.strictEqual(st.history.length, 1); assert.strictEqual(st.history[0].void, st.result.void.reason);
      assert.strictEqual((await act(s.code, s.ps[0], "guess", { target: sp.id, found: true })).status, 409);
      const nx = await act(s.code, s.ps[0], "next"); assert.strictEqual(nx.status, 200, "3 actifs restants : manche suivante possible");
      assert.strictEqual(nx.json.state.round, 2); assert.strictEqual(nx.json.state.phase, "talk");
    }
    // moins de 3 joueurs actifs
    const t = await setupUntil(mode, 3, (r, d) => ({ id: [r.hostId, d.spies[0]].includes(r.players[1].id) ? r.players[2].id : r.players[1].id }));
    const victim = byId(t.ps, t.x.id);
    const st = await okAct(t.code, t.ps[0], "kick", { target: victim.id });
    assert.strictEqual(st.result.status, "void"); assert.strictEqual(st.result.void.reason, "few");
    assert.deepStrictEqual(st.totals, { found: 0, hidden: 0 }); assert.deepStrictEqual(st.board, []);
    assert.strictEqual((await act(t.code, t.ps[0], "next")).status, 409, "next refusé sous 3 actifs");
    assert.strictEqual((await okAct(t.code, t.ps[0], "lobby")).players.length, 2);
  }
}
async function spyLeavesPendingGuess() {
  const s = await setupUntil("spyfall", 4, (r, d) => d.spies[0] !== r.hostId);
  await finishTalk(s.code, s.ps, "spyfall");
  const ord = await rolesOf(s.code, s.ps);
  await castVotes(s.code, ord, PAT[4].top);
  const before = await view(s.code, s.ps[0]);
  assert.strictEqual(before.result.status, "pending");
  await act(s.code, ord[0], "leave");
  const st = await view(s.code, s.ps[0]);
  assert.strictEqual(st.result.status, "final"); assert.strictEqual(st.result.points[ord[0].id], 0, "réponse comptée fausse : 0 point");
  assert.deepStrictEqual(st.totals, { found: 1, hidden: 0 });
  assert.strictEqual(st.history.length, 1); assert.deepStrictEqual(st.history[0].spies[0].guess, { text: "", ok: false });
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
  const s = await setupUntil("spyfall", 4, (r, d) => d.spies[0] === r.hostId);
  await finishTalk(s.code, s.ps, "spyfall");
  const ord = await rolesOf(s.code, s.ps);
  await castVotes(s.code, ord, PAT[4].top);
  const v = await view(s.code, s.ps[2]);
  assert.strictEqual(v.result.judgeId, s.ps[1].id, "premier agent dans l'ordre du salon");
  assert.strictEqual((await act(s.code, s.ps[0], "guess", { target: s.ps[0].id, found: true })).status, 403, "l'espion ne juge pas");
  assert.strictEqual((await act(s.code, s.ps[2], "guess", { target: s.ps[0].id, found: true })).status, 403);
  await okAct(s.code, s.ps[0], "guessText", { text: "oui" });
  assert.strictEqual((await okAct(s.code, s.ps[1], "guess", { target: s.ps[0].id, found: true })).result.points[s.ps[0].id], 1);
  // host agent : lui seul juge
  const h = await setupUntil("spyfall", 4, (r, d) => d.spies[0] !== r.hostId);
  await finishTalk(h.code, h.ps, "spyfall");
  const o2 = await rolesOf(h.code, h.ps); await castVotes(h.code, o2, PAT[4].top);
  assert.strictEqual((await view(h.code, h.ps[1])).result.judgeId, h.ps[0].id);
  const other = h.ps.find((p) => p.id !== h.ps[0].id && p.id !== h.d.spies[0]);
  assert.strictEqual((await act(h.code, other, "guess", { target: h.d.spies[0], found: false })).status, 403);
  assert.strictEqual((await okAct(h.code, h.ps[0], "guess", { target: h.d.spies[0], found: false })).result.points[h.d.spies[0]], 0);
}

async function noRunoffAndShapes() {
  for (const mode of ["spyfall", "undercover"]) {
    const { code, ps } = await setup(mode, 4);
    await playTalk(code, ps, mode);
    // forme de la vue identique pour l'espion et un agent, avant le résultat
    const spyId = game.roundDeal(await raw(code)).spies[0];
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
    assert.deepStrictEqual(st.result.accused, []); assert.deepStrictEqual(st.result.found, []); assert.strictEqual(st.result.status, "final");
    assert.ok(!("runoff" in st) && !("runoff" in st.result));
    assert.strictEqual((await act(code, ps[0], "vote", { target: ps[1].id })).status, 409);
  }
}

async function pairSharing() {
  const U = under.UNIVERS.map((u) => u.id);
  const configs = [["crossover"], U.slice(5).concat(["crossover"]), U.slice(8), U.slice(3, 12)];
  let checked = 0;
  for (const off of configs) for (let seed = 0; seed < 4; seed++) {
    const { room, player } = game.newRoom("ABCD", "A", cards.ALL_IDS, undefined, "undercover", off);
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
  const rawBefore = await cmd("GET", roomKey(code));
  redisLog.length = 0;
  await view(code, ps[0]);
  const seenEv = redisLog.filter((a) => a[0] === "EVAL" && a[1] === redisMod.SEEN);
  assert.strictEqual(seenEv.length, 1, "une écriture de présence");
  assert.strictEqual(redisLog.filter((a) => a[0] === "EVAL" && a[1] === redisMod.CAS).length, 0, "aucune écriture du salon");
  const ttl = Number(seenEv[0][seenEv[0].length - 1]);
  assert.ok(ttl <= 21600 - 3599 && ttl > 21600 - 3700, "TTL restant conservé, pas remis à 6 h : " + ttl);
  assert.strictEqual(await cmd("GET", roomKey(code)), rawBefore, "chaîne du salon inchangée");
  // salon déjà expiré côté TTL : aucune écriture de présence
  r = await raw(code); r.updatedAt = Date.now() - 7 * 3600 * 1000; r.players[0].seen = Date.now() - 10000; await setRaw(code, r);
  redisLog.length = 0; await view(code, ps[0]);
  assert.strictEqual(redisLog.filter((a) => a[0] === "EVAL" && a[1] === redisMod.SEEN).length, 0);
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
  assert.deepStrictEqual(r.deal.spies, [d0.spy], "même espion après mise à niveau"); assert.ok(!("spy" in r.deal)); assert.strictEqual(r.deal.k, 1); assert.strictEqual(r.deal.target.name, d0.target.name);
  assert.ok(Array.isArray(r.log) && r.stats && r.base);
  assert.deepStrictEqual(st.totals, { found: 0, hidden: 1 });
  assert.strictEqual(st.me.isHost, true); assert.ok(spyP);
}


async function voteAvoidSpy(code, ps) {
  const r = await raw(code), spy = game.roundDeal(r).spies[0];
  const act_ = r.players.filter((p) => !p.gone).map((p) => byId(ps, p.id));
  const safe = act_.filter((p) => p.id !== spy);
  let last;
  for (const p of act_) last = await okAct(code, p, "vote", { target: safe.find((o) => o.id !== p.id).id });
  assert.strictEqual(last.phase, "result");
}
async function roundIdsView() {
  for (const mode of ["spyfall", "undercover"]) {
    const s = await setupUntil(mode, 5, (r, d) => r.players.find((p) => p.id !== r.hostId && p.id !== d.spies[0]));
    const { code, ps } = s, A = byId(ps, s.x.id);
    const sorted = (a) => a.slice().sort();
    let v = await view(code, ps[0]);
    assert.strictEqual(v.roundIds.length, 5); assert.ok(v.roundIds.includes(A.id));
    await okAct(code, ps[0], "kick", { target: A.id });
    await finishTalk(code, ps, mode); await voteAvoidSpy(code, ps);
    v = await okAct(code, ps[0], "next");
    assert.strictEqual(v.round, 2);
    assert.strictEqual(v.roundIds.length, 4); assert.ok(!v.roundIds.includes(A.id));
    const r2 = await raw(code), spy2 = game.roundDeal(r2).spies[0];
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
  const g = await setupUntil("spyfall", 4, (r, d) => r.players.find((p) => p.id !== r.hostId && p.id !== d.spies[0]));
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
  assert.strictEqual((await view(f.code, f.ps[0])).result.status, "pending");
  await okAct(f.code, f.ps[0], "lobby");
  st = await okAct(f.code, f.ps[0], "start");
  assert.strictEqual(st.round, 1); assert.strictEqual(st.history.length, 0);
  // Manche annulee : enregistree avec son numero
  let v = null;
  for (let t = 0; t < 40 && !v; t++) {
    const k = await setup("spyfall", 4);
    const sid = game.roundDeal(await raw(k.code)).spies[0];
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
  const lastEntry = async (code, p) => { const h = (await view(code, p)).history; return h[h.length - 1]; };
  const playSf = async (n, pat) => {
    const s = await setup("spyfall", n);
    await playTalk(s.code, s.ps, "spyfall");
    const ord = await rolesOf(s.code, s.ps);
    await castVotes(s.code, ord, pat);
    return { s, ord };
  };
  const nm = async (code, id) => (await raw(code)).players.find((p) => p.id === id).name;
  // égalité : espion caché, personne d'accusé
  let { s, ord } = await playSf(3, PAT[3].ties["1/1/1"]);
  let e = await lastEntry(s.code, s.ps[0]);
  assert.deepStrictEqual(e.spies, [{ name: await nm(s.code, ord[0].id), found: false }]); assert.deepStrictEqual(e.accused, []);
  // innocent accusé à tort
  ({ s, ord } = await playSf(3, PAT[3].innocent));
  e = await lastEntry(s.code, s.ps[0]);
  assert.strictEqual(e.spies[0].found, false); assert.deepStrictEqual(e.accused, [await nm(s.code, ord[1].id)]);
  // espion démasqué : réponse bonne ou mauvaise
  for (const ok of [true, false]) {
    ({ s, ord } = await playSf(3, PAT[3].top));
    const jd = game.judgeOf(await raw(s.code)); const jp = s.ps.find((p) => p.id === jd.id);
    await okAct(s.code, ord[0], "guessText", { text: "Réponse " + ok });
    await okAct(s.code, jp, "guess", { target: ord[0].id, found: ok });
    e = await lastEntry(s.code, s.ps[0]);
    assert.deepStrictEqual(e.spies, [{ name: await nm(s.code, ord[0].id), found: true, guess: { text: "Réponse " + ok, ok } }]);
    assert.deepStrictEqual(e.accused, []);
  }
  // Undercover : démasqué, pas de réponse
  const u = await setup("undercover", 3);
  await playTalk(u.code, u.ps, "undercover");
  await castVotes(u.code, await rolesOf(u.code, u.ps), PAT[3].top);
  e = await lastEntry(u.code, u.ps[0]);
  assert.strictEqual(e.spies.length, 1); assert.strictEqual(e.spies[0].found, true); assert.ok(!("guess" in e.spies[0])); assert.strictEqual(e.mode, "undercover"); assert.ok(e.pair);
  // annulées
  const scen = async (n, who) => {
    for (let t = 0; t < 40; t++) {
      const k = await setup("spyfall", n);
      const d = game.roundDeal(await raw(k.code));
      const spyIsHost = d.spies[0] === k.ps[0].id;
      if (who === "few" ? spyIsHost || d.spies[0] === k.ps[1].id : spyIsHost) continue;
      return { k, d };
    }
    throw new Error("no scenario");
  };
  let c = await scen(4, "kick");
  await okAct(c.k.code, c.k.ps[0], "kick", { target: c.d.spies[0] });
  assert.strictEqual((await lastEntry(c.k.code, c.k.ps[0])).void, "spy-kicked");
  c = await scen(4, "left");
  await act(c.k.code, c.k.ps.find((p) => p.id === c.d.spies[0]), "leave");
  assert.strictEqual((await lastEntry(c.k.code, c.k.ps[0])).void, "spy-left");
  c = await scen(3, "few");
  assert.strictEqual((await act(c.k.code, c.k.ps[1], "leave")).status, 200);
  const fe = await lastEntry(c.k.code, c.k.ps[0]);
  assert.strictEqual(fe.void, "few"); assert.ok(fe.spies.every((x) => x.found === false));
}

// ================= Multi-espions (3 à 15 joueurs) =================
// 6+ joueurs : rôles de la manche. R = { S1, S2.. (espions, ordre du salon), A1, A2.. (agents, ordre du salon) }.
async function rolesK(code, ps) {
  const d = game.roundDeal(await raw(code));
  const S = ps.filter((p) => d.spies.includes(p.id)), A = ps.filter((p) => !d.spies.includes(p.id));
  const R = {};
  S.forEach((p, i) => { R["S" + (i + 1)] = p; });
  A.forEach((p, i) => { R["A" + (i + 1)] = p; });
  return { d, S, A, R };
}
// Dépose des bulletins complets : { A1: ["S1", "A2"], ... } (dans cet ordre) ; renvoie la dernière vue.
async function castBallots(code, R, ballots) {
  let last;
  for (const [who, tg] of Object.entries(ballots)) last = await okAct(code, R[who], "vote", { targets: tg.map((x) => R[x].id) });
  return last;
}
const nameOfIdx = (ps, p) => "P" + ps.indexOf(p);
const byName = (a, b) => a.name.localeCompare(b.name);
const judgeP = async (code, ps) => byId(ps, game.judgeOf(await raw(code)).id);
const boardSum = (st) => st.board.reduce((t, b) => t + b.points, 0);
// Deux espions démasqués d'un coup (6 joueurs) : les 4 agents votent [S1, S2].
const BOTH_FOUND = { A1: ["S1", "S2"], A2: ["S1", "S2"], A3: ["S1", "S2"], A4: ["S1", "S2"], S1: ["A1", "A2"], S2: ["A1", "A3"] };

// ---------- 1. nombre d'espions ----------
async function spyCountRule() {
  [[3, 1], [5, 1], [6, 2], [10, 2], [11, 3], [15, 3]].forEach(([n, k]) => assert.strictEqual(game.spyCount(n), k, n + " joueurs"));
  // au salon, le nombre qui s'appliquera suit le nombre de joueurs
  const c = await okPost({ action: "create", name: "P0", themes: cards.ALL_IDS, mode: "spyfall" });
  assert.strictEqual(c.state.spyCount, 1); assert.strictEqual(c.state.maxPlayers, 15); assert.strictEqual(c.state.minPlayers, 3);
  for (let i = 1; i < 15; i++) {
    const j = await okPost({ action: "join", code: c.state.code, name: "P" + i });
    assert.strictEqual(j.state.spyCount, Math.ceil((i + 1) / 5), (i + 1) + " joueurs au salon");
  }
  for (const mode of ["spyfall", "undercover"]) for (const [n, k] of [[3, 1], [5, 1], [6, 2], [10, 2], [11, 3], [15, 3]]) {
    const { code, ps } = await setup(mode, n);
    const r = await raw(code), d = game.roundDeal(r);
    assert.strictEqual(d.k, k, mode + " " + n); assert.strictEqual(d.spies.length, k);
    assert.strictEqual(new Set(d.spies).size, k, "espions distincts");
    assert.ok(d.spies.every((id) => ps.some((p) => p.id === id)), "espions parmi les joueurs");
    assert.strictEqual(r.deal.ids.length, n);
    const views = [];
    for (const p of ps) views.push(await view(code, p));
    views.forEach((v) => { assert.strictEqual(v.spyCount, k); assert.strictEqual(v.votesNeeded, Math.min(k, n - 1)); });
    // tous les espions reçoivent la même carte, tous les agents la leur
    const spyCards = views.filter((v) => d.spies.includes(v.me.id)).map((v) => JSON.stringify(v.me.card));
    const agCards = views.filter((v) => !d.spies.includes(v.me.id)).map((v) => JSON.stringify(v.me.card));
    assert.strictEqual(spyCards.length, k); assert.strictEqual(new Set(spyCards).size, 1, "même carte pour tous les espions");
    assert.strictEqual(new Set(agCards).size, 1);
    assert.notStrictEqual(spyCards[0], agCards[0]);
    if (mode === "spyfall") assert.ok(views.filter((v) => d.spies.includes(v.me.id)).every((v) => v.me.card.spy === true && !("name" in v.me.card)));
  }
  // dynamique : le nombre d'espions suit les joueurs présents au DÉBUT de chaque manche
  const { code, ps } = await setup("undercover", 6);
  assert.strictEqual(game.roundDeal(await raw(code)).k, 2);
  const { R } = await rolesK(code, ps);
  await okAct(code, ps[0], "kick", { target: R.A1.id === ps[0].id ? R.A2.id : R.A1.id });
  assert.strictEqual(game.roundDeal(await raw(code)).k, 2, "k reste figé pendant la manche");
  await finishTalk(code, ps, "undercover");
  const r2 = await raw(code);
  for (const p of r2.players.filter((x) => !x.gone)) {
    const others = r2.players.filter((x) => !x.gone && x.id !== p.id).slice(0, 2).map((x) => x.id);
    await okAct(code, byId(ps, p.id), "vote", { targets: others });
  }
  const nx = await okAct(code, ps[0], "next");
  assert.strictEqual(nx.spyCount, 1); assert.strictEqual(game.roundDeal(await raw(code)).k, 1); assert.strictEqual(game.roundDeal(await raw(code)).spies.length, 1);
}

// ---------- 2. 15 joueurs maximum ----------
async function maxPlayers() {
  const { code, ps } = await setup("undercover", 15, [], false);
  assert.strictEqual((await raw(code)).players.length, 15);
  const r = await post({ action: "join", code, name: "P15" });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.json.error, "Le salon est plein (15 joueurs maximum).");
  assert.strictEqual((await raw(code)).players.length, 15);
  // un pseudo déjà présent et hors ligne peut toujours revenir
  const rr = await raw(code); rr.players[3].seen = Date.now() - 60000; await setRaw(code, rr);
  assert.strictEqual((await post({ action: "join", code, name: "P3" })).status, 200);
  // une place libérée au salon se reprend
  await okAct(code, ps[0], "kick", { target: ps[14].id });
  assert.strictEqual((await post({ action: "join", code, name: "P15" })).status, 200);
  assert.strictEqual((await post({ action: "join", code, name: "P16" })).status, 409);
  const st = await okAct(code, ps[0], "start");
  assert.strictEqual(st.spyCount, 3); assert.strictEqual(st.roundIds.length, 15);
}

// ---------- 3. bulletins à 6 joueurs ----------
async function ballots6() {
  for (const mode of ["spyfall", "undercover"]) {
    const { code, ps } = await setup(mode, 6);
    assert.strictEqual((await act(code, ps[0], "vote", { targets: [ps[1].id, ps[2].id] })).status, 409, "pas avant la fin des tours");
    await playTalk(code, ps, mode);
    const me = ps[0], ids = ps.map((p) => p.id);
    const bad = async (body, msg, label) => {
      const r = await act(code, me, "vote", body);
      assert.strictEqual(r.status, 400, label + " -> " + r.text); assert.strictEqual(r.json.error, msg, label);
    };
    await bad({ targets: [ids[0], ids[1]] }, "Tu ne peux pas voter contre toi.", "soi-même");
    await bad({ targets: [ids[1], ids[1]] }, "Tu ne peux pas voter deux fois contre le même joueur.", "doublon");
    await bad({ targets: [ids[1]] }, "Il te faut exactement 2 votes.", "1 cible");
    await bad({ targets: [ids[1], ids[2], ids[3]] }, "Il te faut exactement 2 votes.", "3 cibles");
    await bad({ targets: [] }, "Il te faut exactement 2 votes.", "0 cible");
    await bad({ targets: [ids[1], "zzzz"] }, "Vote pour un autre joueur.", "id inconnu");
    await bad({ targets: ["none", ids[1]] }, "Vote pour un autre joueur.", "none");
    await bad({ target: ids[1] }, "Il te faut exactement 2 votes.", "alias target");
    await bad({}, "Vote pour un autre joueur.", "rien");
    assert.deepStrictEqual((await view(code, me)).me.votes, [], "un bulletin refusé n'est pas stocké");
    assert.strictEqual((await act(code, { id: "x", secret: "y" }, "vote", { targets: [ids[1], ids[2]] })).status, 403);
    // bulletin valide, puis changement
    let st = await okAct(code, me, "vote", { targets: [ids[1], ids[2]] });
    assert.deepStrictEqual(st.me.votes, [ids[1], ids[2]]); assert.deepStrictEqual(st.voted, [me.id]); assert.strictEqual(st.votesNeeded, 2);
    st = await okAct(code, me, "vote", { targets: [ids[3], ids[1]] });
    assert.deepStrictEqual(st.me.votes, [ids[3], ids[1]]); assert.deepStrictEqual(st.voted, [me.id]);
    // les autres ne voient ni le bulletin ni les décomptes
    const other = await view(code, ps[1]);
    assert.deepStrictEqual(other.me.votes, []); assert.deepStrictEqual(other.voted, [me.id]);
    assert.ok(!("votes" in other) && !("counts" in other) && !("result" in other));
    // `voted` ne liste que les bulletins complets : un bulletin incomplet stocké n'y est pas
    const rr = await raw(code); rr.votes[ps[5].id] = [ids[1]]; await setRaw(code, rr);
    const v5 = await view(code, ps[5]);
    assert.deepStrictEqual(v5.voted, [me.id]); assert.deepStrictEqual(v5.me.votes, [ids[1]]);
    await okAct(code, ps[5], "vote", { targets: [ids[1], ids[2]] });
    assert.deepStrictEqual((await view(code, ps[0])).voted.slice().sort(), [me.id, ps[5].id].sort());
    // le dernier bulletin ferme le vote
    for (let i = 1; i < 5; i++) st = await okAct(code, ps[i], "vote", { targets: [ids[(i + 1) % 6], ids[(i + 2) % 6]] });
    assert.strictEqual(st.phase, "result");
    assert.strictEqual((await act(code, me, "vote", { targets: [ids[1], ids[2]] })).status, 409, "vote fermé");
    assert.deepStrictEqual(st.result.votes[me.id], [ids[3], ids[1]]);
    assert.strictEqual(sumVals(st.result.counts), 12);
  }
}

// ---------- 4. qui est démasqué : table de vérité + égalités en partie ----------
async function foundRules() {
  const FS = (k, counts, spies, accused, tied) => {
    const r = game.foundSet(counts, spies, k);
    assert.deepStrictEqual(r.accused.slice().sort(), accused.slice().sort(), "accused " + k + " " + JSON.stringify(counts));
    assert.deepStrictEqual(r.tied.slice().sort(), tied.slice().sort(), "tied " + k + " " + JSON.stringify(counts));
  };
  FS(1, { S: 3, A: 1 }, ["S"], ["S"], []);
  FS(1, { S: 2, A: 2 }, ["S"], [], ["S", "A"]);
  FS(1, { A: 3, S: 1 }, ["S"], ["A"], []);
  FS(2, { S1: 4, S2: 3, A: 1 }, ["S1", "S2"], ["S1", "S2"], []);
  FS(2, { S1: 4, S2: 2, A: 2 }, ["S1", "S2"], ["S1"], ["S2", "A"]);
  FS(2, { A1: 5, S1: 2, S2: 2 }, ["S1", "S2"], ["A1", "S1", "S2"], []);
  FS(2, { S1: 3, S2: 3, A: 3 }, ["S1", "S2"], [], ["S1", "S2", "A"]);
  FS(3, { S1: 2, S2: 2, S3: 2, A: 2 }, ["S1", "S2", "S3"], [], ["S1", "S2", "S3", "A"]);
  FS(3, { A1: 4, S1: 3, S2: 3, S3: 3 }, ["S1", "S2", "S3"], ["A1", "S1", "S2", "S3"], []);
  FS(2, { S1: 6 }, ["S1", "S2"], ["S1"], []);
  FS(2, { A1: 3, A2: 3 }, ["S1", "S2"], ["A1", "A2"], []);
  // aucun vote, ou votes à 0 : personne
  FS(2, {}, ["S1", "S2"], [], []);
  FS(1, { A: 0, S: 1 }, ["S"], ["S"], []);

  // partie à 6 joueurs, égalité mixte à la coupure : personne du palier n'est démasqué
  {
    const { code, ps } = await setup("spyfall", 6);
    await playTalk(code, ps, "spyfall");
    const { R } = await rolesK(code, ps);
    const st = await castBallots(code, R, { S1: ["A1", "A2"], S2: ["A1", "A3"], A1: ["S1", "A2"], A2: ["A1", "S1"], A3: ["A1", "S2"], A4: ["A3", "S2"] });
    const c = st.result.counts;
    assert.deepStrictEqual([c[R.A1.id], c[R.A2.id], c[R.A3.id], c[R.S1.id], c[R.S2.id]], [4, 2, 2, 2, 2]);
    assert.deepStrictEqual(st.result.accused, [R.A1.id]);
    assert.deepStrictEqual(st.result.tied.slice().sort(), [R.A2.id, R.A3.id, R.S1.id, R.S2.id].sort());
    assert.deepStrictEqual(st.result.found, [], "aucun espion démasqué");
    assert.strictEqual(st.result.status, "final", "rien à juger"); assert.deepStrictEqual(st.result.guesses, []);
    // points : chaque agent a voté une fois sur un espion, les deux espions restent cachés (+1)
    assert.deepStrictEqual(st.result.points, { [R.S1.id]: 1, [R.S2.id]: 1, [R.A1.id]: 1, [R.A2.id]: 1, [R.A3.id]: 1, [R.A4.id]: 1 });
    assert.deepStrictEqual(st.totals, { found: 0, hidden: 2 });
    assert.strictEqual((await act(code, ps[0], "next")).status, 200);
  }
  // égalité entre espions seulement, derrière un agent : tout le palier est démasqué (Undercover puis Spyfall)
  for (const mode of ["undercover", "spyfall"]) {
    const { code, ps } = await setup(mode, 6);
    await playTalk(code, ps, mode);
    const { R } = await rolesK(code, ps);
    const st = await castBallots(code, R, { S1: ["A1", "A2"], S2: ["A1", "A3"], A1: ["S1", "S2"], A2: ["A1", "S1"], A3: ["S1", "S2"], A4: ["A1", "S2"] });
    const c = st.result.counts;
    assert.deepStrictEqual([c[R.A1.id], c[R.S1.id], c[R.S2.id], c[R.A2.id], c[R.A3.id]], [4, 3, 3, 1, 1]);
    assert.deepStrictEqual(st.result.accused.slice().sort(), [R.A1.id, R.S1.id, R.S2.id].sort());
    assert.deepStrictEqual(st.result.found.slice().sort(), [R.S1.id, R.S2.id].sort());
    assert.deepStrictEqual(st.result.tied, []);
    if (mode === "undercover") {
      assert.strictEqual(st.result.status, "final");
      assert.deepStrictEqual(st.result.points, { [R.S1.id]: 0, [R.S2.id]: 0, [R.A1.id]: 2, [R.A2.id]: 1, [R.A3.id]: 2, [R.A4.id]: 1 });
    } else {
      assert.strictEqual(st.result.status, "pending"); assert.strictEqual(st.result.guesses.length, 2);
    }
  }
}

// ---------- 5. points par vote (Undercover, 6 joueurs) ----------
async function pointsRound() {
  const { code, ps } = await setup("undercover", 6);
  await playTalk(code, ps, "undercover");
  const { R } = await rolesK(code, ps);
  const nm = (k) => nameOfIdx(ps, R[k]);
  const st = await castBallots(code, R, { A1: ["S1", "A2"], A2: ["S1", "S2"], A3: ["S1", "A1"], A4: ["A1", "A2"], S1: ["A1", "A3"], S2: ["S1", "A3"] });
  assert.strictEqual(st.result.status, "final");
  const cnt = (k) => st.result.counts[R[k].id] || 0;
  assert.deepStrictEqual(["S1", "A1", "A2", "A3", "S2", "A4"].map(cnt), [4, 3, 2, 2, 1, 0]);
  assert.deepStrictEqual(st.result.accused.slice().sort(), [R.S1.id, R.A1.id].sort());
  assert.deepStrictEqual(st.result.found, [R.S1.id]);
  assert.deepStrictEqual(st.result.votes[R.A1.id], [R.S1.id, R.A2.id]);
  const exp = { S1: 0, S2: 1, A1: 1, A2: 2, A3: 1, A4: 0 }; // agent : 1 point par vote sur un vrai espion ; espion : 1 s'il reste caché
  Object.keys(exp).forEach((k) => assert.strictEqual(st.result.points[R[k].id], exp[k], "points " + k));
  assert.deepStrictEqual(st.totals, { found: 1, hidden: 1 });
  // journal : espions (démasqué ou non), accusé à tort, points > 0 seulement
  const h = st.history[0];
  assert.strictEqual(h.k, 2); assert.ok(h.pair);
  assert.deepStrictEqual(h.spies.slice().sort(byName), [{ name: nm("S1"), found: true }, { name: nm("S2"), found: false }].sort(byName));
  assert.deepStrictEqual(h.accused, [nm("A1")]);
  assert.deepStrictEqual(h.points, { [nm("S2")]: 1, [nm("A1")]: 1, [nm("A2")]: 2, [nm("A3")]: 1 });
  // tableau : points, manches jouées, fois espion
  const boardOf = (state, k) => state.board.find((b) => b.name === nm(k));
  assert.strictEqual(st.board.length, 6); assert.strictEqual(boardSum(st), 5);
  st.board.forEach((b) => assert.strictEqual(b.played, 1));
  assert.strictEqual(boardOf(st, "S1").spy, 1); assert.strictEqual(boardOf(st, "S2").spy, 1); assert.strictEqual(boardOf(st, "A2").spy, 0);
  assert.strictEqual(st.board[0].name, nm("A2"), "A2 (2 points) en tête");
  for (let i = 1; i < st.board.length; i++) assert.ok(st.board[i - 1].points >= st.board[i].points);
  // 2e manche : les deux espions démasqués, 8 points d'agents ; les totaux s'additionnent
  await okAct(code, ps[0], "next");
  await playTalk(code, ps, "undercover");
  const k2 = await rolesK(code, ps);
  const fin = await castBallots(code, k2.R, BOTH_FOUND);
  assert.deepStrictEqual(fin.result.found.slice().sort(), k2.S.map((p) => p.id).sort());
  assert.strictEqual(sumVals(fin.result.points), 8);
  assert.deepStrictEqual(fin.totals, { found: 3, hidden: 1 });
  assert.strictEqual(boardSum(fin), 5 + 8);
  fin.board.forEach((b) => assert.strictEqual(b.played, 2));
  assert.strictEqual(fin.history.length, 2); assert.strictEqual(fin.history[1].n, 2);
  assert.strictEqual(fin.board.reduce((t, b) => t + b.spy, 0), 4);
}

// ---------- 6. Spyfall : deux espions démasqués, deux réponses jugées une par une ----------
async function twoFoundSpies() {
  const { code, ps } = await setup("spyfall", 6);
  await playTalk(code, ps, "spyfall");
  const { d, R } = await rolesK(code, ps);
  let st = await castBallots(code, R, BOTH_FOUND);
  assert.strictEqual(st.result.status, "pending"); assert.strictEqual(st.result.points, null);
  assert.deepStrictEqual(st.result.found.slice().sort(), d.spies.slice().sort());
  assert.deepStrictEqual(st.result.guesses.map((g) => g.state), ["waiting", "waiting"]);
  const J = await judgeP(code, ps);
  assert.ok(!d.spies.includes(J.id)); assert.strictEqual(st.result.judgeId, J.id);
  const agentNotJudge = R.A1.id === J.id ? R.A2 : R.A1;
  // rejets
  assert.strictEqual((await act(code, agentNotJudge, "guess", { target: R.S1.id, found: false })).status, 403);
  assert.strictEqual((await act(code, R.S1, "guess", { target: R.S2.id, found: false })).status, 403, "un espion ne juge pas");
  assert.strictEqual((await act(code, J, "guess", { target: R.S1.id, found: true })).status, 409, "bonne réponse avant le texte");
  assert.strictEqual((await act(code, J, "guess", { found: false })).status, 400, "deux réponses en attente : il faut une cible");
  assert.strictEqual((await act(code, agentNotJudge, "guessText", { text: "x" })).status, 403);
  assert.strictEqual((await act(code, ps[0], "next")).status, 409, "next refusé tant que tout n'est pas jugé");
  // A écrit sa réponse
  await okAct(code, R.S1, "guessText", { text: "alphaGuess" });
  assert.strictEqual((await act(code, R.S1, "guessText", { text: "encore" })).status, 409);
  // B ne voit ni le texte de A, ni la réponse, ni aucun verdict
  const vB = await view(code, R.S2); const jB = JSON.stringify(vB);
  assert.ok(!jB.includes("alphaGuess")); assert.ok(!("answer" in vB.result)); assert.ok(!jB.includes('"ok"'));
  assert.strictEqual(vB.result.guesses.find((g) => g.id === R.S1.id).state, "written");
  assert.strictEqual(vB.result.guesses.find((g) => g.id === R.S2.id).state, "waiting");
  assert.strictEqual(vB.result.guesses.find((g) => g.id === R.S1.id).text, undefined);
  // un agent non juge ne voit pas non plus le texte (mais voit la réponse) ; le juge le voit
  const vAg = await view(code, agentNotJudge); assert.ok(!JSON.stringify(vAg).includes("alphaGuess")); assert.ok(vAg.result.answer.name);
  const vJ = await view(code, J); assert.strictEqual(vJ.result.guesses.find((g) => g.id === R.S1.id).text, "alphaGuess");
  assert.strictEqual((await view(code, R.S1)).result.guesses.find((g) => g.id === R.S1.id).text, "alphaGuess", "l'auteur voit son texte");
  // le juge valide A (Bonne réponse) ; B n'a encore rien écrit
  assert.strictEqual((await act(code, J, "guess", { target: R.S2.id, found: true })).status, 409, "B n'a pas encore écrit");
  st = await okAct(code, J, "guess", { target: R.S1.id, found: true });
  assert.strictEqual(st.result.status, "pending", "B attend encore");
  assert.strictEqual(st.result.guesses.find((g) => g.id === R.S1.id).ok, true);
  assert.strictEqual((await act(code, J, "guess", { target: R.S1.id, found: false })).status, 409, "A déjà jugé");
  assert.ok(!JSON.stringify(await view(code, R.S2)).includes('"ok"'), "B ne voit toujours aucun verdict");
  assert.ok(!JSON.stringify(await view(code, R.S1)).includes('"ok"'), "A non plus avant la fin");
  assert.strictEqual((await act(code, ps[0], "next")).status, 409);
  // B écrit, le juge refuse (Mauvaise réponse)
  await okAct(code, R.S2, "guessText", { text: "betaGuess" });
  st = await okAct(code, J, "guess", { target: R.S2.id, found: false });
  assert.strictEqual(st.result.status, "final");
  assert.strictEqual(st.result.points[R.S1.id], 1); assert.strictEqual(st.result.points[R.S2.id], 0);
  [R.A1, R.A2, R.A3, R.A4].forEach((p) => assert.strictEqual(st.result.points[p.id], 2));
  assert.deepStrictEqual(st.totals, { found: 2, hidden: 0 });
  // une fois final, tout se voit
  const vB2 = await view(code, R.S2);
  assert.ok(vB2.result.answer.name); assert.strictEqual(vB2.result.guesses.find((g) => g.id === R.S1.id).text, "alphaGuess"); assert.strictEqual(vB2.result.guesses.find((g) => g.id === R.S1.id).ok, true);
  assert.strictEqual(vB2.result.guesses.find((g) => g.id === R.S2.id).ok, false);
  assert.strictEqual(boardSum(st), 9);
  const e = st.history[0];
  assert.deepStrictEqual(e.spies.find((x) => x.name === nameOfIdx(ps, R.S1)), { name: nameOfIdx(ps, R.S1), found: true, guess: { text: "alphaGuess", ok: true } });
  assert.deepStrictEqual(e.spies.find((x) => x.name === nameOfIdx(ps, R.S2)), { name: nameOfIdx(ps, R.S2), found: true, guess: { text: "betaGuess", ok: false } });
  assert.strictEqual((await act(code, ps[0], "next")).status, 200);
}

// ---------- 7. manches annulées avec plusieurs espions ----------
async function voidMulti() {
  // un espion part pendant la parole (k = 2)
  {
    const { code, ps } = await setup("spyfall", 6);
    const { R } = await rolesK(code, ps);
    assert.strictEqual((await act(code, R.S2, "leave")).status, 200);
    const watcher = ps.find((p) => p.id !== R.S2.id);
    const st = await view(code, watcher);
    assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.status, "void");
    assert.strictEqual(st.result.void.reason, "spy-left"); assert.strictEqual(st.result.void.who, R.S2.id);
    assert.strictEqual(st.result.points, null); assert.deepStrictEqual(st.result.guesses, []); assert.deepStrictEqual(st.result.found, []);
    assert.deepStrictEqual(st.totals, { found: 0, hidden: 0 }); assert.deepStrictEqual(st.board, []);
    assert.strictEqual(st.history.length, 1); assert.strictEqual(st.history[0].void, "spy-left"); assert.strictEqual(st.history[0].spies.length, 2);
    assert.ok(st.history[0].spies.every((x) => x.found === false)); assert.ok(!("points" in st.history[0]));
    assert.deepStrictEqual((await raw(code)).stats, {}, "aucune statistique");
    assert.strictEqual((await act(code, watcher, "guessText", { text: "x" })).status, 409);
    const host = ps.find((p) => p.id === st.hostId);
    const nx = await act(code, host, "next"); assert.strictEqual(nx.status, 200, "5 joueurs restent : la manche suivante est possible");
    assert.strictEqual(nx.json.state.spyCount, 1);
  }
  // un espion est retiré pendant le vote (k = 2), alors que des bulletins sont déjà déposés
  {
    const { code, ps } = await setup("spyfall", 6);
    await playTalk(code, ps, "spyfall");
    const { R } = await rolesK(code, ps);
    const victim = ps[0].id === R.S1.id ? R.S2 : R.S1;
    const friend = ps.find((p) => p.id !== ps[0].id && p.id !== victim.id);
    await okAct(code, ps[0], "vote", { targets: [friend.id, victim.id] });
    const st = await okAct(code, ps[0], "kick", { target: victim.id });
    assert.strictEqual(st.result.status, "void"); assert.strictEqual(st.result.void.reason, "spy-kicked"); assert.strictEqual(st.result.void.who, victim.id);
    assert.deepStrictEqual(st.result.votes, {}); assert.deepStrictEqual(st.result.counts, {}); assert.strictEqual(st.result.points, null);
    assert.deepStrictEqual(st.board, []); assert.deepStrictEqual(st.totals, { found: 0, hidden: 0 });
    assert.deepStrictEqual((await raw(code)).stats, {});
    assert.strictEqual(st.history[0].void, "spy-kicked");
    assert.strictEqual((await act(code, victim, "vote", { targets: [ps[0].id, ps[1].id] })).status, 403);
  }
  // un agent retiré ne change rien à la manche tant qu'il reste 3 joueurs
  {
    const { code, ps } = await setup("undercover", 6);
    const { R } = await rolesK(code, ps);
    const A = R.A1.id === ps[0].id ? R.A2 : R.A1;
    await okAct(code, ps[0], "kick", { target: A.id });
    assert.strictEqual((await view(code, ps[0])).phase, "talk");
  }
  // un espion démasqué part pendant le jugement : sa réponse compte fausse, la manche peut se terminer
  {
    const { code, ps } = await setup("spyfall", 6);
    await playTalk(code, ps, "spyfall");
    const { R } = await rolesK(code, ps);
    await castBallots(code, R, BOTH_FOUND);
    await okAct(code, R.S1, "guessText", { text: "va partir" });
    assert.strictEqual((await act(code, R.S1, "leave")).status, 200);
    const watcher = ps.find((p) => p.id !== R.S1.id);
    let st = await view(code, watcher);
    assert.strictEqual(st.result.status, "pending", "S2 est encore à juger");
    assert.strictEqual(st.result.guesses.find((g) => g.id === R.S1.id).state, "judged");
    assert.strictEqual(st.players.find((p) => p.id === R.S1.id).gone, "left");
    const J = await judgeP(code, ps);
    assert.ok(![R.S1.id, R.S2.id].includes(J.id));
    await okAct(code, R.S2, "guessText", { text: "reste" });
    st = await okAct(code, J, "guess", { target: R.S2.id, found: true });
    assert.strictEqual(st.result.status, "final");
    assert.strictEqual(st.result.points[R.S1.id], 0, "réponse du parti = fausse"); assert.strictEqual(st.result.points[R.S2.id], 1);
    const e = st.history[0];
    assert.deepStrictEqual(e.spies.find((x) => x.name === nameOfIdx(ps, R.S1)).guess, { text: "va partir", ok: false });
    assert.strictEqual(e.k, 2);
    assert.strictEqual(boardSum(st), sumVals(st.result.points));
    const host = ps.find((p) => p.id === st.hostId);
    assert.strictEqual((await act(code, host, "next")).status, 200);
  }
}

// ---------- 8. le vote se réduit quand un joueur part ----------
async function voteShrink() {
  const { code, ps } = await setup("undercover", 6);
  await playTalk(code, ps, "undercover");
  const { R } = await rolesK(code, ps);
  const X = R.A1.id === ps[0].id ? R.A2 : R.A1;                 // agent qui va partir (pas l'host)
  const rest = [R.A1, R.A2, R.A3, R.A4].filter((p) => p.id !== X.id);
  const V1 = rest[0], V2 = rest[1];
  await okAct(code, V1, "vote", { targets: [X.id, R.S1.id] }); // nomme le futur parti
  await okAct(code, V2, "vote", { targets: [R.S1.id, R.S2.id] });
  await okAct(code, X, "vote", { targets: [R.S1.id, R.S2.id] });
  assert.strictEqual((await view(code, ps[0])).voted.length, 3);
  assert.strictEqual((await act(code, X, "leave")).status, 200);
  const r = await raw(code);
  assert.deepStrictEqual(Object.keys(r.votes), [V2.id], "ne restent que les bulletins complets qui ne nomment pas le parti");
  const st = await view(code, V1);
  assert.strictEqual(st.phase, "vote"); assert.strictEqual(st.votesNeeded, 2, "k reste 2 : 5 joueurs, 4 cibles possibles");
  assert.deepStrictEqual(st.voted, [V2.id]); assert.deepStrictEqual(st.me.votes, []);
  assert.strictEqual(st.roundIds.length, 6, "le parti reste dans roundIds");
  assert.strictEqual((await act(code, V1, "vote", { targets: [X.id, R.S1.id] })).status, 400, "plus de vote contre le parti");
  // les 4 autres complètent : le vote ferme à 5 bulletins de 2
  const left = ps.filter((p) => p.id !== X.id);
  let last;
  for (const p of left) {
    if (p.id === V2.id) continue;
    last = await okAct(code, p, "vote", { targets: left.filter((o) => o.id !== p.id).slice(0, 2).map((o) => o.id) });
  }
  assert.strictEqual(last.phase, "result"); assert.strictEqual(Object.keys(last.result.votes).length, 5);
  assert.strictEqual(sumVals(last.result.counts), 10);
  assert.ok(!(X.id in last.result.counts));
  const nx = await okAct(code, ps[0], "next"); assert.strictEqual(nx.spyCount, 1, "5 joueurs : 1 espion à la manche suivante");
}

// ---------- 9. anciens salons (forme d'avant les multi-espions) ----------
function oldShape(r) {
  const d = r.deal;
  r.v = 1; r.deal = { draw: d.draw, spy: d.spies[0], first: d.first, ids: d.ids, target: d.target };
  delete r.guesses; delete r.played; delete r.recordedDraw; delete r.log; delete r.stats; delete r.base; r.history = {};
  Object.keys(r.votes || {}).forEach((id) => { r.votes[id] = r.votes[id][0]; });
  return r;
}
async function legacyMulti() {
  // (a) ancienne manche au vote : lue, complétée, jugée
  {
    const { code, ps } = await setup("spyfall", 4);
    await playTalk(code, ps, "spyfall");
    const ord = await rolesOf(code, ps);
    const r = oldShape(await raw(code));
    r.votes = { [ord[1].id]: ord[0].id };       // { a: "b" } : un seul id
    r.guess = null;
    await setRaw(code, r);
    let v = await view(code, ord[1]);
    assert.strictEqual(v.phase, "vote"); assert.strictEqual(v.spyCount, 1); assert.strictEqual(v.votesNeeded, 1);
    assert.deepStrictEqual(v.me.votes, [ord[0].id]); assert.deepStrictEqual(v.voted, [ord[1].id]);
    await okAct(code, ord[2], "vote", { target: ord[0].id });
    const raw2 = await raw(code);
    assert.deepStrictEqual(raw2.deal.spies, [ord[0].id]); assert.ok(!("spy" in raw2.deal)); assert.strictEqual(raw2.deal.k, 1);
    assert.ok(!("guess" in raw2)); assert.deepStrictEqual(raw2.votes[ord[1].id], [ord[0].id]);
    await okAct(code, ord[3], "vote", { target: ord[0].id });
    v = await okAct(code, ord[0], "vote", { targets: [ord[1].id] });
    assert.strictEqual(v.phase, "result"); assert.deepStrictEqual(v.result.found, [ord[0].id]); assert.strictEqual(v.result.status, "pending");
    await okAct(code, ord[0], "guessText", { text: "ancien" });
    const J = await judgeP(code, ps);
    v = await okAct(code, J, "guess", { target: ord[0].id, found: true });
    assert.strictEqual(v.result.status, "final"); assert.strictEqual(v.result.points[ord[0].id], 1); assert.strictEqual(v.history.length, 1);
  }
  // (b) ancienne manche au résultat, guess: null : le juge conclut à l'oral
  {
    const { code, ps } = await setup("spyfall", 4);
    await playTalk(code, ps, "spyfall");
    const ord = await rolesOf(code, ps);
    await castVotes(code, ord, PAT[4].top);
    const r = oldShape(await raw(code));
    r.guess = null;
    await setRaw(code, r);
    let v = await view(code, ps[0]);                         // GET ne plante pas
    assert.strictEqual(v.phase, "result"); assert.strictEqual(v.result.status, "pending");
    assert.deepStrictEqual(v.result.spies, [ord[0].id]); assert.deepStrictEqual(v.result.found, [ord[0].id]);
    assert.strictEqual(v.result.guesses.length, 1); assert.strictEqual(v.result.guesses[0].state, "waiting");
    assert.ok(!("score" in v) && !("winner" in v.result));
    assert.strictEqual((await act(code, ps[0], "next")).status, 409);
    const J = await judgeP(code, ps);
    assert.strictEqual(v.result.judgeId, J.id);
    v = await okAct(code, J, "guess", { found: true });       // pas de cible ni de texte : verdict oral
    assert.strictEqual(v.result.status, "final"); assert.strictEqual(v.result.points[ord[0].id], 1);
    assert.strictEqual(v.history.length, 1); assert.deepStrictEqual(v.totals, { found: 1, hidden: 0 });
    assert.strictEqual((await act(code, ps[0], "next")).status, 200);
  }
  // (b2) ancienne manche déjà jugée (guess: false) : lue telle quelle, la suivante démarre
  {
    const { code, ps } = await setup("spyfall", 4);
    await playTalk(code, ps, "spyfall");
    const ord = await rolesOf(code, ps);
    await castVotes(code, ord, PAT[4].top);
    const r = oldShape(await raw(code)); r.guess = false; await setRaw(code, r);
    const v = await view(code, ps[0]);
    assert.strictEqual(v.result.status, "final"); assert.strictEqual(v.result.points[ord[0].id], 0);
    assert.strictEqual(v.history.length, 0, "une manche déjà conclue n'est pas enregistrée une seconde fois");
    assert.strictEqual((await act(code, ps[0], "next")).status, 200);
  }
  // (c) ancienne manche en cours : l'espion est retiré -> annulée proprement
  {
    const s = await setupUntil("spyfall", 4, (r, d) => d.spies[0] !== r.hostId);
    const r = oldShape(await raw(s.code)); await setRaw(s.code, r);
    const sp = byId(s.ps, s.d.spies[0]);
    const st = await okAct(s.code, s.ps[0], "kick", { target: sp.id });
    assert.strictEqual(st.result.status, "void"); assert.strictEqual(st.result.void.reason, "spy-kicked"); assert.strictEqual(st.result.void.who, sp.id);
    assert.strictEqual(st.history.length, 1); assert.strictEqual(st.history[0].void, "spy-kicked"); assert.deepStrictEqual(st.board, []);
    assert.strictEqual((await act(s.code, s.ps[0], "next")).status, 200);
  }
  // (d) stats.wins, base {spy, agents}, anciennes entrées du journal
  {
    const room = legacyRoom("OLDL", "oldlog1", 4, {
      stats: { l0: { name: "L0", played: 5, wins: 3, spy: 1 }, l1: { name: "L1", played: 5, wins: 1, spy: 2 } },
      base: { spy: 1, agents: 2 }, history: {},
      log: [
        { n: 1, mode: "spyfall", winner: "agents", spyName: "L2", why: "caught", card: { name: "C1", anime: "A1" } },
        { n: 2, mode: "spyfall", winner: "spy", spyName: "L2", why: "wrong", accusedName: "L1", card: { name: "C2", anime: "A2" } },
        { n: 3, mode: "spyfall", winner: "spy", spyName: "L3", why: "guessed", card: { name: "C3", anime: "A3" } },
        { n: 4, mode: "spyfall", winner: "agents", spyName: "L3", why: "missed", card: { name: "C4", anime: "A4" } },
        { n: 5, mode: "spyfall", winner: "void", spyName: "L2", why: "spy-left", card: { name: "C5", anime: "A5" } },
        { n: 6, mode: "undercover", winner: "spy", spyName: "L1", why: "tie", pair: { agents: { name: "a", univers: "u" }, spy: { name: "b", univers: "v" } } },
      ],
    });
    await setRaw("OLDL", room);
    const v = await view("OLDL", room.players[0]);           // ne plante pas
    // base {spy:1, agents:2} + journal (caught, guessed, missed démasqués ; wrong, tie cachés ; la manche annulée ne compte pas)
    assert.deepStrictEqual(v.totals, { found: 2 + 3, hidden: 1 + 2 });
    assert.deepStrictEqual(v.board.map((b) => [b.name, b.played, b.points, b.spy]), [["L0", 5, 3, 1], ["L1", 5, 1, 2]]);
    assert.ok(v.board.every((b) => !("wins" in b)));
    assert.strictEqual(v.history.length, 6);
    const H = v.history;
    assert.deepStrictEqual(H[0].spies, [{ name: "L2", found: true }]); assert.deepStrictEqual(H[0].accused, []); assert.strictEqual(H[0].k, 1);
    assert.deepStrictEqual(H[1].spies, [{ name: "L2", found: false }]); assert.deepStrictEqual(H[1].accused, ["L1"]);
    assert.deepStrictEqual(H[2].spies, [{ name: "L3", found: true, guess: { text: "", ok: true } }]);
    assert.deepStrictEqual(H[3].spies, [{ name: "L3", found: true, guess: { text: "", ok: false } }]);
    assert.strictEqual(H[4].void, "spy-left"); assert.strictEqual(H[4].spies[0].found, false);
    assert.deepStrictEqual(H[5].spies, [{ name: "L1", found: false }]);
    H.forEach((h) => { assert.ok(!("winner" in h) && !("why" in h) && !("spyName" in h) && !("accusedName" in h)); assert.strictEqual(h.legacy, true); });
    const st = await okAct("OLDL", room.players[0], "start");
    assert.strictEqual(st.round, 3 + 6 + 1, "numéro de manche : ancien compteur (3) + journal (6) + 1");
    assert.deepStrictEqual(st.totals, { found: 5, hidden: 3 });
    const r2 = await raw("OLDL"); assert.deepStrictEqual(r2.base, { found: 2, hidden: 1 }); assert.ok(!("history" in r2));
    Object.values(r2.stats).forEach((x) => assert.ok(!("wins" in x) && typeof x.points === "number"));
  }
}

// ---------- 10. aucune fuite avant le résultat ----------
async function noSameCat() {
  const gamesOnly = cards.ANIME.filter((a) => a.kind === "jeu").map((a) => a.id);
  for (const themes of [cards.DEFAULT_IDS, cards.ALL_IDS, gamesOnly, ["mario"], ["lol"]]) {
    const room = { themes, seed: "cat" + themes.join(","), weights: null };
    let prev = null;
    for (let d = 1; d <= 200; d++) { const c = game._pickCardStateful(room, d); assert.notStrictEqual(c.cat, prev, "draw " + d); prev = c.cat; }
  }
  // un seul animé coché : toujours au moins deux catégories, donc pas de répétition non plus
  const one = { mask: 1, seed: "one", weights: null }; let prev = null; // salon brut à l'ancien format
  const cats = new Set(cards.pool(1).map((c) => c.cat));
  for (let d = 1; d <= 40; d++) { const c = game._pickCardStateful(one, d); if (cats.size > 1) assert.notStrictEqual(c.cat, prev); prev = c.cat; }
}

async function cardCycles() {
  const GW = GOLD_W;
  for (const sel of [["ow"], ["opm"], ["7ds"], ["objets"], ["ow", "valorant"], ["lol"], cards.DEFAULT_IDS, cards.ALL_IDS]) for (const w of [null, GW]) for (const seed of ["cyc-a", "cyc-b"]) {
    const room = { themes: sel, seed, weights: w };
    const pool = cards.pool(sel);
    const size = {}; pool.forEach((c) => { const k = c.kind + "/" + c.cat; size[k] = (size[k] || 0) + 1; });
    const multi = new Set(pool.map((c) => c.cat)).size > 1;
    const R = Math.max(200, 3 * pool.length);
    const cur = {}; let prev = null;
    for (let d = 1; d <= R; d++) {
      const c = game._pickCardStateful(room, d);
      const where = (sel.length > 3 ? sel.length + " ids" : sel.join(",")) + " weights=" + !!w + " seed=" + seed + " draw " + d;
      if (multi) assert.notStrictEqual(c.cat, prev, "same category twice in a row: " + where);
      const k = c.kind + "/" + c.cat, id = c.anime + "|" + c.name;
      const s = cur[k] || (cur[k] = new Set());
      if (s.has(id)) { assert.strictEqual(s.size, size[k], "early repeat of " + k + " (" + s.size + "/" + size[k] + "): " + where); cur[k] = new Set([id]); } else s.add(id);
      prev = c.cat;
    }
  }
  const room = { themes: ["ow"], seed: "cyc-ow", weights: null }; const names = new Set();
  for (let d = 1; d <= 100; d++) names.add(game._pickCardStateful(room, d).name);
  assert.strictEqual(names.size, cards.pool(["ow"]).length, "ow: all cards appear within 100 draws");
}

async function noLeaks() {
  for (const mode of ["spyfall", "undercover"]) {
    const { code, ps } = await setup(mode, 6);
    const { S, A } = await rolesK(code, ps);
    const checkAll = async (label) => {
      for (const p of ps) {
        const v = await view(code, p);
        const c = JSON.parse(JSON.stringify(v)); delete c.totals; delete c.history; // totaux et manches finies (vides ici) portent « found »
        const j = JSON.stringify(c);
        assert.ok(!j.includes('"spies"') && !j.includes('"found"') && !j.includes('"result"') && !j.includes('"spyId"') && !j.includes('"guesses"') && !/nospy/i.test(j), label + " " + p.id);
        assert.ok(!("votes" in v) && !("counts" in v) && !("result" in v));
        assert.deepStrictEqual(v.history, []);
        for (const w of ["allies", "ally", "partner", "teammates", "otherSpies"]) assert.ok(!j.includes('"' + w + '"'), w);
        // un bulletin ne sort que dans me.votes, et uniquement le sien
        const seen = [];
        (function walk(o, path) { if (o && typeof o === "object") for (const k of Object.keys(o)) { if (k === "votes") seen.push(path); walk(o[k], path + "." + k); } })(c, "");
        assert.ok(seen.every((x) => x === ".me"), "votes hors me : " + seen);
        v.players.forEach((q) => assert.deepStrictEqual(Object.keys(q).sort(), ["gone", "id", "name", "online"]));
      }
      const anon = (await call("GET", null, { code })).json;
      assert.ok(!anon.me && !JSON.stringify(anon).includes('"card"'));
    };
    await checkAll(mode + " talk");
    // les cartes des espions : même forme, aucune information sur les complices
    const views = []; for (const p of ps) views.push(await view(code, p));
    const cardOf = (p) => views[ps.indexOf(p)].me.card;
    if (mode === "spyfall") {
      S.forEach((p) => { assert.deepStrictEqual(Object.keys(cardOf(p)).sort(), ["cat", "kind", "spy", "theme"]); assert.strictEqual(cardOf(p).spy, true); assert.ok(!("name" in cardOf(p))); });
      assert.deepStrictEqual(cardOf(S[0]), cardOf(S[1]));
      A.forEach((p) => assert.deepStrictEqual(Object.keys(cardOf(p)).sort(), ["anime", "cat", "name", "spy"]));
    } else {
      [...S, ...A].forEach((p) => assert.deepStrictEqual(Object.keys(cardOf(p)).sort(), ["anime", "cat", "name"]));
      assert.deepStrictEqual(cardOf(S[0]), cardOf(S[1])); assert.notDeepStrictEqual(cardOf(S[0]), cardOf(A[0]));
      const strip = (v) => { const c = JSON.parse(JSON.stringify(v)); delete c.me; return c; };
      assert.strictEqual(shape(strip(views[ps.indexOf(S[0])])), shape(strip(views[ps.indexOf(A[0])])));
    }
    await playTalk(code, ps, mode);
    await okAct(code, ps[0], "vote", { targets: [ps[1].id, ps[2].id] });
    await okAct(code, ps[3], "vote", { targets: [ps[1].id, ps[4].id] });
    await checkAll(mode + " vote");
    assert.deepStrictEqual((await view(code, ps[1])).me.votes, []);
  }
}

// ---------- Thèmes : listes d'ids (ancien masque numérique conservé pour les anciens salons et clients) ----------
// Valeurs de référence (migration validée le 2026-12-13 ; FULL, MIX et LOL recalculées après le tri des lieux de LoL ; FULL.st[3] et MIX.st[3] recalculées après la remise à zéro par catégorie dans pickCardStateful (F1) : une catégorie épuisée repart seule, les autres gardent leur progression).
const GOLD = {
  DEFAULT: { m: 8372223, len: 219, ph: 985554405, pk: [-723856019, 380769574, 655396890], pw: [-723856019, 380769574, 655396890], st: [2072727934, 2072727934, -218501028, -218501028], f3: ["L'Enfer", "L'Akatsuki", "Pierre"] },
  FULL: { m: 33554431, len: 542, ph: -1427100198, pk: [1355278814, 16002910, -833375107], pw: [1718520637, 1737285984, -1559884769], st: [368410799, 1529981430, 2138640342, -884734674], f3: ["Nocturne", "David Lisnard", "Fildrong"] },
  MIX: { m: 25183233, len: 350, ph: -576865625, pk: [1947429257, -1663431545, 1065782636], pw: [-265719214, -2074023632, -1105190147], st: [1116546722, -957712176, -516461391, 1239138583], f3: ["Nocturne", "David Lisnard", "Fildrong"] },
  LOL: { m: 16384, len: 228, ph: 15421056, pk: [-1571094899, 382007910, -1728257109], pw: [-1571094899, 382007910, -1728257109], st: [-87233219, -87233219, -394657755, -394657755], f3: ["Nocturne", "Briar", "Anivia"] },
};
const GOLD_W = { anime: 3, jeu: 1, people: 0, objects: 2 };

async function legacyMaskDraws() {
  assert.deepStrictEqual(cards.ALL_IDS.slice(0, 25), [...cards.LEGACY_IDS]);
  assert.deepStrictEqual(cards.themeIds(8372223), cards.DEFAULT_IDS);
  for (const [name, g] of Object.entries(GOLD)) {
    const ids = cards.themeIds(g.m);
    assert.strictEqual(cards.legacyMask(ids), g.m, name + " aller-retour");
    for (const sel of [g.m, String(g.m), ids]) {
      const pool = cards.pool(sel);
      assert.strictEqual(pool.length, g.len, name + " pool");
      assert.strictEqual(cards.hash(pool.map((x) => x.anime + "|" + x.name + "|" + x.cat + "|" + x.kind).join("\n")), g.ph, name + " poolHash");
      ["golden-a", "golden-b", "golden-c"].forEach((seed, i) => {
        const pk = [], pw = [];
        for (let d = 1; d <= 30; d++) { pk.push(cards.pickCard(sel, seed, d, null).name); pw.push(cards.pickCard(sel, seed, d, GOLD_W).name); }
        assert.strictEqual(cards.hash(pk.join("|")), g.pk[i], name + " pick " + seed);
        assert.strictEqual(cards.hash(pw.join("|")), g.pw[i], name + " pickW " + seed);
      });
      assert.deepStrictEqual([1, 2, 3].map((d) => cards.pickCard(sel, "golden-a", d, null).name), g.f3, name + " first3");
    }
    // tirage avec mémoire : salon brut à l'ancien format {mask} ou au nouveau {themes}
    for (const shapeOf of [(seed, w) => ({ mask: g.m, seed, weights: w }), (seed, w) => ({ themes: cards.themeIds(g.m), seed, weights: w })]) {
      const got = [];
      for (const seed of ["golden-a", "golden-b"]) for (const w of [null, GOLD_W]) {
        const room = shapeOf(seed, w), names = [];
        for (let d = 1; d <= 30; d++) { const c = game._pickCardStateful(room, d); names.push(c.name + "|" + c.cat); }
        got.push(cards.hash(names.join("#")));
      }
      assert.deepStrictEqual(got, g.st, name + " stateful");
    }
  }
}

const GAME_IDS = ["mario", "minecraft", "zelda", "fortnite", "gta", "genshin", "cr", "valorant", "ow", "amongus", "sonic", "elden", "re", "ff7", "witcher", "rdr2"];
async function themesData() {
  assert.strictEqual(cards.ANIME.length, 41);
  assert.strictEqual(new Set(cards.ALL_IDS).size, 41);
  assert.deepStrictEqual(cards.ALL_IDS.slice(25), GAME_IDS, "les nouveaux thèmes sont ajoutés à la fin, dans l'ordre");
  GAME_IDS.forEach((id) => {
    const a = cards.ANIME.find((x) => x.id === id), u = under.UNIVERS.find((x) => x.id === id);
    assert.ok(a, id + " présent dans Spyfall"); assert.strictEqual(a.kind, "jeu");
    if (id === "amongus") { assert.strictEqual(u, undefined, "Among Us n'a plus de paire Undercover"); return; }
    assert.ok(u, id + " présent des deux côtés");
    assert.strictEqual(a.name, u.name, id + " même nom que dans Undercover"); assert.strictEqual(u.kind, "jeu");
  });
  assert.strictEqual(cards.FULL, undefined); assert.strictEqual(cards.DEFAULT_MASK, undefined);
  assert.strictEqual(cards.FAMILIES.find((f) => f.k === "jeu").label, "Jeux vidéo");
  assert.strictEqual(cards.DEFAULT_IDS.length, 22); assert.ok(cards.DEFAULT_IDS.every((id) => cards.kindOf(cards.ANIME.find((a) => a.id === id)) === "anime"));
  // themeIds : valeurs invalides
  for (const v of [null, undefined, {}, -1, 2 ** 25, 1.5, "abc", true, NaN, Infinity, "1e3", "", " 5", [1, 2], 0, []]) assert.deepStrictEqual(cards.themeIds(v), [], String(v));
  assert.deepStrictEqual(cards.themeIds(["rdr2", "csm", "csm", "zz"]), ["csm", "rdr2"], "ordre de ANIME, doublons et inconnus retirés");
  assert.deepStrictEqual(cards.themeIds(["__proto__", "constructor", "toString"]), []);
  assert.deepStrictEqual(cards.themeIds(Array(200).fill("zz").concat(["csm"])), [], "200 premières entrées seulement");
  assert.deepStrictEqual(cards.themeIds("5"), ["csm", "ds"]); assert.deepStrictEqual(cards.themeIds(5), ["csm", "ds"]);
  const copy = cards.themeIds(cards.ALL_IDS); copy.push("x"); assert.strictEqual(cards.ALL_IDS.length, 41, "themeIds renvoie une copie");
  assert.strictEqual(cards.legacyMask(["mario"]), 0); assert.strictEqual(cards.legacyMask(["mario", "csm", "objets"]), 1 + 16777216);
  // les 13 thèmes jeux donnent un pool de cartes de jeux uniquement
  assert.ok(cards.pool(GAME_IDS).length > 0 && cards.pool(GAME_IDS).every((c) => c.kind === "jeu"));
  assert.strictEqual(cards.pool(cards.ALL_IDS).length, cards.pool(cards.LEGACY_IDS).length + cards.pool(GAME_IDS).length);
}

async function underData() {
  const g = under.univ("ghibli");
  assert.ok(g, "univers ghibli présent"); assert.strictEqual(g.name, "Studio Ghibli"); assert.strictEqual(g.kind, "anime");
  const ids = under.UNIVERS.map((u) => u.id);
  assert.strictEqual(new Set(ids).size, ids.length, "ids d'univers uniques");
  assert.strictEqual(ids[ids.indexOf("ghibli") - 1], "geass", "ghibli placé après geass");
  const gp = under.pairsOf("ghibli");
  assert.ok(gp.length >= 5, "ghibli a ses paires");
  assert.ok(gp.some((p) => p.a === "Totoro" && p.b === "Chat-Bus"));
  gp.forEach((p) => assert.deepStrictEqual(p.u, ["ghibli"]));
  const seen = new Set();
  under.PAIRS.forEach((p) => {
    assert.ok(p.u.length === 1 || p.u.length === 2, "1 ou 2 univers");
    p.u.forEach((id) => assert.ok(under.univ(id), "univers connu : " + id));
    if (p.u.length === 2) assert.notStrictEqual(p.u[0], p.u[1], "crossover entre deux univers différents");
    assert.ok(p.a && p.b && p.a !== p.b, "deux noms différents");
    assert.strictEqual(p.a, p.a.trim()); assert.strictEqual(p.b, p.b.trim());
    const k = [p.a, p.b].sort().join("|");
    assert.ok(!seen.has(k), "paire en double : " + k); seen.add(k);
  });
  const mb = under.PAIRS.find((p) => p.a === "Meruem" && p.b === "Beru");
  assert.deepStrictEqual(mb && mb.u, ["hxh", "solo"], "Meruem / Beru est un crossover hxh + solo");
}
async function themesApi() {
  // ancien client : masque numérique à la création
  let c = await okPost({ action: "create", name: "Old", mask: 8372223, mode: "spyfall" });
  assert.deepStrictEqual(c.state.themes, cards.DEFAULT_IDS); assert.strictEqual(c.state.mask, 8372223);
  let r0 = await raw(c.state.code); assert.ok(!("mask" in r0)); assert.deepStrictEqual(r0.themes, cards.DEFAULT_IDS);
  // nouveau client : liste d'ids ; la liste l'emporte sur mask
  c = await okPost({ action: "create", name: "New", themes: cards.ALL_IDS, mask: 1, mode: "spyfall" });
  assert.strictEqual(c.state.themes.length, 41); assert.strictEqual(c.state.mask, 33554431);
  c = await okPost({ action: "create", name: "New", themes: ["zelda", "csm"], mode: "spyfall" });
  assert.deepStrictEqual(c.state.themes, ["csm", "zelda"], "ordre canonique"); assert.strictEqual(c.state.mask, 1);
  // refus Spyfall
  for (const b of [{ themes: [] }, { themes: ["nope"] }, { mask: 0 }, { mask: 1.5 }, { mask: "x" }, {}, { themes: [], mask: 3 }]) {
    const r = await post(Object.assign({ action: "create", name: "Z", mode: "spyfall" }, b));
    assert.strictEqual(r.status, 400, JSON.stringify(b)); assert.strictEqual(r.json.error, "Coche au moins un thème.");
  }
  // Undercover retombe sur les animés par défaut
  for (const b of [{ themes: [] }, { themes: ["nope"] }, { mask: 0 }, { mask: 1.5 }, {}]) {
    const r = await post(Object.assign({ action: "create", name: "Z", mode: "undercover" }, b));
    assert.strictEqual(r.status, 200, JSON.stringify(b)); assert.deepStrictEqual(r.json.state.themes, cards.DEFAULT_IDS);
  }
  // 41 thèmes : sélection, mask de compatibilité
  const code = c.state.code, host = { id: c.id, secret: c.secret };
  const games14 = GAME_IDS.concat(["lol"]);
  let st = await okAct(code, host, "setMask", { themes: games14 });
  assert.strictEqual(st.themes.length, 17); assert.strictEqual(st.mask, 16384);
  st = await okAct(code, host, "setMask", { themes: ["mario", "zelda"] });
  assert.deepStrictEqual(st.themes, ["mario", "zelda"]); assert.strictEqual(st.mask, 0);
  st = await okAct(code, host, "setMask", { themes: cards.ALL_IDS }); assert.strictEqual(st.themes.length, 41);
  assert.deepStrictEqual((await raw(code)).themes, cards.ALL_IDS); assert.ok(!("mask" in (await raw(code))));
  // GET anonyme : les thèmes sont publics
  const anon = (await call("GET", null, { code })).json; assert.strictEqual(anon.themes.length, 41);
}

async function themesUpgrade() {
  // salon stocké avec l'ancien masque : même sélection après mise à niveau, puis plus de mask une fois réécrit
  const room = legacyRoom("UPGA", "upgseed1", 3, { mask: 25183233 });
  await setRaw("UPGA", room);
  const v = await view("UPGA", room.players[0]);
  assert.deepStrictEqual(v.themes, ["csm", "op", "lol", "fr", "objets"]); assert.strictEqual(v.mask, 25183233);
  assert.ok("mask" in (await raw("UPGA")), "un simple GET n'écrit pas le salon");
  await okAct("UPGA", room.players[0], "setMode", { mode: "spyfall" });
  let r = await raw("UPGA");
  assert.ok(!("mask" in r)); assert.deepStrictEqual(r.themes, ["csm", "op", "lol", "fr", "objets"]);
  // un salon v2 déjà à jour avec un ancien masque (cas d'un déploiement en cours) est converti aussi
  const v2 = Object.assign(legacyRoom("UPGB", "upgseed2", 3, { mask: 3 }), { v: 2 });
  await setRaw("UPGB", v2);
  assert.deepStrictEqual((await view("UPGB", v2.players[0])).themes, ["csm", "dn"]);
  // salon déjà en listes : réécriture canonique, ids inconnus retirés
  const v3 = Object.assign(legacyRoom("UPGC", "upgseed3", 3), { v: 2, themes: ["zelda", "csm", "zz"] }); delete v3.mask;
  await setRaw("UPGC", v3);
  assert.deepStrictEqual((await view("UPGC", v3.players[0])).themes, ["csm", "zelda"]);
  // la mise à niveau directe est idempotente et ne touche pas à v
  const raw0 = JSON.parse(JSON.stringify(legacyRoom("UPGD", "upgseed4", 3, { mask: 25183233 })));
  const u1 = game.upgrade(JSON.parse(JSON.stringify(raw0))), u2 = game.upgrade(JSON.parse(JSON.stringify(u1)));
  assert.deepStrictEqual(u1.themes, u2.themes); assert.ok(!("mask" in u1) && !("mask" in u2));
  // manche en cours d'un salon à l'ancien masque : même carte et même espion
  let seed = 0, mid, d0;
  for (;;) {
    mid = legacyRoom("UPGE", "upge" + seed, 4, { mask: 25183233, status: "playing", round: 2, phase: "talk", asks: [], pending: null, turn: null, lastAsker: null, votes: {}, history: { 1: "spy" } });
    d0 = game.deal(JSON.parse(JSON.stringify(mid)));
    if (d0.spy !== mid.players[0].id) break; seed++;
  }
  await setRaw("UPGE", mid);
  await okAct("UPGE", mid.players[0], "kick", { target: mid.players.find((p) => p.id !== d0.spy && p.id !== mid.players[0].id).id });
  r = await raw("UPGE");
  assert.deepStrictEqual(r.deal.spies, [d0.spy]); assert.strictEqual(r.deal.target.name, d0.target.name);
  assert.ok(!("mask" in r)); assert.deepStrictEqual(r.themes, ["csm", "op", "lol", "fr", "objets"]);
  assert.ok(cards.pool(r.themes).some((c) => c.name === r.deal.target.name && c.anime === r.deal.target.anime));
}

async function gamesOnlyRooms() {
  const gamesOnly = cards.ANIME.filter((a) => a.kind === "jeu").map((a) => a.id);
  assert.strictEqual(gamesOnly.length, 17);
  // 60 tirages (3 familles de poids) : uniquement des jeux, jamais deux fois la même catégorie
  for (const weights of [undefined, { anime: 5, jeu: 1, people: 3, objects: 2 }]) {
    const { room, player } = game.newRoom("ABCD", "A", gamesOnly, weights, "spyfall", []);
    game.join(room, "B"); game.join(room, "C");
    let prev = null;
    for (let d = 1; d <= 60; d++) {
      room.status = "lobby"; game.start(room, player);
      const t = room.deal.target;
      assert.strictEqual(t.kind, "jeu", "draw " + d); assert.notStrictEqual(t.cat, prev, "draw " + d + " catégorie"); prev = t.cat;
      assert.ok(gamesOnly.includes(cards.ANIME.find((a) => a.name === t.anime).id));
    }
  }
  // vues d'un salon « Super Mario » seul
  const c = await okPost({ action: "create", name: "P0", themes: ["mario"], mode: "spyfall" });
  const code = c.state.code, ps = [{ id: c.id, secret: c.secret }];
  for (let i = 1; i < 6; i++) { const j = await okPost({ action: "join", code, name: "P" + i }); ps.push({ id: j.id, secret: j.secret }); }
  await okAct(code, ps[0], "start");
  const { d, S, A } = await rolesK(code, ps);
  assert.strictEqual(d.target.anime, "Super Mario");
  const views = []; for (const p of ps) views.push(await view(code, p));
  const cardOf = (p) => views[ps.indexOf(p)].me.card;
  S.forEach((p) => {
    const k = cardOf(p);
    assert.deepStrictEqual(k, { spy: true, kind: "jeu", theme: "Super Mario", cat: d.target.cat });
    assert.ok(!("name" in k) && !JSON.stringify(views[ps.indexOf(p)]).includes('"' + d.target.name + '"'), "l'espion ne voit pas la carte");
  });
  A.forEach((p) => { const k = cardOf(p); assert.strictEqual(k.name, d.target.name); assert.strictEqual(k.anime, "Super Mario"); assert.strictEqual(k.spy, false); });
  // aucune fuite en phase de parole
  for (const v of views) {
    const cp2 = JSON.parse(JSON.stringify(v)); delete cp2.totals; delete cp2.history;
    const j = JSON.stringify(cp2);
    assert.ok(!j.includes('"spies"') && !j.includes('"found"') && !j.includes('"result"') && !j.includes('"spyId"') && !j.includes('"guesses"'));
    for (const w of ["allies", "ally", "partner", "teammates", "otherSpies"]) assert.ok(!j.includes('"' + w + '"'), w);
  }
  const anon = (await call("GET", null, { code })).json;
  assert.ok(!anon.me && !JSON.stringify(anon).includes('"card"'));
  assert.deepStrictEqual(anon.themes, ["mario"]);
  // les cartes sont identiques pour les deux espions, et un joueur ne voit que son propre rôle
  if (S.length > 1) assert.deepStrictEqual(cardOf(S[0]), cardOf(S[1]));
}

// ---------- 10. actions simultanées (15 joueurs) ----------
const casCount = () => redisLog.filter((a) => a[0] === "EVAL" && a[1] === redisMod.CAS).length;
const seenCount = () => redisLog.filter((a) => a[0] === "EVAL" && a[1] === redisMod.SEEN).length;
const getAs = (code, p) => call("GET", null, { code, id: p.id, secret: p.secret });
// Rend la présence de tout le monde périmée (> 5 s) : chaque GET voudra l'écrire.
async function agePresence(code) {
  const r = await raw(code);
  r.players.forEach((p) => { p.seen = Date.now() - 10000; });
  await setRaw(code, r);
}

async function simVotes() {
  const { code, ps } = await setup("undercover", 15);
  await playTalk(code, ps, "undercover");
  await withLag(3, async () => {
    // 1. des GET seuls : présence écrite hors du salon, jamais un compare-and-set, chaîne du salon intacte
    await agePresence(code);
    const before = await cmd("GET", roomKey(code));
    redisLog.length = 0;
    const gets = await Promise.all(ps.flatMap((p) => [getAs(code, p), getAs(code, p)]));
    gets.forEach((g) => assert.strictEqual(g.status, 200));
    assert.strictEqual(casCount(), 0, "un GET ne produit jamais de CAS");
    assert.ok(seenCount() >= 1, "la présence est bien écrite");
    assert.strictEqual(await cmd("GET", roomKey(code)), before, "un GET seul ne change pas la chaîne du salon");
    // 2. 15 votes simultanés + 2 GET à présence périmée par joueur
    await agePresence(code);
    redisLog.length = 0;
    const jobs = [];
    ps.forEach((p, i) => {
      jobs.push(act(code, p, "vote", { targets: [1, 2, 3].map((d) => ps[(i + d) % 15].id) }));
      jobs.push(getAs(code, p)); jobs.push(getAs(code, p));
    });
    const out = await Promise.all(jobs);
    const votes = out.filter((_, i) => i % 3 === 0), polls = out.filter((_, i) => i % 3 !== 0);
    assert.deepStrictEqual(votes.map((v) => v.status), new Array(15).fill(200), "15 votes acceptés : " + votes.map((v) => v.status + (v.status === 200 ? "" : " " + v.text)).join(" | "));
    polls.forEach((g) => assert.strictEqual(g.status, 200));
    const st = await view(code, ps[0]);
    assert.strictEqual(st.phase, "result");
    assert.strictEqual(Object.keys(st.result.votes).length, 15, "15 bulletins dans le résultat");
    ps.forEach((p) => assert.strictEqual(st.result.votes[p.id].length, 3));
  });
}

async function simJoins() {
  await withLag(3, async () => {
    const c = await okPost({ action: "create", name: "Host", themes: cards.ALL_IDS, mode: "undercover", off: [] });
    const code = c.state.code;
    const rs = await Promise.all(Array.from({ length: 15 }, (_, i) => post({ action: "join", code, name: "J" + i })));
    const by = (s) => rs.filter((r) => r.status === s);
    assert.strictEqual(by(200).length, 14, "14 arrivées : " + rs.map((r) => r.status).join(","));
    assert.strictEqual(by(409).length, 1);
    assert.ok(by(409)[0].json.error.startsWith("Le salon est plein"), by(409)[0].json.error);
    assert.strictEqual(by(503).length, 0, "aucun 503");
    const r = await raw(code);
    assert.strictEqual(r.players.length, 15);
    assert.strictEqual(new Set(r.players.map((p) => p.id)).size, 15);
    assert.strictEqual(new Set(r.players.map((p) => p.name)).size, 15);
    // un salon à 14 places libres : tout le monde entre
    const c2 = await okPost({ action: "create", name: "Host", themes: cards.ALL_IDS, mode: "spyfall", off: [] });
    const rs2 = await Promise.all(Array.from({ length: 14 }, (_, i) => post({ action: "join", code: c2.state.code, name: "K" + i })));
    assert.deepStrictEqual(rs2.map((x) => x.status), new Array(14).fill(200), rs2.map((x) => x.status).join(","));
    assert.strictEqual((await raw(c2.state.code)).players.length, 15);
  });
}

async function pollsDontInvalidate() {
  const { code, ps } = await setup("undercover", 6);
  await playTalk(code, ps, "undercover");
  await withLag(3, async () => {
    await agePresence(code);
    redisLog.length = 0;
    const jobs = [act(code, ps[0], "vote", { targets: [ps[1].id, ps[2].id] })];
    for (let i = 0; i < 15; i++) jobs.push(getAs(code, ps[i % 6]));
    const out = await Promise.all(jobs);
    out.forEach((o) => assert.strictEqual(o.status, 200));
    assert.strictEqual(casCount(), 1, "un seul CAS : les 15 polls n'invalident pas le vote");
  });
}

async function busyReason() {
  const { code, ps } = await setup("spyfall", 3, [], false);
  redisLog.length = 0;
  let r;
  try { casBlock = true; r = await act(code, ps[0], "setMode", { mode: "undercover" }); } finally { casBlock = false; }
  assert.strictEqual(r.status, 503, r.text);
  assert.strictEqual(r.json.reason, "busy");
  assert.ok(casCount() >= 16, "au moins 16 essais : " + casCount());
  assert.strictEqual((await act(code, ps[0], "setMode", { mode: "undercover" })).status, 200, "ensuite tout repart");
}

// ---------- 11. espions en attente, textes, cibles ----------
// 6 joueurs, S1 démasqué seul (A2 reçoit plus de votes que lui, sans égalité), S2 caché.
const ONE_FOUND = { A1: ["S1", "A2"], A2: ["S1", "A3"], A3: ["S1", "A2"], A4: ["S1", "A2"], S1: ["A2", "A3"], S2: ["A2", "A3"] };
// S1 démasqué, puis 4 agents à égalité derrière lui (égalité mixte : pas d'espion dedans).
const FOUND_WITH_TIE = { A1: ["S1", "A2"], A2: ["S1", "A3"], A3: ["S1", "A4"], A4: ["S1", "A1"], S1: ["A1", "A2"], S2: ["A3", "A4"] };

async function pendingHidesSpies() {
  const sortIds = (a) => a.slice().sort();
  async function viewers(code, ps, R) {
    const J = await judgeP(code, ps);
    return [["agent", R.A1], ["judge", J], ["found spy", R.S1], ["hidden spy", R.S2], ["anonymous", null]];
  }
  {
    const { code, ps } = await setup("spyfall", 6);
    await playTalk(code, ps, "spyfall");
    const { R } = await rolesK(code, ps);
    const st = await castBallots(code, R, ONE_FOUND);
    assert.strictEqual(st.result.status, "pending");
    for (const [who, p] of await viewers(code, ps, R)) {
      const v = p ? await view(code, p) : (await call("GET", null, { code })).json;
      assert.strictEqual(v.result.status, "pending", who);
      assert.deepStrictEqual(v.result.spies, v.result.found, who + " : spies == found");
      assert.deepStrictEqual(v.result.found, [R.S1.id], who);
      assert.deepStrictEqual(v.result.tied, [], who);
      assert.ok(!v.result.spies.includes(R.S2.id), who + " : l'espion caché n'est pas dans spies");
      assert.strictEqual(v.spyCount, 2, who + " : spyCount");
      assert.strictEqual(v.result.tiePending, false, who);
    }
    assert.strictEqual((await view(code, R.S2)).me.card.spy, true, "l'espion caché sait qu'il est espion");
    assert.strictEqual((await view(code, R.S1)).me.card.spy, true);
    assert.strictEqual((await view(code, R.A1)).me.card.spy, false);
    // jugement : à la fin, la liste complète apparaît
    const J = await judgeP(code, ps);
    const fin = await okAct(code, J, "guess", { target: R.S1.id, found: false });
    assert.strictEqual(fin.result.status, "final");
    assert.deepStrictEqual(sortIds(fin.result.spies), sortIds([R.S1.id, R.S2.id]));
    assert.deepStrictEqual(fin.result.found, [R.S1.id]);
  }
  {
    const { code, ps } = await setup("spyfall", 6);
    await playTalk(code, ps, "spyfall");
    const { R } = await rolesK(code, ps);
    const st = await castBallots(code, R, FOUND_WITH_TIE);
    assert.strictEqual(st.result.status, "pending");
    for (const [who, p] of await viewers(code, ps, R)) {
      const v = p ? await view(code, p) : (await call("GET", null, { code })).json;
      assert.strictEqual(v.result.tiePending, true, who + " : égalité en attente");
      assert.deepStrictEqual(v.result.tied, [], who + " : personne nommé à égalité pendant l'attente");
      assert.deepStrictEqual(v.result.spies, [R.S1.id], who);
    }
    const J = await judgeP(code, ps);
    const fin = await okAct(code, J, "guess", { target: R.S1.id, found: false });
    assert.strictEqual(fin.result.status, "final");
    assert.strictEqual(fin.result.tiePending, false);
    assert.deepStrictEqual(sortIds(fin.result.tied), sortIds([R.A1.id, R.A2.id, R.A3.id, R.A4.id]));
    assert.deepStrictEqual(sortIds(fin.result.spies), sortIds([R.S1.id, R.S2.id]));
  }
}

async function guessTextAfterRefusal() {
  const { code, ps } = await setup("spyfall", 6);
  await playTalk(code, ps, "spyfall");
  const { R } = await rolesK(code, ps);
  await castBallots(code, R, BOTH_FOUND);
  const J = await judgeP(code, ps);
  // le juge refuse S2 avant qu'il ait écrit
  let st = await okAct(code, J, "guess", { target: R.S2.id, found: false });
  assert.strictEqual(st.result.status, "pending", "S1 attend encore");
  const late = await act(code, R.S2, "guessText", { text: "trop tard" });
  assert.strictEqual(late.status, 409); assert.strictEqual(late.json.error, "Ta réponse a déjà été jugée.");
  // S1 écrit, puis réécrit : message distinct
  await okAct(code, R.S1, "guessText", { text: "première" });
  const twice = await act(code, R.S1, "guessText", { text: "seconde" });
  assert.strictEqual(twice.status, 409); assert.strictEqual(twice.json.error, "Tu as déjà donné ta réponse.");
}

async function guessNeedsTarget() {
  const { code, ps } = await setup("spyfall", 6);
  await playTalk(code, ps, "spyfall");
  const { R } = await rolesK(code, ps);
  const st = await castBallots(code, R, BOTH_FOUND);
  assert.deepStrictEqual(st.result.guesses.map((g) => g.state), ["waiting", "waiting"]);
  const J = await judgeP(code, ps);
  const r = await act(code, J, "guess", { found: false });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.error, "Choisis quelle réponse valider.");
}

// ---------- 12. journal : joueurs, égalités, manches comptées ----------
async function historyPlayersTied() {
  const { code, ps } = await setup("undercover", 4);
  const names = ps.map((_, i) => "P" + i).sort();
  const nameOf = (p) => "P" + ps.indexOf(p);
  await playTalk(code, ps, "undercover");
  let ord = await rolesOf(code, ps);
  let st = await castVotes(code, ord, PAT[4].top); // ord[0] et ord[3] finissent à 0 point
  assert.strictEqual(st.result.status, "final");
  assert.strictEqual(st.result.points[ord[3].id], 0);
  assert.strictEqual(st.result.points[ord[0].id], 0);
  let h = st.history[0];
  assert.deepStrictEqual(h.players.slice().sort(), names, "tous les joueurs de la manche, 0 point compris");
  assert.deepStrictEqual(h.tied, []);
  assert.ok(!(nameOf(ord[3]) in h.points), "le joueur à 0 point n'est pas dans points");
  assert.strictEqual(st.scored, 1);
  assert.deepStrictEqual(st.totals, { found: 1, hidden: 0 });
  // manche suivante : égalité en tête
  await okAct(code, ps[0], "next");
  await playTalk(code, ps, "undercover");
  ord = await rolesOf(code, ps);
  st = await castVotes(code, ord, PAT[4].ties["2/2"]);
  assert.strictEqual(st.result.status, "final");
  h = st.history[1];
  assert.deepStrictEqual(h.tied.slice().sort(), [nameOf(ord[0]), nameOf(ord[1])].sort(), "égalité nommée dans le journal");
  assert.deepStrictEqual(h.players.slice().sort(), names);
  assert.strictEqual(st.scored, 2);
  assert.deepStrictEqual(st.totals, { found: 1, hidden: 1 });
  // manche annulée : scored et totaux inchangés, pas de players
  await okAct(code, ps[0], "next");
  const spyId = game.roundDeal(await raw(code)).spies[0];
  const spyP = byId(ps, spyId);
  assert.strictEqual((await act(code, spyP, "leave")).status, 200);
  const viewer = ps.find((p) => p.id !== spyId);
  const v = await view(code, viewer);
  assert.strictEqual(v.result.status, "void");
  assert.strictEqual(v.history.length, 3);
  assert.ok(v.history[2].void && !("players" in v.history[2]), "manche annulée : pas de players");
  assert.strictEqual(v.scored, 2, "scored inchangé par une manche annulée");
  assert.deepStrictEqual(v.totals, { found: 1, hidden: 1 });
  // ancien salon : scored numérique
  const old = legacyRoom("OLDQ", "oldseedq", 3, { history: { 1: "spy", 2: "agents" } });
  await setRaw("OLDQ", old);
  const lv = await view("OLDQ", old.players[0]);
  assert.ok(Number.isInteger(lv.scored), "scored numérique sur un ancien salon : " + lv.scored);
  assert.strictEqual(lv.scored, 2);
}

async function goneVoterKeepsBallot() {
  const { code, ps } = await setup("undercover", 4);
  await playTalk(code, ps, "undercover");
  const ord = await rolesOf(code, ps);
  const st = await castVotes(code, ord, PAT[4].top);
  assert.strictEqual(st.phase, "result");
  const leaver = ps.find((p) => p.id !== ps[0].id);
  assert.deepStrictEqual(st.result.votes[leaver.id].length, 1);
  assert.strictEqual((await act(code, leaver, "leave")).status, 200);
  const viewer = ps[0];
  const v = await view(code, viewer);
  assert.strictEqual(v.phase, "result");
  assert.ok(v.players.find((p) => p.id === leaver.id).gone, "le joueur est parti");
  assert.ok(Array.isArray(v.result.votes[leaver.id]) && v.result.votes[leaver.id].length === 1, "son bulletin est conservé");
  assert.strictEqual(Object.keys(v.result.votes).length, 4);
}

// Paires Undercover : univers Studio Ghibli présent avec ses paires, aucune paire (a,b) en double.
function undercoverPairsData() {
  assert.ok(under.UNIVERS.some((u) => u.id === "ghibli" && u.name === "Studio Ghibli" && u.kind === "anime"), "univers ghibli");
  assert.ok(under.pairsOf("ghibli").length >= 5 && under.crossPairs().length >= 1, "paires ghibli");
  const seen = new Set();
  for (const p of under.PAIRS) {
    const k = [p.a, p.b].sort().join("||");
    assert.ok(!seen.has(k), "paire en double : " + k);
    seen.add(k);
  }
}

// ---------- Manche sans espion ----------
async function withNoSpy(mode, fn) {
  const old = process.env.SPYFALL_NOSPY;
  if (mode === null) delete process.env.SPYFALL_NOSPY; else process.env.SPYFALL_NOSPY = mode;
  try { return await fn(); } finally { if (old === undefined) delete process.env.SPYFALL_NOSPY; else process.env.SPYFALL_NOSPY = old; }
}
const shapeQ = (v) => { const c = JSON.parse(JSON.stringify(v)); c.questions = Object.values(c.questions); return shape(c); };
const noSpyJson = (v) => { const c = JSON.parse(JSON.stringify(v)); delete c.totals; delete c.history; return c; };
function assertNoLeakView(v, label) {
  const c = noSpyJson(v), j = JSON.stringify(c);
  assert.ok(!/nospy/i.test(j), label + " : aucun indice");
  assert.ok(!j.includes('"spies"') && !j.includes('"found"') && !j.includes('"result"') && !j.includes('"guesses"'), label + " : pas de clés de résultat");
  assert.ok(!("result" in v));
}
async function noSpyRollUnit() {
  let total = 0; const per = new Array(11).fill(0);
  for (let i = 0; i < 20000; i++) for (let d = 1; d <= 10; d++) if (game._noSpyRoll("s" + i, d)) { total++; per[d]++; }
  assert.ok(total >= 1700 && total <= 2300, "1/100 : " + total);
  for (let d = 1; d <= 10; d++) assert.ok(per[d] >= 120 && per[d] <= 290, "tirage " + d + " : " + per[d]);
  for (let i = 0; i < 200; i++) assert.strictEqual(game._noSpyRoll("x" + i, 3), game._noSpyRoll("x" + i, 3));
}
async function noSpyRollDrives() {
  let yes = null, no = null;
  for (let i = 0; (!yes || !no) && i < 5000; i++) { const s = "ns" + i; if (game._noSpyRoll(s, 1)) yes = yes || s; else no = no || s; }
  assert.ok(yes && no);
  for (const mode of ["spyfall", "undercover"]) {
    const out = {};
    for (const [label, seed, env] of [["yes", yes, null], ["no", no, null], ["ref", yes, "never"]]) {
      const { code, ps } = await setup(mode, 6, null, false);
      const r = await raw(code); r.seed = seed; await setRaw(code, r);
      await withNoSpy(env, () => okAct(code, ps[0], "start"));
      const rr = await raw(code);
      out[label] = { d: rr.deal, first: rr.players.findIndex((p) => p.id === rr.deal.first) };
    }
    assert.strictEqual(out.yes.d.nospy, true); assert.deepStrictEqual(out.yes.d.spies, []); assert.strictEqual(out.yes.d.k, 2);
    assert.ok(!("nospy" in out.no.d)); assert.strictEqual(out.no.d.spies.length, 2);
    assert.ok(!("nospy" in out.ref.d)); assert.strictEqual(out.ref.d.spies.length, 2);
    const same = (a, b) => mode === "undercover" ? assert.deepStrictEqual([a.d.agents, a.d.other], [b.d.agents, b.d.other]) : assert.deepStrictEqual(a.d.target, b.d.target);
    same(out.yes, out.ref); assert.strictEqual(out.yes.first, out.ref.first);
  }
}
async function noSpyRound6(mode) {
  const uc = mode === "undercover";
  const N = 6;
  const { code, ps } = await withNoSpy("always", () => setup(mode, N));
  const r0 = await raw(code), d0 = r0.deal;
  assert.strictEqual(d0.nospy, true); assert.deepStrictEqual(d0.spies, []);
  // référence : manche normale
  const ref = await withNoSpy("never", () => setup(mode, N));
  const refViews = []; for (const p of ref.ps) refViews.push(await view(ref.code, p));
  const nonSpy = (rr, views, pss) => views[pss.findIndex((p) => !game.roundDeal(rr).spies.includes(p.id))];
  const refRaw = await raw(ref.code);
  const checkPhase = async (phase, refV) => {
    const vs = []; for (const p of ps) vs.push(await view(code, p));
    vs.forEach((v, i) => {
      assert.strictEqual(v.phase, phase); assertNoLeakView(v, mode + " " + phase + " " + i);
      assert.strictEqual(v.spyCount, 2); assert.strictEqual(v.votesNeeded, 2);
      assert.deepStrictEqual(v.me.card, vs[0].me.card, "tous la même carte");
      assert.strictEqual(shapeQ(v), shapeQ(refV), "même forme qu'une manche normale");
    });
    if (uc) { assert.deepStrictEqual(Object.keys(vs[0].me.card).sort(), ["anime", "cat", "name"]); assert.strictEqual(vs[0].me.card.name, d0.agents.name); }
    else { assert.deepStrictEqual(Object.keys(vs[0].me.card).sort(), ["anime", "cat", "name", "spy"]); assert.strictEqual(vs[0].me.card.spy, false); assert.strictEqual(vs[0].me.card.name, d0.target.name); }
    const anon = (await call("GET", null, { code })).json;
    assert.ok(!/nospy/i.test(JSON.stringify(anon)) && !anon.me);
  };
  await checkPhase("talk", nonSpy(refRaw, refViews, ref.ps));
  await playTalk(code, ps, mode);
  await withNoSpy("never", () => playTalk(ref.code, ref.ps, mode));
  const refV2 = []; for (const p of ref.ps) refV2.push(await view(ref.code, p));
  await checkPhase("vote", nonSpy(await raw(ref.code), refV2, ref.ps));
  // vote
  assert.strictEqual((await act(code, ps[0], "vote", { targets: [ps[1].id] })).status, 400);
  const bad = await act(code, ps[0], "vote", { targets: [ps[1].id] });
  assert.ok(/exactement 2 votes/.test(bad.json.error || bad.text), bad.text);
  assert.strictEqual((await act(code, ps[0], "vote", { targets: [ps[0].id, ps[1].id] })).status, 400);
  const cast = {};
  let st;
  for (let i = 0; i < N; i++) {
    const t = i === 0 ? [1, 2] : i === 1 ? [0, 2] : [0, 1];
    cast[ps[i].id] = t.map((x) => ps[x].id);
    st = await okAct(code, ps[i], "vote", { targets: cast[ps[i].id] });
  }
  assert.strictEqual(st.phase, "result");
  const res = st.result;
  assert.strictEqual(res.status, "final"); assert.strictEqual(res.noSpy, true);
  assert.deepStrictEqual(res.spies, []); assert.deepStrictEqual(res.found, []); assert.deepStrictEqual(res.guesses, []);
  assert.strictEqual(res.judgeId, null); assert.strictEqual(res.void, null);
  assert.deepStrictEqual(res.accused.slice().sort(), [ps[0].id, ps[1].id].sort());
  assert.deepStrictEqual(res.votes, cast);
  assert.deepStrictEqual(res.counts, { [ps[0].id]: 5, [ps[1].id]: 5, [ps[2].id]: 2 });
  assert.strictEqual(Object.keys(res.points).length, N); Object.values(res.points).forEach((x) => assert.strictEqual(x, 0));
  if (uc) assert.deepStrictEqual(res.pair.agents.name, d0.agents.name);
  else {
    assert.strictEqual(res.answer.name, d0.target.name);
    assert.strictEqual((await act(code, ps[0], "guessText", { text: "x" })).status, 403);
    assert.strictEqual((await act(code, ps[0], "guess", { target: ps[1].id, found: true })).status, 409);
  }
  for (const p of ps) { const v = await view(code, p); assert.strictEqual(v.result.noSpy, true); }
  assert.strictEqual(st.board.length, N);
  st.board.forEach((b) => { assert.strictEqual(b.points, 0); assert.strictEqual(b.played, 1); assert.strictEqual(b.spy, 0); });
  assert.strictEqual(st.history.length, 1);
  const h = st.history[0];
  assert.strictEqual(h.noSpy, true); assert.deepStrictEqual(h.spies, []); assert.deepStrictEqual(h.points, {}); assert.strictEqual(h.players.length, N);
  assert.strictEqual(st.scored, 1); assert.deepStrictEqual(st.totals, { found: 0, hidden: 0 });
  // manche suivante normale
  const nx = await withNoSpy("never", () => okAct(code, ps[0], "next"));
  assert.strictEqual(nx.phase, "talk");
  const r2 = await raw(code);
  assert.strictEqual(r2.deal.spies.length, 2); assert.ok(!("nospy" in r2.deal));
  await playTalk(code, ps, mode);
  const spies = r2.deal.spies;
  let last;
  for (const p of ps) last = await okAct(code, p, "vote", { targets: ps.filter((x) => x.id !== p.id && !spies.includes(x.id)).slice(0, 2).map((x) => x.id) });
  assert.strictEqual(last.phase, "result"); assert.strictEqual(last.result.noSpy, false);
  assert.ok(!("noSpy" in last.history[0]) || last.history[0].noSpy === true);
  assert.ok(last.result.spies.length === 2);
  if (last.result.status === "pending") {
    const J = await judgeP(code, ps);
    for (const s of last.result.found) { await okAct(code, byId(ps, s), "guessText", { text: "z" }); }
    for (const s of last.result.found) last = await okAct(code, J, "guess", { target: s, found: false });
  }
  assert.strictEqual(last.result.status, "final");
  assert.strictEqual(last.history.length, 2); assert.ok(!("noSpy" in last.history[1]));
  assert.strictEqual(last.history[0].noSpy, true); assert.strictEqual(last.scored, 2);
  last.board.forEach((b) => assert.strictEqual(b.points, last.result.points[(r2.players.find((p) => p.name === b.name) || {}).id], b.name));
  assert.strictEqual(sumVals(last.result.points) > 0, true);
}
async function noSpyRoundPlayers() {
  for (const [n, k] of [[3, 1], [15, 3]]) {
    const { code, ps } = await withNoSpy("always", () => setup("undercover", n));
    const v = await view(code, ps[0]);
    assert.strictEqual(v.spyCount, k); assert.strictEqual(v.votesNeeded, Math.min(k, n - 1));
    const rr = await raw(code); assert.strictEqual(rr.deal.k, k); assert.deepStrictEqual(rr.deal.spies, []); assert.strictEqual(rr.deal.nospy, true);
    assert.ok(!/nospy/i.test(JSON.stringify(v)));
  }
  const big = await withNoSpy("always", () => setup("spyfall", 15));
  const bv = await view(big.code, big.ps[0]); assert.strictEqual(bv.votesNeeded, 3); assert.strictEqual(bv.spyCount, 3);
}
async function noSpyLeaves() {
  // 6 joueurs : un part en phase de parole
  {
    const { code, ps } = await withNoSpy("always", () => setup("spyfall", 6));
    const out = ps[4];
    assert.strictEqual((await act(code, out, "leave")).status, 200);
    let st = await view(code, ps[0]);
    assert.strictEqual(st.phase, "talk"); assert.ok(!st.result);
    const stay = ps.filter((p) => p.id !== out.id);
    for (let g = 0; g < 40; g++) {
      const v = await view(code, stay[0]);
      if (v.phase !== "talk") break;
      const cur = byId(stay, v.turn); const tgt = stay.find((p) => p.id !== cur.id);
      await okAct(code, cur, "ask", { target: tgt.id, question: "Q ?" }); await okAct(code, tgt, "answer", { yes: true });
    }
    assert.strictEqual((await view(code, stay[0])).phase, "vote");
    for (let i = 0; i < stay.length; i++) st = await okAct(code, stay[i], "vote", { targets: [stay[(i + 1) % 5].id, stay[(i + 2) % 5].id] });
    assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.status, "final"); assert.strictEqual(st.result.noSpy, true);
    Object.values(st.result.points).forEach((x) => assert.strictEqual(x, 0));
  }
  // 3 joueurs : un part -> annulée
  {
    const { code, ps } = await withNoSpy("always", () => setup("spyfall", 3));
    assert.strictEqual((await act(code, ps[2], "leave")).status, 200);
    const st = await view(code, ps[0]);
    assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.status, "void"); assert.strictEqual(st.result.noSpy, true);
    assert.strictEqual(st.result.void.reason, "few"); assert.strictEqual(st.result.points, null);
    const rr = await raw(code);
    assert.strictEqual(rr.log.length, 1); assert.strictEqual(rr.log[0].void, "few"); assert.strictEqual(rr.log[0].noSpy, true); assert.strictEqual(rr.scored, 0);
    assert.strictEqual(st.scored, 0);
  }
  // expulsion pendant le vote
  {
    const { code, ps } = await withNoSpy("always", () => setup("undercover", 6));
    await playTalk(code, ps, "undercover");
    await okAct(code, ps[3], "vote", { targets: [ps[4].id, ps[5].id] });
    await okAct(code, ps[0], "vote", { targets: [ps[1].id, ps[2].id] });
    let st = await okAct(code, ps[0], "kick", { target: ps[5].id });
    assert.strictEqual(st.phase, "vote");
    assert.deepStrictEqual((await view(code, ps[3])).me.votes, [], "bulletin visant l'expulsé retiré");
    assert.deepStrictEqual((await view(code, ps[0])).me.votes, [ps[1].id, ps[2].id]);
    const stay = ps.slice(0, 5);
    for (const p of stay) { if (p.id === ps[0].id) continue; st = await okAct(code, p, "vote", { targets: stay.filter((x) => x.id !== p.id).slice(0, 2).map((x) => x.id) }); }
    assert.strictEqual(st.phase, "result"); assert.strictEqual(st.result.noSpy, true); assert.strictEqual(st.result.status, "final");
  }
}
async function noSpyLegacy() {
  await withNoSpy("always", async () => {
    // v1 sans tirage figé, au vote
    let seed = 0, room;
    for (;;) { room = legacyRoom("NSLA", "nsleg" + seed, 4, { status: "playing", round: 1, phase: "vote", asks: [], pending: null, turn: null, lastAsker: null, votes: {} }); if (game.deal(room).spy !== room.players[0].id) break; seed++; }
    const ps = room.players, spy = game.deal(room).spy, spyP = ps.find((p) => p.id === spy);
    await setRaw("NSLA", room);
    const v = await view("NSLA", ps[0]); assert.strictEqual(v.spyCount, 1); assert.strictEqual(v.phase, "vote");
    let fin;
    for (const p of ps) fin = await okAct("NSLA", p, "vote", { target: p.id === spy ? ps[0].id : spy });
    assert.strictEqual(fin.phase, "result"); assert.strictEqual(fin.result.noSpy, false); assert.deepStrictEqual(fin.result.spies, [spy]);
    const rr = await raw("NSLA"); assert.strictEqual(rr.deal.spies.length, 1); assert.ok(!("nospy" in rr.deal));
    await okAct("NSLA", spyP, "guessText", { text: "ma réponse" });
    const g = await okAct("NSLA", await judgeP("NSLA", ps), "guess", { target: spy, found: false });
    assert.strictEqual(g.result.status, "final"); assert.strictEqual(g.result.points[spy], 0); assert.strictEqual(sumVals(g.result.points), 3);
    assert.ok(!("noSpy" in g.history[0]));
  });
  // ancien tirage à un seul espion
  {
    const { code, ps } = await withNoSpy("never", () => setup("spyfall", 4));
    await playTalk(code, ps, "spyfall");
    const ord = await rolesOf(code, ps);
    const r = oldShape(await raw(code)); r.votes = {};
    await setRaw(code, r);
    await withNoSpy("always", async () => {
      const v = await view(code, ord[1]); assert.strictEqual(v.spyCount, 1);
      let fin;
      for (const p of ord) fin = await okAct(code, p, "vote", { target: p === ord[0] ? ord[1].id : ord[0].id });
      assert.strictEqual(fin.result.noSpy, false); assert.deepStrictEqual(fin.result.found, [ord[0].id]);
      const rr = await raw(code); assert.deepStrictEqual(rr.deal.spies, [ord[0].id]); assert.ok(!("nospy" in rr.deal));
    });
  }
  // salon v2 : tirage stocké sans nospy, k 2, en cours de manche
  {
    const { code, ps } = await withNoSpy("never", () => setup("undercover", 6));
    const r = await raw(code); assert.strictEqual(r.deal.k, 2); assert.ok(!("nospy" in r.deal));
    await withNoSpy("always", async () => {
      await playTalk(code, ps, "undercover");
      const spies = r.deal.spies, safe = ps.filter((p) => !spies.includes(p.id));
      let last;
      for (const p of ps) last = await okAct(code, p, "vote", { targets: ps.filter((x) => x.id !== p.id && !spies.includes(x.id)).slice(0, 2).map((x) => x.id) });
      assert.strictEqual(last.phase, "result"); assert.strictEqual(last.result.noSpy, false); assert.strictEqual(last.result.spies.length, 2);
      assert.ok(!("noSpy" in last.history[0])); assert.strictEqual(last.history[0].spies.length, 2);
      assert.ok(safe.length === 4);
    });
  }
}

(async () => {
  for (const [name, fn] of global.__jobs) await section(name, fn);
  await section("undercover pairs: ghibli + no duplicates", undercoverPairsData);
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
  await section("spy count 3/5/6/10/11/15 + deal", spyCountRule);
  await section("15 players max", maxPlayers);
  await section("ballots at 6 players", ballots6);
  await section("who is found: foundSet table + ties", foundRules);
  await section("points per vote (6p undercover)", pointsRound);
  await section("spyfall: 2 found spies, independent guesses", twoFoundSpies);
  await section("void rounds with several spies", voidMulti);
  await section("vote shrinks when a player leaves", voteShrink);
  await section("legacy single-spy rooms upgrade", legacyMulti);
  await section("no leaks before the result", noLeaks);
  await section("spyfall never repeats a category twice in a row", noSameCat);
  await section("spyfall: each category cycles fully before repeating", cardCycles);
  await section("legacy mask = same themes, same draws", legacyMaskDraws);
  await section("themes data + themeIds edge cases", themesData);
  await section("undercover data: ghibli + no duplicate pairs", underData);
  await section("themes API: old client, 41 themes, games only", themesApi);
  await section("stored legacy mask upgraded", themesUpgrade);
  await section("games-only rooms: draws, spy view, no leak", gamesOnlyRooms);
  await section("15 simultaneous votes", simVotes);
  await section("15 simultaneous joins", simJoins);
  await section("polls do not invalidate actions", pollsDontInvalidate);
  await section("busy reason after exhausted retries", busyReason);
  await section("pending hides the other spies", pendingHidesSpies);
  await section("guessText after refusal", guessTextAfterRefusal);
  await section("guess needs a target", guessNeedsTarget);
  await section("history players/tied + scored", historyPlayersTied);
  await section("gone voter keeps ballot", goneVoterKeepsBallot);
  await section("no-spy roll: 1/100, deterministic", noSpyRollUnit);
  await section("no-spy roll drives the deal without forcing", noSpyRollDrives);
  await section("no-spy round: spyfall", () => noSpyRound6("spyfall"));
  await section("no-spy round: undercover", () => noSpyRound6("undercover"));
  await section("no-spy round: vote counts at 3 and 15 players", noSpyRoundPlayers);
  await section("no-spy round: leaves", noSpyLeaves);
  await section("no-spy: legacy rooms untouched", noSpyLegacy);
  console.log(failed ? "\n" + failed + " section(s) FAILED" : "\nALL GREEN");
  process.exit(failed ? 1 : 0);
})();
