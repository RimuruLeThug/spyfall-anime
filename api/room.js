// API des salons : GET pour lire l'état, POST pour agir.
const { cmd, configured, CAS, READ, SEEN } = require("./_redis.js");
const game = require("./_game.js");

const TTL = 6 * 60 * 60; // un salon vit 6 h après sa dernière action
const key = (code) => "spyfall:room:" + code;
const seenKey = (code) => "spyfall:seen:" + code; // présence hors de la clé du salon : un GET n'invalide jamais une action

function cleanCode(raw) {
  const code = String(raw || "").toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 4) throw new game.GameError(400, "Le code fait 4 lettres, par exemple NEKO.");
  return code;
}

async function load(code) {
  const out = await cmd("EVAL", READ, "2", key(code), seenKey(code));
  const raw = out && out[0];
  if (!raw) throw new game.GameError(404, "Ce salon n'existe pas ou a expiré. Vérifie le code.");
  const room = game.upgrade(JSON.parse(raw)); // remet un ancien salon à la forme actuelle ; raw sert au contrôle d'écriture
  let hash = out[1] || {};
  if (Array.isArray(hash)) { const o = {}; for (let i = 0; i + 1 < hash.length; i += 2) o[hash[i]] = hash[i + 1]; hash = o; }
  for (const p of room.players) {
    const t = Number(hash[p.id]);
    if (t > (p.seen || 0)) p.seen = t;
  }
  return { raw, room };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Upstash REST est sans état : WATCH/MULTI ne peut pas encadrer lecture-calcul-écriture ; le CAS Lua en est
// l'équivalent atomique. Sans verrou : un CAS raté signifie qu'un autre écrivain a gagné. La présence étant
// hors de la clé, seules les vraies actions se disputent (15 joueurs au plus), donc 20 essais espacés
// au hasard suffisent ; le client retente encore 3 fois sur « busy ».
async function update(code, change) {
  const ATTEMPTS = 20;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    if (attempt >= 1) await sleep(Math.random() * Math.min(200, 20 * 2 ** Math.min(attempt, 4)));
    const { raw, room } = await load(code);
    const result = change(room);
    room.updatedAt = Date.now();
    const ok = await cmd("EVAL", CAS, "1", key(code), raw, JSON.stringify(room), String(TTL));
    if (Number(ok) === 1) return { room, result };
  }
  const err = new game.GameError(503, "Trop d'actions en même temps. Réessaie.");
  err.reason = "busy";
  throw err;
}

// Présence : au plus une écriture toutes les 5 s par joueur, dans le hash de présence (jamais la clé du salon),
// avec la durée de vie restante du salon.
async function touch(room, viewer) {
  const now = Date.now();
  if (viewer.seen && now - viewer.seen < 5000) return;
  const ex = TTL - Math.floor((now - (room.updatedAt || room.createdAt || now)) / 1000);
  viewer.seen = now;
  if (ex <= 0) return;
  try {
    await cmd("EVAL", SEEN, "1", seenKey(room.code), viewer.id, String(now), String(ex));
  } catch (e) { /* au mieux */ }
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function handle(req) {
  if (!configured()) throw new game.GameError(503, "La base de données du jeu n'est pas encore branchée.");

  if (req.method === "GET") {
    const q = new URL(req.url, "http://x").searchParams;
    const { room } = await load(cleanCode(q.get("code")));
    let viewer = null;
    if (q.get("id")) {
      viewer = game.findPlayer(room, q.get("id"), q.get("secret"));
      await touch(room, viewer);
    }
    return game.view(room, viewer);
  }

  if (req.method !== "POST") throw new game.GameError(405, "Méthode non gérée.");
  const body = await readBody(req);
  const action = body.action;

  if (action === "create") {
    for (let i = 0; i < 10; i++) {
      const code = game.randomCode();
      const { room, player } = game.newRoom(code, body.name, Array.isArray(body.themes) ? body.themes : body.mask, body.weights, body.mode, body.off);
      room.updatedAt = Date.now();
      const ok = await cmd("SET", key(code), JSON.stringify(room), "NX", "EX", String(TTL));
      if (ok) return { id: player.id, secret: player.secret, state: game.view(room, player) };
    }
    throw new game.GameError(503, "Impossible de créer un salon. Réessaie.");
  }

  const code = cleanCode(body.code);

  if (action === "join") {
    const now = Date.now();
    const { room, result: player } = await update(code, (room) => {
      if (body.id && body.secret) {
        const back = room.players.find((p) => p.id === body.id && p.secret === body.secret);
        if (back) return game.comeBack(room, back, now);
      }
      return game.join(room, body.name, now);
    });
    return { id: player.id, secret: player.secret, state: game.view(room, player) };
  }

  const { room } = await update(code, (room) => {
    const me = game.findPlayer(room, body.id, body.secret);
    me.seen = Date.now();
    switch (action) {
      case "leave": return game.leave(room, me);
      case "kick": return game.kick(room, me, String(body.target || ""));
      case "takeHost": return game.takeHost(room, me, Date.now());
      case "setMode": return game.setMode(room, me, body.mode);
      case "setMask": return game.setMask(room, me, Array.isArray(body.themes) ? body.themes : body.mask, body.weights);
      case "setOff": return game.setOff(room, me, body.off);
      case "start": return game.start(room, me);
      case "ask": return game.ask(room, me, String(body.target || ""), body.question);
      case "say": return game.say(room, me, body.word);
      case "answer": return game.answer(room, me, body.yes === true);
      case "skip": return game.skip(room, me);
      case "toVote": throw new game.GameError(409, "Le vote s'ouvre tout seul quand chacun a joué ses 2 tours.");
      case "vote": return game.vote(room, me, Array.isArray(body.targets) ? body.targets.map(String) : [String(body.target || "")]);
      case "guessText": return game.guessText(room, me, body.text);
      case "guess": return game.guess(room, me, String(body.target || ""), body.found === true);
      case "next": return game.next(room, me);
      case "lobby": return game.backToLobby(room, me);
      default: throw new game.GameError(400, "Action inconnue.");
    }
  });
  if (action === "leave") return { left: true };
  return { state: game.view(room, room.players.find((p) => p.id === body.id)) };
}

module.exports = async (req, res) => {
  try {
    send(res, 200, await handle(req));
  } catch (err) {
    if (err instanceof game.GameError) return send(res, err.status, err.reason ? { error: err.message, reason: err.reason } : { error: err.message });
    if (err instanceof SyntaxError) return send(res, 400, { error: "Requête illisible." });
    console.error(err);
    send(res, 500, { error: "Le serveur a eu un problème. Réessaie dans un instant." });
  }
};
