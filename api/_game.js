// Règles d'un salon Spyfall Anime. Tout est pur : les fonctions reçoivent le salon et le modifient.
const crypto = require("crypto");
const cards = require("../cards.js");
const under = require("../undercover.js");

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 5;
const QUESTIONS = 2; // questions par joueur avant le vote
const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

class GameError extends Error {
  constructor(status, message, reason) { super(message); this.status = status; if (reason) this.reason = reason; }
}

function randomCode() {
  let code = "";
  for (let i = 0; i < 4; i++) code += LETTERS[crypto.randomInt(LETTERS.length)];
  return code;
}
function token(bytes) { return crypto.randomBytes(bytes).toString("hex"); }

function cleanName(raw) {
  const name = String(raw || "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
  if (!name) throw new GameError(400, "Choisis un pseudo.");
  return name;
}
function cleanText(raw, max) {
  return String(raw || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function cleanMask(raw) {
  const mask = Number(raw);
  if (!Number.isInteger(mask) || mask < 1 || mask > cards.FULL) throw new GameError(400, "Coche au moins un animé.");
  return mask;
}

// Les salons créés avant le mode Undercover n'ont pas de champ mode : ce sont des salons Spyfall.
function modeOf(room) { return room.mode === "undercover" ? "undercover" : "spyfall"; }

// Nombre de manches enregistrées dans le salon (utilisable sur un objet brut, sans upgrade).
function playedOf(room) {
  if (Number.isInteger(room.played)) return room.played;
  const b = room.base || legacyBase(room);
  return b.spy + b.agents + (room.log || []).length;
}

function newRoom(code, name, mask, weights, mode, off) {
  const host = { id: token(6), secret: token(16), name: cleanName(name), seen: Date.now() };
  const m = mode === "undercover" ? "undercover" : "spyfall";
  const cleanedOff = under.cleanOff(off);
  let roomMask;
  if (m === "undercover") {
    const n = Number(mask);
    roomMask = Number.isInteger(n) && n >= 1 && n <= cards.FULL ? n : cards.DEFAULT_MASK;
    if (!under.pool(cleanedOff).length) throw new GameError(400, "Coche au moins un univers.");
  } else {
    roomMask = cleanMask(mask);
  }
  const room = {
    v: 1, code, seed: token(16), mode: m, mask: roomMask, off: cleanedOff, weights: cards.cleanWeights(weights), createdAt: Date.now(),
    hostId: host.id, players: [host], status: "lobby", round: 0, phase: "talk",
    votes: {}, guess: null, history: {}, words: [],
    base: { spy: 0, agents: 0 }, log: [], stats: {}, played: 0,
  };
  return { room, player: host };
}

function findPlayer(room, id, secret) {
  const p = room.players.find((x) => x.id === id);
  if (!p || p.secret !== secret) throw new GameError(403, "Tu ne fais pas partie de ce salon.", "not-member");
  if (p.gone === "left") throw new GameError(403, LEFT_MSG, "left");
  if (p.gone === "kicked") throw new GameError(403, KICKED_MSG, "kicked");
  return p;
}

const OFFLINE_MS = 15000, HOST_OFFLINE_MS = 45000;
const KICKED_MSG = "L'host t'a retiré de cette partie. Tu pourras revenir quand le salon sera rouvert.";
const LEFT_MSG = "Tu as quitté cette partie. Reviens avec le code et ton pseudo.";

function active(room) { return room.players.filter((p) => !p.gone); }
function isOffline(p, now, ms) { return p.seen == null || now - p.seen >= ms; }

// Un joueur qui revient (même pseudo, ou même identifiants) reprend sa place.
function comeBack(room, player, now) {
  if (player.gone === "kicked") throw new GameError(403, KICKED_MSG, "kicked");
  if (player.gone) delete player.gone;
  player.seen = now;
  if (room.status === "playing") settle(room);
  return player;
}

function join(room, name, now) {
  now = now == null ? Date.now() : now;
  const clean = cleanName(name);
  const same = room.players.find((p) => p.name.toLowerCase() === clean.toLowerCase());
  if (room.status === "lobby") {
    if (same) {
      if (!isOffline(same, now, OFFLINE_MS)) throw new GameError(409, "Ce pseudo est déjà pris dans ce salon.", "name-busy");
      same.secret = token(16);
      same.seen = now;
      return same;
    }
    if (room.players.length >= MAX_PLAYERS) throw new GameError(409, "Le salon est plein (5 joueurs maximum).");
  } else {
    if (!same) throw new GameError(409, "La partie est en cours. Si tu y jouais, reprends exactement le même pseudo ; sinon, attends que l'host ramène tout le monde au salon.");
    if (same.gone === "kicked") throw new GameError(403, KICKED_MSG, "kicked");
    // Le client reconnaît ce cas aux mots « déjà en jeu » : ne pas les changer sans adapter index.html.
    if (!same.gone && !isOffline(same, now, OFFLINE_MS)) throw new GameError(409, "Ce pseudo est déjà en jeu dans ce salon. Si c'est toi dans un autre onglet, ferme-le et réessaie dans quelques secondes.", "name-busy");
    same.secret = token(16);
    return comeBack(room, same, now);
  }
  const player = { id: token(6), secret: token(16), name: clean, seen: now };
  room.players.push(player);
  return player;
}

function leave(room, player) {
  if (room.status === "lobby") {
    room.players = room.players.filter((p) => p.id !== player.id);
    if (room.hostId === player.id && room.players.length) room.hostId = room.players[0].id;
    return;
  }
  player.gone = "left";
  settle(room, player.id);
}

function kick(room, player, targetId) {
  requireHost(room, player);
  if (targetId === player.id) throw new GameError(400, "Tu ne peux pas te retirer toi-même.");
  const target = room.players.find((p) => p.id === targetId);
  if (!target) throw new GameError(400, "Ce joueur n'est pas dans le salon.");
  if (room.status === "lobby") { room.players = room.players.filter((p) => p.id !== targetId); return; }
  const wasGone = Boolean(target.gone);
  target.gone = "kicked";
  if (!wasGone) settle(room, targetId);
}

function takeHost(room, player, now) {
  now = now == null ? Date.now() : now;
  const host = room.players.find((p) => p.id === room.hostId);
  if (host && !host.gone && !isOffline(host, now, HOST_OFFLINE_MS)) throw new GameError(409, "L'host est toujours là.");
  room.hostId = player.id;
}

// Qui valide la réponse de l'espion : l'host, sinon le premier agent actif dans l'ordre du salon.
function judgeOf(room) {
  const spy = roundDeal(room).spy;
  const host = room.players.find((p) => p.id === room.hostId);
  if (host && !host.gone && host.id !== spy) return host;
  return active(room).find((p) => p.id !== spy) || null;
}

function requireHost(room, player) {
  if (room.hostId !== player.id) throw new GameError(403, "Seul l'host peut faire ça.");
}

function requireLobbyHost(room, player) {
  requireHost(room, player);
  if (room.status !== "lobby") throw new GameError(409, "La partie a déjà commencé.");
}

function setMode(room, player, mode) {
  requireLobbyHost(room, player);
  if (mode !== "spyfall" && mode !== "undercover") throw new GameError(400, "Mode inconnu.");
  if (mode === "undercover" && !under.pool(under.cleanOff(room.off)).length) throw new GameError(400, "Coche au moins un univers.");
  room.mode = mode;
}

function setMask(room, player, mask, weights) {
  requireLobbyHost(room, player);
  room.mask = cleanMask(mask);
  if (weights !== undefined && weights !== null) room.weights = cards.cleanWeights(weights);
}

function setOff(room, player, off) {
  requireLobbyHost(room, player);
  const cleaned = under.cleanOff(off);
  if (!under.pool(cleaned).length) throw new GameError(400, "Coche au moins un univers.");
  room.off = cleaned;
}

function start(room, player) {
  requireHost(room, player);
  if (room.status !== "lobby") throw new GameError(409, "La partie a déjà commencé.");
  if (room.players.length < MIN_PLAYERS) throw new GameError(409, "Il faut au moins 3 joueurs pour lancer.");
  if (modeOf(room) === "undercover" && !under.pool(room.off).length) throw new GameError(409, "Coche au moins un univers.");
  room.status = "playing";
  room.round = playedOf(room) + 1;
  room.draw = (room.draw || 0) + 1;
  resetRound(room);
  freezeDeal(room);
}

function resetRound(room) { delete room.void; room.phase = "talk"; room.votes = {}; room.guess = null; room.turn = null; room.lastAsker = null; room.asks = []; room.pending = null; room.words = []; }

// "draw" compte toutes les manches du salon, parties relancées comprises :
// une nouvelle partie dans le même salon ne retombe ni sur la même carte ni sur le même tirage d'espion.
function pickTarget(room, draw) {
  return room.weights
    ? cards.pickCard(room.mask, room.seed, draw, room.weights)
    : cards.shuffle(cards.pool(room.mask), cards.rng(room.seed + "|ordre"))[(draw - 1) % cards.pool(room.mask).length];
}
function deal(room) {
  const draw = room.draw || room.round;
  const target = pickTarget(room, draw);
  const r = cards.rng(room.seed + "|manche|" + draw);
  const spy = room.players[Math.floor(r() * room.players.length)].id;
  const first = room.players[Math.floor(r() * room.players.length)].id;
  return { target, spy, first };
}

function dealUndercover(room) {
  const draw = room.draw || room.round;
  const pair = under.pickPair(room.off, room.seed, draw);
  const r = cards.rng(room.seed + "|undercover|manche|" + draw);
  const spy = room.players[Math.floor(r() * room.players.length)].id;
  const first = room.players[Math.floor(r() * room.players.length)].id;
  const s = under.sides(pair), flip = r() < 0.5;
  return { spy, first, agents: s[flip ? 1 : 0], other: s[flip ? 0 : 1] };
}
function legacyDeal(room) { return modeOf(room) === "undercover" ? dealUndercover(room) : deal(room); }

// Tirage figé au début de la manche : les départs et retours de joueurs ne le changent plus.
function frozen(room, legacy, draw) {
  const ids = active(room).map((p) => p.id);
  if (modeOf(room) === "undercover") {
    const chars = [legacy.agents.name, legacy.other.name];
    return {
      draw, spy: legacy.spy, first: legacy.first, ids,
      agents: { name: legacy.agents.name, univers: legacy.agents.univers },
      other: { name: legacy.other.name, univers: legacy.other.univers },
      key: chars.slice().sort().join("|"), chars,
    };
  }
  const t = legacy.target;
  return { draw, spy: legacy.spy, first: legacy.first, ids, target: { name: t.name, anime: t.anime, cat: t.cat, kind: t.kind } };
}

const pairKey = (p) => [p.a, p.b].sort().join("|");
const cardKey = (c) => c.anime + "|" + c.name;

// Undercover : ordre mélangé du salon, sans repeter une paire avant d'avoir tout vu,
// en évitant (si possible) un personnage de la paire précédente.
function pickPairStateful(room, draw) {
  const order = cards.shuffle(under.pool(room.off), cards.rng(room.seed + "|undercover"));
  let seen = new Set(room.seenPairs || []);
  const last = room.lastChars || [];
  let cand = order.filter((p) => !seen.has(pairKey(p)));
  if (!cand.length) {
    seen = new Set();
    cand = order.slice();
    if (order.length > 1 && last.length) {
      const lk = last.slice().sort().join("|");
      const rest = cand.filter((p) => pairKey(p) !== lk);
      if (rest.length) cand = rest;
    }
  }
  const pair = cand.find((p) => !last.includes(p.a) && !last.includes(p.b)) || cand[0];
  seen.add(pairKey(pair));
  room.seenPairs = Array.from(seen);
  room.lastChars = [pair.a, pair.b];
  return pair;
}

// Salon créé avant ces listes : on rejoue les tirages passés comme l'ancien code les faisait.
function seedSeenPairs(room, draw) {
  if (room.seenPairs) return;
  const len = under.pool(room.off).length;
  let seen = [], lastPair = null;
  for (let d = 1; d < draw; d++) {
    lastPair = under.pickPair(room.off, room.seed, d);
    seen.push(pairKey(lastPair));
    if (new Set(seen).size >= len) seen = [];
  }
  room.seenPairs = seen;
  if (!room.lastChars && lastPair) room.lastChars = [lastPair.a, lastPair.b];
}

// Spyfall : même famille que pickCard, puis première carte du mélange de la famille pas encore vue.
function pickCardStateful(room, draw) {
  const fam = cards.pickCard(room.mask, room.seed, draw, room.weights).kind;
  const byFam = cards.pool(room.mask).filter((c) => c.kind === fam);
  const order = cards.shuffle(byFam, cards.rng(room.seed + "|ordre|" + fam));
  const seenAll = room.seenCards || (room.seenCards = {});
  let seen = new Set(seenAll[fam] || []);
  let cand = order.filter((c) => !seen.has(cardKey(c)));
  if (!cand.length) { seen = new Set(); cand = order; }
  const card = cand[0];
  seen.add(cardKey(card));
  seenAll[fam] = Array.from(seen);
  return card;
}
function seedSeenCards(room, draw) {
  if (room.seenCards) return;
  room.seenCards = {};
  for (let d = 1; d < draw; d++) pickCardStateful(room, d);
}

function freezeDeal(room) {
  const draw = room.draw || room.round;
  const act = active(room);
  const uc = modeOf(room) === "undercover";
  const r = cards.rng(room.seed + (uc ? "|undercover|manche|" : "|manche|") + draw);
  const spy = act[Math.floor(r() * act.length)].id;
  const first = act[Math.floor(r() * act.length)].id;
  if (uc) {
    seedSeenPairs(room, draw);
    const pair = pickPairStateful(room, draw);
    const s = under.sides(pair), flip = r() < 0.5;
    room.deal = frozen(room, { spy, first, agents: s[flip ? 1 : 0], other: s[flip ? 0 : 1] }, draw);
  } else {
    let target;
    if (room.weights) { seedSeenCards(room, draw); target = pickCardStateful(room, draw); }
    else target = pickTarget(room, draw);
    room.deal = frozen(room, { spy, first, target }, draw);
  }
}

function roundDeal(room) {
  if (room.deal && room.deal.draw === (room.draw || room.round)) return room.deal;
  return legacyDeal(room);
}

// Remet un salon (éventuellement ancien) dans la forme attendue par le code actuel.
function upgrade(room) {
  if (room.status === "playing" && !(room.deal && room.deal.draw === (room.draw || room.round))) {
    room.deal = frozen(room, legacyDeal(room), room.draw || room.round);
  }
  if (!room.log) room.log = [];
  if (!room.stats) room.stats = {};
  if (room.status === "playing" && room.phase === "result" && room.history && room.history[room.round] && room.recordedDraw == null) room.recordedDraw = room.draw || room.round;
  if (!room.base) {
    const base = { spy: 0, agents: 0 };
    Object.values(room.history || {}).forEach((w) => { if (w in base) base[w] += 1; });
    room.base = base;
  }
  if (!Number.isInteger(room.played)) room.played = playedOf(room);
  return room;
}

// Accusé : le joueur qui a le plus de votes, à condition que ce sommet soit unique.
function tally(room) {
  const ids = new Set(room.players.map((p) => p.id));
  const counts = {};
  Object.values(room.votes).forEach((t) => { if (ids.has(t)) counts[t] = (counts[t] || 0) + 1; });
  let top = 0, accused = null;
  Object.keys(counts).forEach((id) => {
    if (counts[id] > top) { top = counts[id]; accused = id; }
    else if (counts[id] === top) accused = null;
  });
  return { counts, accused };
}

// Gagnant de la manche, ou null tant que l'espion démasqué n'a pas tenté sa chance (Spyfall).
function outcome(room) {
  if (room.phase !== "result") return null;
  if (room.void) return "void";
  const { spy } = roundDeal(room);
  const { accused } = tally(room);
  if (modeOf(room) === "undercover") return accused === spy ? "agents" : "spy";
  if (accused !== spy) return "spy";
  if (room.guess === null) return null;
  return room.guess ? "spy" : "agents";
}

// Une fois par tirage : journal des manches, statistiques par pseudo. Le score = base + journal.
function record(room) {
  const w = outcome(room);
  if (!w) return;
  const draw = room.draw || room.round;
  if (room.recordedDraw === draw) return;
  room.recordedDraw = draw;
  upgrade(room);
  const d = roundDeal(room);
  const nameOf = (id) => { const p = room.players.find((x) => x.id === id); return p ? p.name : ""; };
  const entry = { n: room.round, mode: modeOf(room), winner: w, spyName: nameOf(d.spy) };
  if (modeOf(room) === "undercover") entry.pair = { agents: { name: d.agents.name, univers: d.agents.univers }, spy: { name: d.other.name, univers: d.other.univers } };
  else entry.card = { name: d.target.name, anime: d.target.anime };
  const t = tally(room);
  if (w === "void") entry.why = room.void.reason;
  else if (!t.accused) entry.why = "tie";
  else if (t.accused !== d.spy) { entry.why = "wrong"; entry.accusedName = nameOf(t.accused); }
  else if (modeOf(room) === "undercover") entry.why = "caught";
  else entry.why = room.guess ? "guessed" : "missed";
  const played = playedOf(room);
  room.log.push(entry);
  room.played = played + 1;
  while (room.log.length > 100) {
    const old = room.log.shift();
    if (old.winner === "spy" || old.winner === "agents") room.base[old.winner] += 1;
  }
  if (w === "void") return;
  (d.ids || []).forEach((id) => {
    const p = room.players.find((x) => x.id === id);
    if (!p) return;
    const k = p.name.toLowerCase();
    const st = room.stats[k] || (room.stats[k] = { name: p.name, played: 0, wins: 0, spy: 0 });
    st.name = p.name;
    st.played += 1;
    const isSpy = id === d.spy;
    if (isSpy) st.spy += 1;
    if (w === "spy" ? isSpy : (!isSpy && !p.gone)) st.wins += 1;
  });
}

function requirePlaying(room) {
  if (room.status !== "playing") throw new GameError(409, "La partie n'a pas commencé.");
}

function requireMode(room, m) {
  if (modeOf(room) === m) return;
  if (m === "spyfall") throw new GameError(409, "Ce salon est en mode Undercover : pas de questions ici.");
  throw new GameError(409, "Ce salon n'est pas en mode Undercover.");
}

function questionCounts(room) {
  const counts = {};
  room.players.forEach((p) => { counts[p.id] = 0; });
  (modeOf(room) === "undercover" ? (room.words || []) : (room.asks || [])).forEach(([from]) => { if (from in counts) counts[from] += 1; });
  return counts;
}

// Les questions tournent dans un ordre fixe (l'ordre du salon, en partant du premier tiré au sort).
// Celui qui a la parole choisit qui il interroge et écrit sa question ; la personne interrogée
// répond oui ou non sur sa page. Aucune limite sur la personne interrogée.
// Quand chacun a posé ses questions, le vote s'ouvre tout seul.
function currentTurn(room) { return room.turn || roundDeal(room).first; }

function requireTalk(room) {
  requirePlaying(room);
  if (room.phase !== "talk") throw new GameError(409, "Les questions sont finies pour cette manche.");
}

function ask(room, player, target, question) {
  requireMode(room, "spyfall");
  requireTalk(room);
  if (room.pending) throw new GameError(409, "Une question attend déjà sa réponse.");
  const current = currentTurn(room);
  if (player.id !== current) throw new GameError(403, "Ce n'est pas ton tour de poser une question.");
  if (target === current) throw new GameError(400, "On ne se pose pas la question à soi-même.");
  if (!active(room).some((p) => p.id === target)) throw new GameError(400, "Ce joueur n'est pas dans la partie.");
  const q = cleanText(question, 200);
  if (!q) throw new GameError(400, "Écris ta question.");
  room.pending = { from: current, to: target, q };
}

function answer(room, player, yes) {
  requireMode(room, "spyfall");
  requireTalk(room);
  const pend = room.pending;
  if (!pend) throw new GameError(409, "Aucune question n'attend de réponse.");
  if (player.id !== pend.to && player.id !== room.hostId) throw new GameError(403, "Cette question n'est pas pour toi.");
  room.pending = null;
  recordQuestion(room, [pend.from, pend.to, pend.q, yes ? "oui" : "non"]);
}

// L'host fait passer le tour de quelqu'un qui est bloqué (sans question).
function skip(room, player) {
  requireTalk(room);
  requireHost(room, player);
  if (modeOf(room) === "undercover") {
    const current = currentTurn(room);
    room.words = (room.words || []).concat([[current, ""]]);
    advanceTurn(room, current);
    return;
  }
  room.pending = null;
  recordQuestion(room, [currentTurn(room), null, "", ""]);
}

// Undercover : chacun donne un mot à son tour, deux fois, puis le vote s'ouvre.
function say(room, player, word) {
  requireMode(room, "undercover");
  requireTalk(room);
  if (player.id !== currentTurn(room)) throw new GameError(403, "Ce n'est pas ton tour de donner un mot.");
  const w = cleanText(word, 200);
  const d = roundDeal(room);
  const own = player.id === d.spy ? d.other.name : d.agents.name;
  const given = (room.words || []).map((e) => e[1]).filter(Boolean);
  const problem = cards.wordProblem(w, given, own);
  if (problem) throw new GameError(400, problem);
  room.words = (room.words || []).concat([[player.id, w]]);
  advanceTurn(room, player.id);
}

function recordQuestion(room, entry) {
  room.asks = (room.asks || []).concat([entry]);
  advanceTurn(room, entry[0]);
}

function advanceTurn(room, current) {
  room.lastAsker = current;
  const counts = questionCounts(room);
  if (active(room).every((p) => counts[p.id] >= QUESTIONS)) {
    room.phase = "vote";
    room.turn = null;
    return;
  }
  const ids = room.players.map((p) => p.id);
  const from = ids.indexOf(current);
  for (let i = 1; i <= ids.length; i++) {
    const p = room.players[(from + i) % ids.length];
    if (!p.gone && counts[p.id] < QUESTIONS) { room.turn = p.id; return; }
  }
}

// Après un départ, une expulsion ou un retour : remet la manche en état de se terminer.
function settle(room, removed) {
  if (room.status !== "playing") return;
  const act = active(room);
  if (act.length && !act.some((p) => p.id === room.hostId)) room.hostId = act[0].id;
  const d = roundDeal(room);
  if (removed && (room.phase === "talk" || room.phase === "vote") && (removed === d.spy || act.length < MIN_PLAYERS)) {
    const gone = room.players.find((p) => p.id === removed);
    room.void = { reason: removed === d.spy ? (gone && gone.gone === "kicked" ? "spy-kicked" : "spy-left") : "few" };
    room.phase = "result";
    room.pending = null;
    room.turn = null;
    record(room);
    return;
  }
  const isGone = (id) => { const p = room.players.find((x) => x.id === id); return !p || Boolean(p.gone); };
  if (room.phase === "vote") {
    Object.keys(room.votes).forEach((by) => { if (isGone(by) || isGone(room.votes[by])) delete room.votes[by]; });
    if (act.length && act.every((p) => room.votes[p.id])) { room.phase = "result"; record(room); }
  } else if (room.phase === "talk") {
    if (room.pending && (isGone(room.pending.from) || isGone(room.pending.to))) room.pending = null;
    const counts = questionCounts(room);
    if (act.every((p) => counts[p.id] >= QUESTIONS)) {
      room.phase = "vote"; room.turn = null;
    } else {
      const cur = currentTurn(room);
      if (isGone(cur) || counts[cur] >= QUESTIONS) {
        const last = room.lastAsker;
        advanceTurn(room, cur);
        room.lastAsker = last;
      }
    }
  } else if (room.phase === "result" && !room.void && modeOf(room) === "spyfall") {
    if (removed === d.spy && tally(room).accused === d.spy && room.guess === null) { room.guess = false; record(room); }
  }
}

function vote(room, player, target) {
  requirePlaying(room);
  if (room.phase !== "vote") throw new GameError(409, "Le vote n'est pas ouvert.");
  if (target === player.id) throw new GameError(400, "Tu ne peux pas voter contre toi.");
  if (!active(room).some((p) => p.id === target)) throw new GameError(400, "Vote pour un autre joueur.");
  room.votes[player.id] = target;
  if (active(room).every((p) => room.votes[p.id])) {
    room.phase = "result";
    record(room);
  }
}

function guess(room, player, found) {
  requirePlaying(room);
  if (modeOf(room) === "undercover") throw new GameError(409, "Pas de réponse à deviner en mode Undercover.");
  if (room.phase !== "result") throw new GameError(409, "Ce n'est pas le moment.");
  if (room.void) throw new GameError(409, "La manche a été annulée.");
  const { spy } = roundDeal(room);
  if (tally(room).accused !== spy) throw new GameError(409, "L'espion n'a pas été démasqué.");
  if (room.guess !== null) throw new GameError(409, "Le résultat est déjà donné.");
  const judge = judgeOf(room);
  if (!judge || player.id !== judge.id) throw new GameError(403, judge ? "C'est " + judge.name + " qui valide la réponse de l'espion." : "Personne ne peut valider la réponse.");
  room.guess = Boolean(found);
  record(room);
}

function next(room, player) {
  requirePlaying(room);
  requireHost(room, player);
  if (room.phase !== "result" || !outcome(room)) throw new GameError(409, "La manche n'est pas terminée.");
  if (active(room).length < MIN_PLAYERS) throw new GameError(409, "Il faut au moins 3 joueurs présents pour continuer.");
  room.round += 1;
  room.draw = (room.draw || room.round - 1) + 1;
  resetRound(room);
  freezeDeal(room);
}

function backToLobby(room, player) {
  requireHost(room, player);
  room.players = active(room);
  delete room.deal;
  room.status = "lobby";
  room.round = 0;
  resetRound(room);
}

// Ce que voit un joueur : jamais les secrets, jamais la carte des autres, l'espion seulement au résultat.
function legacyBase(room) {
  const base = { spy: 0, agents: 0 };
  Object.values(room.history || {}).forEach((w) => { if (w in base) base[w] += 1; });
  return base;
}

function view(room, viewer, now) {
  now = now == null ? Date.now() : now;
  const pub = {
    code: room.code, status: room.status, round: room.round, phase: room.phase, mode: modeOf(room), off: under.cleanOff(room.off), mask: room.mask, weights: room.weights || null,
    hostId: room.hostId, players: room.players.map((p) => ({ id: p.id, name: p.name, online: !p.gone && (p.seen == null || now - p.seen < OFFLINE_MS), gone: p.gone || null })),
    minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS, updatedAt: room.updatedAt || room.createdAt,
    score: { spy: 0, agents: 0 },
    history: [], board: [],
    build: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "local",
  };
  const base = room.base || legacyBase(room);
  pub.score = { spy: base.spy, agents: base.agents };
  (room.log || []).forEach((e) => { if (e.winner in pub.score) pub.score[e.winner] += 1; });
  pub.history = (room.log || []).slice(-20);
  pub.board = Object.values(room.stats || {}).map((s) => ({ name: s.name, played: s.played, wins: s.wins, spy: s.spy }))
    .sort((a, b) => b.wins - a.wins || a.played - b.played || a.name.localeCompare(b.name));
  if (viewer) pub.me = { id: viewer.id, name: viewer.name, isHost: viewer.id === room.hostId };
  if (room.status !== "playing") return pub;

  const uc = modeOf(room) === "undercover";
  const d = roundDeal(room);
  pub.roundIds = (d.ids && d.ids.length) ? d.ids.slice() : room.players.map((p) => p.id);
  pub.first = d.first;
  pub.turn = room.turn || d.first;
  pub.lastAsker = room.lastAsker || null;
  pub.asks = uc ? [] : (room.asks || []);
  pub.pending = uc ? null : (room.pending || null);
  if (uc) pub.words = room.words || [];
  pub.questions = questionCounts(room);
  pub.questionsPerPlayer = QUESTIONS;
  pub.voted = Object.keys(room.votes);
  if (viewer) {
    pub.me.vote = room.votes[viewer.id] || null;
    if (uc) {
      const c = viewer.id === d.spy ? d.other : d.agents;
      pub.me.card = { cat: "P", name: c.name, anime: c.univers };
    } else pub.me.card = viewer.id === d.spy
      ? { spy: true, cat: d.target.cat, kind: d.target.kind, theme: d.target.kind === "anime" ? null : d.target.anime }
      : { spy: false, cat: d.target.cat, name: d.target.name, anime: d.target.anime };
  }
  if (room.phase === "result") {
    const t = tally(room);
    if (uc) pub.result = {
      spyId: d.spy, accusedId: t.accused, counts: t.counts, votes: room.votes,
      pair: { agents: { name: d.agents.name, univers: d.agents.univers }, spy: { name: d.other.name, univers: d.other.univers } },
      guess: null, winner: outcome(room), void: room.void || null, judgeId: null,
    };
    else pub.result = {
      spyId: d.spy, accusedId: t.accused, counts: t.counts, votes: room.votes,
      guess: room.guess, winner: outcome(room), void: room.void || null, judgeId: null,
    };
    if (!uc) {
      const pending = pub.result.winner === null && !room.void;
      // Tant que l'espion démasqué n'a pas tenté sa chance, la réponse reste cachée à l'espion (et à qui n'est pas dans le salon).
      if (!pending || (viewer && viewer.id !== d.spy)) pub.result.answer = { cat: d.target.cat, name: d.target.name, anime: d.target.anime };
      if (pending) pub.result.judgeId = (judgeOf(room) || {}).id || null;
    }
  }
  return pub;
}

module.exports = {
  GameError, MIN_PLAYERS, MAX_PLAYERS, randomCode, newRoom, findPlayer, join, comeBack, leave, kick, takeHost, judgeOf, active, upgrade, settle, setMode, setMask, setOff, start, _pickPairStateful: pickPairStateful, _pickCardStateful: pickCardStateful,
  ask, answer, skip, say, vote, guess, next, backToLobby, view, deal, roundDeal, dealUndercover, modeOf, tally, outcome,
};
