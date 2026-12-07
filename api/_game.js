// Règles d'un salon Spyfall Anime. Tout est pur : les fonctions reçoivent le salon et le modifient.
const crypto = require("crypto");
const cards = require("../cards.js");
const under = require("../undercover.js");

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 5;
const QUESTIONS = 2; // questions par joueur avant le vote
const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

class GameError extends Error {
  constructor(status, message) { super(message); this.status = status; }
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

function newRoom(code, name, mask, weights, mode, off) {
  const host = { id: token(6), secret: token(16), name: cleanName(name) };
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
  };
  return { room, player: host };
}

function findPlayer(room, id, secret) {
  const p = room.players.find((x) => x.id === id);
  if (!p || p.secret !== secret) throw new GameError(403, "Tu ne fais pas partie de ce salon.");
  return p;
}

function join(room, name) {
  const clean = cleanName(name);
  if (room.status !== "lobby") throw new GameError(409, "La partie a déjà commencé. Demande à l'host de relancer un salon.");
  if (room.players.length >= MAX_PLAYERS) throw new GameError(409, "Le salon est plein (5 joueurs maximum).");
  if (room.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) throw new GameError(409, "Ce pseudo est déjà pris dans ce salon.");
  const player = { id: token(6), secret: token(16), name: clean };
  room.players.push(player);
  return player;
}

function leave(room, player) {
  if (room.status !== "lobby") throw new GameError(409, "On ne peut quitter le salon que dans la salle d'attente.");
  room.players = room.players.filter((p) => p.id !== player.id);
  if (room.hostId === player.id && room.players.length) room.hostId = room.players[0].id;
}

function requireHost(room, player) {
  if (room.hostId !== player.id) throw new GameError(403, "Seul l'host peut faire ça.");
}

function setMask(room, player, mask) {
  requireHost(room, player);
  if (room.status !== "lobby") throw new GameError(409, "La partie a déjà commencé.");
  room.mask = cleanMask(mask);
}

function start(room, player) {
  requireHost(room, player);
  if (room.status !== "lobby") throw new GameError(409, "La partie a déjà commencé.");
  if (room.players.length < MIN_PLAYERS) throw new GameError(409, "Il faut au moins 3 joueurs pour lancer.");
  if (modeOf(room) === "undercover" && !under.pool(room.off).length) throw new GameError(409, "Coche au moins un univers.");
  room.status = "playing";
  room.round = 1;
  room.draw = (room.draw || 0) + 1;
  resetRound(room);
}

function resetRound(room) { room.phase = "talk"; room.votes = {}; room.guess = null; room.turn = null; room.lastAsker = null; room.asks = []; room.pending = null; room.words = []; }

// "draw" compte toutes les manches du salon, parties relancées comprises :
// une nouvelle partie dans le même salon ne retombe ni sur la même carte ni sur le même tirage d'espion.
function deal(room) {
  const draw = room.draw || room.round;
  const target = room.weights
    ? cards.pickCard(room.mask, room.seed, draw, room.weights)
    : cards.shuffle(cards.pool(room.mask), cards.rng(room.seed + "|ordre"))[(draw - 1) % cards.pool(room.mask).length];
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
function roundDeal(room) { return modeOf(room) === "undercover" ? dealUndercover(room) : deal(room); }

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
  const { spy } = roundDeal(room);
  const { accused } = tally(room);
  if (modeOf(room) === "undercover") return accused === spy ? "agents" : "spy";
  if (accused !== spy) return "spy";
  if (room.guess === null) return null;
  return room.guess ? "spy" : "agents";
}

function record(room) {
  const w = outcome(room);
  if (w) room.history[room.round] = w;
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
  if (!room.players.some((p) => p.id === target)) throw new GameError(400, "Ce joueur n'est pas dans la partie.");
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
  const w = cleanText(word, 30);
  if (!w) throw new GameError(400, "Écris ton mot.");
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
  if (room.players.every((p) => counts[p.id] >= QUESTIONS)) {
    room.phase = "vote";
    room.turn = null;
    return;
  }
  const ids = room.players.map((p) => p.id);
  const from = ids.indexOf(current);
  for (let i = 1; i <= ids.length; i++) {
    const id = ids[(from + i) % ids.length];
    if (counts[id] < QUESTIONS) { room.turn = id; return; }
  }
}

function vote(room, player, target) {
  requirePlaying(room);
  if (room.phase !== "vote") throw new GameError(409, "Le vote n'est pas ouvert.");
  if (target === player.id) throw new GameError(400, "Tu ne peux pas voter contre toi.");
  if (!room.players.some((p) => p.id === target)) throw new GameError(400, "Vote pour un autre joueur.");
  room.votes[player.id] = target;
  if (room.players.every((p) => room.votes[p.id])) {
    room.phase = "result";
    record(room);
  }
}

function guess(room, player, found) {
  requirePlaying(room);
  if (modeOf(room) === "undercover") throw new GameError(409, "Pas de réponse à deviner en mode Undercover.");
  if (room.phase !== "result") throw new GameError(409, "Ce n'est pas le moment.");
  const { spy } = deal(room);
  if (tally(room).accused !== spy) throw new GameError(409, "L'espion n'a pas été démasqué.");
  if (room.guess !== null) throw new GameError(409, "Le résultat est déjà donné.");
  if (player.id === spy) throw new GameError(403, "L'espion ne juge pas sa propre réponse.");
  room.guess = Boolean(found);
  record(room);
}

function next(room, player) {
  requirePlaying(room);
  requireHost(room, player);
  if (room.phase !== "result" || !outcome(room)) throw new GameError(409, "La manche n'est pas terminée.");
  room.round += 1;
  room.draw = (room.draw || room.round - 1) + 1;
  resetRound(room);
}

function backToLobby(room, player) {
  requireHost(room, player);
  room.status = "lobby";
  room.round = 0;
  room.history = {};
  resetRound(room);
}

// Ce que voit un joueur : jamais les secrets, jamais la carte des autres, l'espion seulement au résultat.
function view(room, viewer) {
  const pub = {
    code: room.code, status: room.status, round: room.round, phase: room.phase, mode: modeOf(room), off: under.cleanOff(room.off), mask: room.mask, weights: room.weights || null,
    hostId: room.hostId, players: room.players.map((p) => ({ id: p.id, name: p.name })),
    minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS, updatedAt: room.updatedAt || room.createdAt,
    score: { spy: 0, agents: 0 },
    build: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "local",
  };
  Object.values(room.history).forEach((w) => { pub.score[w] += 1; });
  if (viewer) pub.me = { id: viewer.id, name: viewer.name, isHost: viewer.id === room.hostId };
  if (room.status !== "playing") return pub;

  const uc = modeOf(room) === "undercover";
  const d = roundDeal(room);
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
      guess: null, winner: outcome(room),
    };
    else pub.result = {
      spyId: d.spy, accusedId: t.accused, counts: t.counts, votes: room.votes,
      answer: { cat: d.target.cat, name: d.target.name, anime: d.target.anime },
      guess: room.guess, winner: outcome(room),
    };
  }
  return pub;
}

module.exports = {
  GameError, MIN_PLAYERS, MAX_PLAYERS, randomCode, newRoom, findPlayer, join, leave, setMask, start,
  ask, answer, skip, say, vote, guess, next, backToLobby, view, deal, roundDeal, dealUndercover, modeOf, tally, outcome,
};
