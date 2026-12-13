// Accès Redis (Upstash REST). En local, SPYFALL_MEMORY=1 remplace Redis par une Map pour les tests.
const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

// Compare-and-set : n'écrit que si la valeur n'a pas changé depuis la lecture.
const CAS = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 else return 0 end";

// Présence : lecture du salon et du hash de présence en un seul appel, écriture d'un champ avec expiration.
const READ = "return {redis.call('GET',KEYS[1]),redis.call('HGETALL',KEYS[2])}";
const SEEN = "redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]) redis.call('EXPIRE',KEYS[1],ARGV[3]) return 1";

const memory = new Map();
const hashes = new Map();
const flat = (h) => { const out = []; if (h) for (const [f, v] of h) out.push(f, v); return out; };
function memoryCmd(args) {
  const [name, ...rest] = args;
  const op = String(name).toUpperCase();
  if (op === "GET") return memory.has(rest[0]) ? memory.get(rest[0]) : null;
  if (op === "SET") {
    const [key, value, ...opts] = rest;
    if (opts.map(String).map((o) => o.toUpperCase()).includes("NX") && memory.has(key)) return null;
    memory.set(key, value);
    return "OK";
  }
  if (op === "DEL") { const a = memory.delete(rest[0]); const b = hashes.delete(rest[0]); return a || b ? 1 : 0; }
  if (op === "HGETALL") return flat(hashes.get(rest[0]));
  if (op === "HSET") {
    const [key, ...fv] = rest;
    if (!hashes.has(key)) hashes.set(key, new Map());
    let added = 0;
    for (let i = 0; i + 1 < fv.length; i += 2) { if (!hashes.get(key).has(String(fv[i]))) added++; hashes.get(key).set(String(fv[i]), String(fv[i + 1])); }
    return added;
  }
  if (op === "EXPIRE") return 1;
  if (op === "EVAL") {
    const [script, , k1, a1, a2] = rest;
    if (script === CAS) {
      if (memory.get(k1) === a1) { memory.set(k1, a2); return 1; }
      return 0;
    }
    if (script === READ) {
      const k2 = rest[3];
      return [memory.has(k1) ? memory.get(k1) : null, flat(hashes.get(k2))];
    }
    if (script === SEEN) {
      if (!hashes.has(k1)) hashes.set(k1, new Map());
      hashes.get(k1).set(String(a1), String(a2));
      return 1;
    }
    throw new Error("Script non simulé");
  }
  throw new Error("Commande non simulée : " + op);
}

function configured() {
  return process.env.SPYFALL_MEMORY === "1" || Boolean(URL && TOKEN);
}

async function cmd(...args) {
  if (process.env.SPYFALL_MEMORY === "1") return memoryCmd(args);
  const res = await fetch(URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const data = await res.json();
  if (data.error) throw new Error("Redis : " + data.error);
  return data.result;
}

module.exports = { cmd, configured, CAS, READ, SEEN };
