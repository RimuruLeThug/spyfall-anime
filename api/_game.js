// Règles d'un salon Spyfall Anime. Tout est pur : les fonctions reçoivent le salon et le modifient.
const crypto = require("crypto");
const cards = require("../cards.js");
const under = require("../undercover.js");

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 15;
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
// Sélection de thèmes Spyfall : liste d'ids (ou ancien masque numérique), au moins un thème connu.
function cleanThemes(raw) {
  const ids = cards.themeIds(raw);
  if (!ids.length) throw new GameError(400, "Coche au moins un thème.");
  return ids;
}
// Thèmes d'un salon, y compris un salon brut pas encore passé par upgrade (ancien champ mask).
function themesOf(room) { return Array.isArray(room.themes) ? room.themes : room.mask; }

// Les salons créés avant le mode Undercover n'ont pas de champ mode : ce sont des salons Spyfall.
function modeOf(room) { return room.mode === "undercover" ? "undercover" : "spyfall"; }

// Nombre de manches enregistrées dans le salon (utilisable sur un objet brut, sans upgrade).
function playedOf(room) {
  if (Number.isInteger(room.played)) return room.played;
  const b = room.base || legacyBase(room);
  return (b.spy || 0) + (b.agents || 0) + (room.log || []).length;
}

function newRoom(code, name, sel, weights, mode, off) {
  const host = { id: token(6), secret: token(16), name: cleanName(name), seen: Date.now() };
  const m = mode === "undercover" ? "undercover" : "spyfall";
  const cleanedOff = under.cleanOff(off);
  let themes;
  if (m === "undercover") {
    themes = cards.themeIds(sel);
    if (!themes.length) themes = cards.DEFAULT_IDS.slice();
    if (!under.pool(cleanedOff).length) throw new GameError(400, "Coche au moins un univers.");
  } else {
    themes = cleanThemes(sel);
  }
  const room = {
    v: 2, code, seed: token(16), mode: m, themes, off: cleanedOff, weights: cards.cleanWeights(weights), createdAt: Date.now(),
    hostId: host.id, players: [host], status: "lobby", round: 0, phase: "talk",
    votes: {}, guesses: {}, words: [],
    base: { found: 0, hidden: 0 }, log: [], stats: {}, played: 0, scored: 0,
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
    if (room.players.length >= MAX_PLAYERS) throw new GameError(409, "Le salon est plein (15 joueurs maximum).");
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

// Nombre d'espions pour n joueurs : 1 de 3 à 5, 2 de 6 à 10, 3 de 11 à 15.
function spyCount(n) { return Math.max(1, Math.ceil(n / 5)); }

// Manche sans espion : 1 chance sur 100, tirage à part (graine + tirage), jamais envoyé aux clients avant le résultat.
function noSpyRoll(seed, draw) { return Math.floor(cards.rng(seed + "|nospy|" + draw)() * 100) === 0; }
function noSpyRound(room, draw) {
  if (process.env.SPYFALL_MEMORY === "1") {
    const f = process.env.SPYFALL_NOSPY;
    if (f === "always") return true;
    if (f === "never") return false;
  }
  return noSpyRoll(room.seed, draw);
}

// Qui valide les réponses des espions : l'host s'il n'est pas espion, sinon le premier joueur actif qui ne l'est pas.
function judgeOf(room) {
  const spies = roundDeal(room).spies;
  const host = room.players.find((p) => p.id === room.hostId);
  if (host && !host.gone && !spies.includes(host.id)) return host;
  return active(room).find((p) => !spies.includes(p.id)) || null;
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

function setMask(room, player, sel, weights) {
  requireLobbyHost(room, player);
  room.themes = cleanThemes(sel);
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

function resetRound(room) { delete room.void; room.phase = "talk"; room.votes = {}; room.guesses = {}; delete room.guess; room.turn = null; room.lastAsker = null; room.asks = []; room.pending = null; room.words = []; }

// "draw" compte toutes les manches du salon, parties relancées comprises :
// une nouvelle partie dans le même salon ne retombe ni sur la même carte ni sur le même tirage d'espion.
function pickTarget(room, draw) {
  return room.weights
    ? cards.pickCard(themesOf(room), room.seed, draw, room.weights)
    : cards.shuffle(cards.pool(themesOf(room)), cards.rng(room.seed + "|ordre"))[(draw - 1) % cards.pool(themesOf(room)).length];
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
  const spies = legacy.spies ? legacy.spies.slice() : [legacy.spy];
  const k = legacy.k || spies.length;
  let out;
  if (modeOf(room) === "undercover") {
    const chars = [legacy.agents.name, legacy.other.name];
    out = {
      draw, spies, k, first: legacy.first, ids,
      agents: { name: legacy.agents.name, univers: legacy.agents.univers },
      other: { name: legacy.other.name, univers: legacy.other.univers },
      key: chars.slice().sort().join("|"), chars,
    };
  } else {
    const t = legacy.target;
    out = { draw, spies, k, first: legacy.first, ids, target: { name: t.name, anime: t.anime, cat: t.cat, kind: t.kind } };
  }
  if (legacy.nospy) out.nospy = true;
  return out;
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
// Spyfall : jamais la même catégorie (lieu, objet, personnage, personnalité...) deux manches de suite,
// quand le pool coché le permet. Si la famille tirée n'a que cette catégorie, on prend une autre famille.
// Quand toutes les cartes des catégories permises ont été vues, seules ces catégories repartent de zéro ; les autres gardent leur avancement.
function pickCardStateful(room, draw) {
  const all = cards.pool(themesOf(room));
  const last = room.lastCat || null;
  const okCat = (c) => !last || c.cat !== last;
  let fam = cards.pickCard(themesOf(room), room.seed, draw, room.weights).kind;
  if (last && !all.some((c) => c.kind === fam && okCat(c))) {
    const w = cards.cleanWeights(room.weights);
    const fams = [...new Set(all.filter(okCat).map((c) => c.kind))];
    const live = fams.filter((f) => w[f] > 0);
    const from = live.length ? live : fams;
    if (from.length) fam = from[Math.floor(cards.rng(room.seed + "|autre-cat|" + draw)() * from.length)];
  }
  const byFam = all.filter((c) => c.kind === fam);
  const order = cards.shuffle(byFam, cards.rng(room.seed + "|ordre|" + fam));
  const seenAll = room.seenCards || (room.seenCards = {});
  let seen = new Set(seenAll[fam] || []);
  let cand = order.filter((c) => !seen.has(cardKey(c)) && okCat(c));
  if (!cand.length && order.some(okCat)) { order.filter(okCat).forEach((c) => seen.delete(cardKey(c))); cand = order.filter(okCat); }
  if (!cand.length) { cand = order.filter((c) => !seen.has(cardKey(c))); }
  if (!cand.length) { seen = new Set(); cand = order; }
  const card = cand[0];
  seen.add(cardKey(card));
  seenAll[fam] = Array.from(seen);
  room.lastCat = card.cat;
  return card;
}
function seedSeenCards(room, draw) {
  if (room.seenCards) return;
  room.seenCards = {};
  room.lastCat = null;
  for (let d = 1; d < draw; d++) pickCardStateful(room, d);
}

function freezeDeal(room) {
  const draw = room.draw || room.round;
  const act = active(room);
  const uc = modeOf(room) === "undercover";
  const r = cards.rng(room.seed + (uc ? "|undercover|manche|" : "|manche|") + draw);
  const spy = act[Math.floor(r() * act.length)].id;
  const first = act[Math.floor(r() * act.length)].id;
  let legacy;
  if (uc) {
    seedSeenPairs(room, draw);
    const pair = pickPairStateful(room, draw);
    const s = under.sides(pair), flip = r() < 0.5;
    legacy = { first, agents: s[flip ? 1 : 0], other: s[flip ? 0 : 1] };
  } else {
    let target;
    if (room.weights) { seedSeenCards(room, draw); target = pickCardStateful(room, draw); }
    else target = pickTarget(room, draw);
    legacy = { first, target };
  }
  // Espions 2 à k : tirés après les appels historiques, parmi les joueurs restants.
  const spies = [spy];
  const pool = act.map((p) => p.id).filter((id) => id !== spy);
  for (let i = 1; i < spyCount(act.length) && pool.length; i++) spies.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const none = noSpyRound(room, draw);
  legacy.spies = none ? [] : spies;
  legacy.k = spyCount(act.length);
  if (none) legacy.nospy = true;
  room.deal = frozen(room, legacy, draw);
}

// Ancien tirage (un seul espion, champ spy) -> forme actuelle (spies, k).
function normDeal(d) {
  if (d.spies) return d;
  const { spy, ...rest } = d;
  return Object.assign({}, rest, { spies: [spy], k: 1 });
}

function roundDeal(room) {
  if (room.deal && room.deal.draw === (room.draw || room.round)) return normDeal(room.deal);
  return normDeal(legacyDeal(room));
}

// Bulletin d'un joueur : liste d'identifiants (l'ancienne forme était un seul identifiant).
function ballotOf(room, id) {
  const v = (room.votes || {})[id];
  if (Array.isArray(v)) return v.filter((t) => typeof t === "string" && t);
  return typeof v === "string" && v && v !== "none" ? [v] : [];
}

// Nombre de votes que chacun doit donner : k, sans dépasser le nombre d'autres joueurs présents.
function needVotes(room) {
  return Math.max(1, Math.min(roundDeal(room).k, active(room).length - 1));
}

// Joueurs démasqués : on classe par votes reçus (au moins 1) ; c = votes de la k-ième place ; au-dessus de c : démasqués ;
// le palier à c entre en entier s'il tient dans les k places, ou s'il n'est fait que d'espions ; sinon personne du palier (tied).
function foundSet(counts, spies, k) {
  const spySet = new Set(spies || []);
  const ranked = Object.keys(counts || {}).filter((id) => counts[id] >= 1).sort((a, b) => counts[b] - counts[a]);
  if (!ranked.length) return { accused: [], tied: [] };
  const c = counts[ranked[Math.min(k, ranked.length) - 1]];
  const above = ranked.filter((id) => counts[id] > c);
  const tier = ranked.filter((id) => counts[id] === c);
  if (above.length + tier.length <= k || tier.every((id) => spySet.has(id))) return { accused: above.concat(tier), tied: [] };
  return { accused: above, tied: tier };
}

function tally(room) {
  const d = roundDeal(room);
  const ids = new Set(room.players.map((p) => p.id));
  const counts = {};
  Object.keys(room.votes || {}).forEach((by) => ballotOf(room, by).forEach((t) => { if (ids.has(t)) counts[t] = (counts[t] || 0) + 1; }));
  const fs = foundSet(counts, d.spies, d.k);
  return {
    counts, accused: fs.accused, tied: fs.tied,
    found: d.spies.filter((id) => fs.accused.includes(id)),
    hidden: d.spies.filter((id) => !fs.accused.includes(id)),
  };
}

// null hors du résultat ; "void" ; "pending" tant qu'une réponse d'espion attend le juge ; sinon "final".
function roundStatus(room) {
  if (room.phase !== "result") return null;
  if (room.void) return "void";
  return Object.values(room.guesses || {}).some((g) => g.ok === null || g.ok === undefined) ? "pending" : "final";
}

// Points de la manche (null tant qu'elle n'est pas finale) : agent +1 par vote sur un vrai espion ;
// espion +1 s'il n'est pas démasqué, +1 si sa réponse est bonne.
// Manche surprise sans espion (1 sur 100) : personne ne marque, la manche compte quand même comme jouée.
function roundPoints(room) {
  if (roundStatus(room) !== "final") return null;
  const d = roundDeal(room);
  const ids = (d.ids && d.ids.length) ? d.ids : room.players.map((p) => p.id);
  const t = tally(room), gs = room.guesses || {};
  const out = {};
  ids.forEach((id) => {
    if (d.spies.includes(id)) out[id] = (t.found.includes(id) ? 0 : 1) + (gs[id] && gs[id].ok === true ? 1 : 0);
    else out[id] = ballotOf(room, id).filter((x) => d.spies.includes(x)).length;
  });
  return out;
}

// Totaux d'une entrée du journal : espions démasqués / restés cachés (rien pour une manche annulée).
function entryTotals(e) {
  if (e.void || !Array.isArray(e.spies)) return { found: 0, hidden: 0 };
  const f = e.spies.filter((s) => s.found).length;
  return { found: f, hidden: e.spies.length - f };
}

// Une fois par tirage, quand la manche est finie : journal des manches et statistiques par pseudo.
function record(room) {
  const st = roundStatus(room);
  if (st !== "final" && st !== "void") return;
  const draw = room.draw || room.round;
  if (room.recordedDraw === draw) return;
  room.recordedDraw = draw;
  if (!room.log) room.log = [];
  if (!room.stats) room.stats = {};
  if (!room.base || room.base.found === undefined) room.base = { found: 0, hidden: 0 };
  const d = roundDeal(room);
  const nameOf = (id) => { const p = room.players.find((x) => x.id === id); return p ? p.name : ""; };
  const gs = room.guesses || {};
  const voidRound = st === "void";
  const t = tally(room);
  const entry = { n: room.round, mode: modeOf(room), k: d.k };
  if (d.nospy) entry.noSpy = true;
  if (modeOf(room) === "undercover") entry.pair = { agents: { name: d.agents.name, univers: d.agents.univers }, spy: { name: d.other.name, univers: d.other.univers } };
  else entry.card = { name: d.target.name, anime: d.target.anime };
  entry.spies = d.spies.map((id) => {
    const o = { name: nameOf(id), found: !voidRound && t.found.includes(id) };
    if (!voidRound && gs[id]) o.guess = { text: gs[id].text || "", ok: gs[id].ok === true };
    return o;
  });
  const pts = voidRound ? null : roundPoints(room);
  if (voidRound) entry.void = room.void.reason;
  else {
    entry.players = (d.ids || []).map(nameOf).filter(Boolean);
    entry.tied = t.tied.map(nameOf);
    entry.accused = t.accused.filter((id) => !d.spies.includes(id)).map(nameOf);
    entry.points = {};
    Object.keys(pts).forEach((id) => { if (pts[id] > 0) entry.points[nameOf(id)] = pts[id]; });
  }
  const played = playedOf(room);
  room.log.push(entry);
  room.played = played + 1;
  if (!voidRound) room.scored = (room.scored || 0) + 1;
  while (room.log.length > 100) {
    const old = entryTotals(room.log.shift());
    room.base.found += old.found;
    room.base.hidden += old.hidden;
  }
  if (voidRound) return;
  (d.ids || []).forEach((id) => {
    const p = room.players.find((x) => x.id === id);
    if (!p) return;
    const k = p.name.toLowerCase();
    const s = room.stats[k] || (room.stats[k] = { name: p.name, played: 0, points: 0, spy: 0 });
    s.name = p.name;
    s.played += 1;
    if (d.spies.includes(id)) s.spy += 1;
    s.points += pts[id] || 0;
  });
}

// Remet un salon (éventuellement ancien) dans la forme attendue par le code actuel. Idempotent.
function upgrade(room) {
  // Thèmes : ancien masque numérique -> liste d'ids (même sélection), quelle que soit la version du salon.
  room.themes = cards.themeIds(Array.isArray(room.themes) ? room.themes : room.mask);
  if (!room.themes.length) room.themes = cards.DEFAULT_IDS.slice();
  delete room.mask;
  const legacy = room.v !== 2;
  const draw = room.draw || room.round;
  if (!Number.isInteger(room.played)) room.played = playedOf(room); // avec l'ancienne base
  if (!room.log) room.log = [];
  if (!room.stats) room.stats = {};
  if (room.deal && !room.deal.spies) room.deal = normDeal(room.deal);
  if (room.status === "playing" && !(room.deal && room.deal.draw === draw)) room.deal = frozen(room, legacyDeal(room), draw);
  if (!room.votes) room.votes = {};
  Object.keys(room.votes).forEach((by) => {
    const b = ballotOf(room, by);
    if (b.length) room.votes[by] = b; else delete room.votes[by];
  });
  const b = room.base || legacyBase(room);
  room.base = b.found === undefined ? { found: b.agents || 0, hidden: b.spy || 0 } : b;
  delete room.history;
  if (!room.guesses) room.guesses = {};
  if ("guess" in room) {
    const g = room.guess;
    delete room.guess;
    if (room.status === "playing" && room.phase === "result" && !room.void && modeOf(room) === "spyfall") {
      const t = tally(room);
      t.found.forEach((id) => { room.guesses[id] = { text: "", ok: g === null || g === undefined ? null : Boolean(g), oral: true }; });
    }
  }
  Object.values(room.stats).forEach((s) => {
    if ("wins" in s) { s.points = (s.points || 0) + (s.wins || 0); delete s.wins; }
    if (s.points === undefined) s.points = 0;
  });
  room.log.forEach((e) => {
    if (!("winner" in e)) return;
    const why = e.why;
    const guessed = why === "guessed" || why === "missed";
    const sp = { name: e.spyName || "", found: why === "caught" || guessed };
    if (guessed) sp.guess = { text: "", ok: why === "guessed" };
    if (e.winner === "void") e.void = why || "few";
    e.spies = [sp];
    e.accused = why === "wrong" && e.accusedName ? [e.accusedName] : [];
    e.k = 1;
    e.legacy = true;
    delete e.winner; delete e.spyName; delete e.why; delete e.accusedName;
  });
  if (legacy && room.status === "playing" && room.phase === "result" && room.recordedDraw == null) {
    const st = roundStatus(room);
    if (st === "final" || st === "void") room.recordedDraw = draw;
  }
  // Manches comptées (hors annulées) : base repliée + entrées non annulées du journal, après conversion de l'ancien format (e.void est alors posé).
  if (!Number.isInteger(room.scored)) room.scored = (room.base.found || 0) + (room.base.hidden || 0) + room.log.filter((e) => !e.void).length;
  room.v = 2;
  return room;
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
  const own = d.spies.includes(player.id) ? d.other.name : d.agents.name;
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
  if (removed && (room.phase === "talk" || room.phase === "vote") && (d.spies.includes(removed) || act.length < MIN_PLAYERS)) {
    const gone = room.players.find((p) => p.id === removed);
    if (d.spies.includes(removed)) room.void = { reason: gone && gone.gone === "kicked" ? "spy-kicked" : "spy-left", who: removed };
    else room.void = { reason: "few" };
    room.phase = "result";
    room.guesses = {};
    room.pending = null;
    room.turn = null;
    record(room);
    return;
  }
  const isGone = (id) => { const p = room.players.find((x) => x.id === id); return !p || Boolean(p.gone); };
  if (room.phase === "vote") {
    // Seuls les bulletins complets restent : un départ (ou un nombre de votes qui change) les invalide.
    const need = needVotes(room);
    Object.keys(room.votes).forEach((by) => {
      const b = room.votes[by];
      if (isGone(by) || !Array.isArray(b) || b.length !== need || b.some(isGone)) delete room.votes[by];
    });
    if (allVoted(room)) closeVote(room);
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
    // Un espion démasqué qui s'en va voit sa réponse comptée fausse ; sans juge, toutes les réponses en attente sont fausses.
    const gs = room.guesses || (room.guesses = {});
    if (removed && gs[removed] && gs[removed].ok === null) gs[removed].ok = false;
    if (!judgeOf(room)) Object.values(gs).forEach((g) => { if (g.ok === null) g.ok = false; });
    record(room);
  }
}

function allVoted(room) {
  const act = active(room), need = needVotes(room);
  return act.length > 0 && act.every((p) => ballotOf(room, p.id).length === need);
}

// Tous les bulletins sont complets : résultat. Spyfall : chaque espion démasqué devra écrire sa réponse.
function closeVote(room) {
  room.phase = "result";
  room.guesses = {};
  if (modeOf(room) === "spyfall") {
    const judge = judgeOf(room);
    tally(room).found.forEach((id) => { room.guesses[id] = { text: "", ok: judge ? null : false }; });
  }
  record(room);
}

function vote(room, player, targets) {
  requirePlaying(room);
  if (room.phase !== "vote") throw new GameError(409, "Le vote n'est pas ouvert.");
  const list = (Array.isArray(targets) ? targets : [targets]).map(String);
  if (list.length > MAX_PLAYERS) throw new GameError(400, "Vote pour un autre joueur.");
  if (list.includes(player.id)) throw new GameError(400, "Tu ne peux pas voter contre toi.");
  const act = active(room);
  if (list.some((t) => !act.some((p) => p.id === t))) throw new GameError(400, "Vote pour un autre joueur.");
  if (new Set(list).size !== list.length) throw new GameError(400, "Tu ne peux pas voter deux fois contre le même joueur.");
  const need = needVotes(room);
  if (list.length !== need) throw new GameError(400, need > 1 ? "Il te faut exactement " + need + " votes." : "Vote pour un autre joueur.");
  room.votes[player.id] = list;
  if (allVoted(room)) closeVote(room);
}

// Un espion démasqué écrit sa propre réponse, une seule fois (que seuls le juge et lui voient).
function guessText(room, player, text) {
  requirePlaying(room);
  if (modeOf(room) === "undercover") throw new GameError(409, "Pas de réponse à deviner en mode Undercover.");
  if (room.phase !== "result") throw new GameError(409, "Ce n'est pas le moment.");
  if (room.void) throw new GameError(409, "La manche a été annulée.");
  const g = (room.guesses || {})[player.id];
  if (!g) throw new GameError(403, "Tu n'as pas de réponse à donner.");
  if (g.ok !== null) throw new GameError(409, "Ta réponse a déjà été jugée.");
  if (g.text) throw new GameError(409, "Tu as déjà donné ta réponse.");
  const t = cleanText(text, 60);
  if (!t) throw new GameError(400, "Écris ta réponse.");
  g.text = t;
}

// Le juge valide (Bonne réponse) ou refuse (Mauvaise réponse) la réponse d'un espion démasqué, un espion à la fois.
function guess(room, player, target, found) {
  requirePlaying(room);
  if (modeOf(room) === "undercover") throw new GameError(409, "Pas de réponse à deviner en mode Undercover.");
  if (room.phase !== "result") throw new GameError(409, "Ce n'est pas le moment.");
  if (room.void) throw new GameError(409, "La manche a été annulée.");
  const gs = room.guesses || {}, ids = Object.keys(gs);
  if (!ids.length) throw new GameError(409, "Aucun espion n'a été démasqué.");
  const pend = ids.filter((id) => gs[id].ok === null);
  let id = target;
  if (!id) {
    if (pend.length === 1) id = pend[0];
    else if (pend.length > 1) throw new GameError(400, "Choisis quelle réponse valider.");
    else if (!pend.length) throw new GameError(409, "Le résultat est déjà donné.");
  }
  if (!id || !gs[id]) throw new GameError(400, "Ce joueur n'a pas de réponse à valider.");
  if (gs[id].ok !== null) throw new GameError(409, "Le résultat est déjà donné.");
  const judge = judgeOf(room);
  if (!judge || player.id !== judge.id) throw new GameError(403, judge ? "C'est " + judge.name + " qui valide les réponses des espions." : "Personne ne peut valider la réponse.");
  if (found === true && !gs[id].text && !gs[id].oral) {
    const sp = room.players.find((p) => p.id === id);
    throw new GameError(409, (sp ? sp.name : "L'espion") + " n'a pas encore écrit sa réponse.");
  }
  gs[id].ok = found === true;
  record(room);
}

function next(room, player) {
  requirePlaying(room);
  requireHost(room, player);
  const st = roundStatus(room);
  if (st !== "final" && st !== "void") throw new GameError(409, "La manche n'est pas terminée.");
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

// Ce que voit un joueur : jamais les secrets, jamais la carte des autres, les espions seulement au résultat.
function legacyBase(room) {
  const base = { spy: 0, agents: 0 };
  Object.values(room.history || {}).forEach((w) => { if (w in base) base[w] += 1; });
  return base;
}

function view(room, viewer, now) {
  now = now == null ? Date.now() : now;
  const pub = {
    code: room.code, status: room.status, round: room.round, phase: room.phase, mode: modeOf(room), off: under.cleanOff(room.off), themes: cards.themeIds(themesOf(room)), mask: cards.legacyMask(themesOf(room)), weights: room.weights || null,
    hostId: room.hostId, players: room.players.map((p) => ({ id: p.id, name: p.name, online: !p.gone && (p.seen == null || now - p.seen < OFFLINE_MS), gone: p.gone || null })),
    minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS, spyCount: spyCount(room.players.length), updatedAt: room.updatedAt || room.createdAt,
    totals: { found: 0, hidden: 0 },
    history: [], board: [],
    build: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "local",
  };
  const base = room.base || legacyBase(room);
  pub.totals = { found: base.found !== undefined ? base.found : (base.agents || 0), hidden: base.hidden !== undefined ? base.hidden : (base.spy || 0) };
  (room.log || []).forEach((e) => { const t = entryTotals(e); pub.totals.found += t.found; pub.totals.hidden += t.hidden; });
  pub.scored = room.scored || 0;
  pub.history = (room.log || []).slice(-20);
  pub.board = Object.values(room.stats || {}).map((s) => ({ name: s.name, played: s.played, points: s.points !== undefined ? s.points : (s.wins || 0), spy: s.spy }))
    .sort((a, b) => b.points - a.points || a.played - b.played || a.name.localeCompare(b.name));
  if (viewer) pub.me = { id: viewer.id, name: viewer.name, isHost: viewer.id === room.hostId };
  if (room.status !== "playing") return pub;

  const uc = modeOf(room) === "undercover";
  const d = roundDeal(room);
  pub.spyCount = d.k;
  pub.roundIds = (d.ids && d.ids.length) ? d.ids.slice() : room.players.map((p) => p.id);
  pub.first = d.first;
  pub.turn = room.turn || d.first;
  pub.lastAsker = room.lastAsker || null;
  pub.asks = uc ? [] : (room.asks || []);
  pub.pending = uc ? null : (room.pending || null);
  if (uc) pub.words = room.words || [];
  pub.questions = questionCounts(room);
  pub.questionsPerPlayer = QUESTIONS;
  const need = needVotes(room);
  pub.votesNeeded = need;
  pub.voted = Object.keys(room.votes || {}).filter((id) => ballotOf(room, id).length === need);
  if (viewer) {
    pub.me.votes = ballotOf(room, viewer.id);
    const isSpy = d.spies.includes(viewer.id);
    if (uc) {
      const c = isSpy ? d.other : d.agents;
      pub.me.card = { cat: "P", name: c.name, anime: c.univers };
    } else pub.me.card = isSpy
      ? { spy: true, cat: d.target.cat, kind: d.target.kind, theme: d.target.kind === "anime" ? null : d.target.anime }
      : { spy: false, cat: d.target.cat, name: d.target.name, anime: d.target.anime };
  }
  if (room.phase === "result") {
    const status = roundStatus(room), pending = status === "pending", isVoid = status === "void";
    const t = tally(room);
    const judge = uc ? null : judgeOf(room);
    const vid = viewer ? viewer.id : null;
    const isJudge = Boolean(vid && judge && judge.id === vid);
    const votes = {};
    if (!isVoid) Object.keys(room.votes || {}).forEach((by) => { votes[by] = ballotOf(room, by); });
    const res = pub.result = {
      status, void: room.void ? { reason: room.void.reason, who: room.void.who || null } : null,
      spies: pending ? t.found.slice() : d.spies.slice(), found: isVoid ? [] : t.found, accused: isVoid ? [] : t.accused, tied: isVoid || pending ? [] : t.tied,
      tiePending: pending && t.tied.length > 0, noSpy: Boolean(d.nospy),
      counts: isVoid ? {} : t.counts, votes, points: roundPoints(room), guesses: [],
      judgeId: pending && judge ? judge.id : null,
    };
    const gs = room.guesses || {};
    Object.keys(gs).forEach((id) => {
      const g = gs[id], judged = g.ok === true || g.ok === false;
      const o = { id, state: judged ? "judged" : (g.text ? "written" : "waiting") };
      if (!pending || isJudge || vid === id) o.text = g.text || "";
      if (judged && (!pending || isJudge)) o.ok = g.ok;
      res.guesses.push(o);
    });
    if (uc) res.pair = { agents: { name: d.agents.name, univers: d.agents.univers }, spy: { name: d.other.name, univers: d.other.univers } };
    else if (!pending || (viewer && !d.spies.includes(viewer.id))) res.answer = { cat: d.target.cat, name: d.target.name, anime: d.target.anime };
  }
  return pub;
}

module.exports = {
  GameError, MIN_PLAYERS, MAX_PLAYERS, randomCode, newRoom, findPlayer, join, comeBack, leave, kick, takeHost, judgeOf, active, upgrade, settle, setMode, setMask, setOff, start, _pickPairStateful: pickPairStateful, _pickCardStateful: pickCardStateful,
  ask, answer, skip, say, vote, guess, guessText, next, backToLobby, view, deal, roundDeal, dealUndercover, modeOf, tally, spyCount, foundSet, needVotes, roundStatus, roundPoints, _noSpyRoll: noSpyRoll,
};
