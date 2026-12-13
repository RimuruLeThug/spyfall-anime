/* Spyfall Anime, mode Undercover : univers et paires de personnages, partagés entre la page et l'API.
   Une paire = deux personnages proches. Les agents reçoivent l'un, l'espion reçoit l'autre (sans le savoir).
   u : un univers (paire du même univers) ou deux (crossover : a vient de u[0], b de u[1]).
   Une paire du même univers est en jeu si son univers est coché.
   Une paire crossover est en jeu si la case « Crossovers » ET ses deux univers sont cochés.
   off : liste des ids décochés par l'host (ids d'univers, et "crossover" pour la case Crossovers). */
(function (root) {
var C = (typeof module !== "undefined" && module.exports) ? require("./cards.js") : root.SpyfallCards;

var CROSSOVER = "crossover";

var UNIVERS = [
 // Animés
 {id:"7ds",name:"Seven Deadly Sins",kind:"anime"},
 {id:"aot",name:"L'Attaque des Titans",kind:"anime"},
 {id:"bleach",name:"Bleach",kind:"anime"},
 {id:"bluelock",name:"Blue Lock",kind:"anime"},
 {id:"csm",name:"Chainsaw Man",kind:"anime"},
 {id:"dandadan",name:"Dandadan",kind:"anime"},
 {id:"db",name:"Dragon Ball",kind:"anime"},
 {id:"dn",name:"Death Note",kind:"anime"},
 {id:"ds",name:"Demon Slayer",kind:"anime"},
 {id:"fma",name:"Fullmetal Alchemist",kind:"anime"},
 {id:"frieren",name:"Frieren",kind:"anime"},
 {id:"ft",name:"Fairy Tail",kind:"anime"},
 {id:"geass",name:"Code Geass",kind:"anime"},
 {id:"haikyu",name:"Haikyu!!",kind:"anime"},
 {id:"hxh",name:"Hunter x Hunter",kind:"anime"},
 {id:"jjk",name:"Jujutsu Kaisen",kind:"anime"},
 {id:"jojo",name:"JoJo's Bizarre Adventure",kind:"anime"},
 {id:"mha",name:"My Hero Academia",kind:"anime"},
 {id:"naruto",name:"Naruto",kind:"anime"},
 {id:"op",name:"One Piece",kind:"anime"},
 {id:"opm",name:"One Punch Man",kind:"anime"},
 {id:"pkmn",name:"Pokémon",kind:"anime"},
 {id:"sao",name:"Sword Art Online",kind:"anime"},
 {id:"solo",name:"Solo Leveling",kind:"anime"},
 {id:"sxf",name:"Spy x Family",kind:"anime"},
 {id:"tg",name:"Tokyo Ghoul",kind:"anime"},
 // Jeux vidéo
 {id:"amongus",name:"Among Us",kind:"jeu"},
 {id:"ac",name:"Assassin's Creed",kind:"jeu"},
 {id:"brawl",name:"Brawl Stars",kind:"jeu"},
 {id:"cr",name:"Clash Royale",kind:"jeu"},
 {id:"souls",name:"Dark Souls",kind:"jeu"},
 {id:"elden",name:"Elden Ring",kind:"jeu"},
 {id:"ff7",name:"Final Fantasy VII",kind:"jeu"},
 {id:"fortnite",name:"Fortnite",kind:"jeu"},
 {id:"genshin",name:"Genshin Impact",kind:"jeu"},
 {id:"gow",name:"God of War",kind:"jeu"},
 {id:"gta",name:"GTA V",kind:"jeu"},
 {id:"hsr",name:"Honkai: Star Rail",kind:"jeu"},
 {id:"kh",name:"Kingdom Hearts",kind:"jeu"},
 {id:"lol",name:"League of Legends",kind:"jeu"},
 {id:"mgs",name:"Metal Gear Solid",kind:"jeu"},
 {id:"minecraft",name:"Minecraft",kind:"jeu"},
 {id:"mk",name:"Mortal Kombat",kind:"jeu"},
 {id:"ow",name:"Overwatch",kind:"jeu"},
 {id:"p5",name:"Persona 5",kind:"jeu"},
 {id:"rdr2",name:"Red Dead Redemption 2",kind:"jeu"},
 {id:"re",name:"Resident Evil",kind:"jeu"},
 {id:"sonic",name:"Sonic",kind:"jeu"},
 {id:"sf",name:"Street Fighter",kind:"jeu"},
 {id:"mario",name:"Super Mario",kind:"jeu"},
 {id:"tekken",name:"Tekken",kind:"jeu"},
 {id:"zelda",name:"The Legend of Zelda",kind:"jeu"},
 {id:"witcher",name:"The Witcher",kind:"jeu"},
 {id:"undertale",name:"Undertale",kind:"jeu"},
 {id:"valorant",name:"Valorant",kind:"jeu"}
];

function P(u, a, b) { return {u: u.split(" "), a: a, b: b}; }

var PAIRS = [
 // ---------- Animés ----------
 P("db","Son Goku","Vegeta"), P("db","Krilin","Yamcha"), P("db","Son Gohan","Trunks"), P("db","Piccolo","Cell"), P("db","Vegeta","Freezer"),
 P("naruto","Naruto Uzumaki","Sasuke Uchiha"), P("naruto","Sasuke Uchiha","Itachi Uchiha"), P("naruto","Kakashi Hatake","Itachi Uchiha"), P("naruto","Pain","Madara Uchiha"), P("naruto","Hinata Hyuga","Sakura Haruno"),
 P("op","Monkey D. Luffy","Roronoa Zoro"), P("op","Monkey D. Luffy","Portgas D. Ace"), P("op","Roronoa Zoro","Sanji"), P("op","Shanks","Barbe Blanche"), P("op","Trafalgar Law","Eustass Kid"),
 P("pkmn","Sacha","Pierre"), P("pkmn","Sacha","Ondine"), P("pkmn","Jessie","James"), P("pkmn","Mewtwo","Mew"), P("pkmn","Pikachu","Évoli"),
 P("dn","Light Yagami","L Lawliet"), P("dn","Light Yagami","Ryuk"), P("dn","L Lawliet","Near"), P("dn","Mello","Near"),
 P("fma","Edward Elric","Alphonse Elric"), P("fma","Roy Mustang","Scar"), P("fma","Lust","Envy"),
 P("aot","Eren Jäger","Livaï Ackerman"), P("aot","Mikasa Ackerman","Annie Leonhart"), P("aot","Reiner Braun","Bertholdt Hoover"), P("aot","Eren Jäger","Zeke Jäger"),
 P("jjk","Yuji Itadori","Megumi Fushiguro"), P("jjk","Satoru Gojo","Suguru Geto"), P("jjk","Satoru Gojo","Ryomen Sukuna"), P("jjk","Maki Zen'in","Nobara Kugisaki"),
 P("mha","Izuku Midoriya","Katsuki Bakugo"), P("mha","Shoto Todoroki","Dabi"), P("mha","All Might","All For One"), P("mha","Tenya Iida","Shoto Todoroki"),
 P("csm","Denji","Power"), P("csm","Denji","Aki Hayakawa"),
 P("geass","Lelouch","Suzaku Kururugi"), P("geass","Lelouch","C.C."), P("geass","Charles zi Britannia","Lelouch"),
 P("dandadan","Momo Ayase","Okarun"),
 P("ds","Tanjiro Kamado","Nezuko Kamado"), P("ds","Zenitsu Agatsuma","Inosuke Hashibira"), P("ds","Muzan Kibutsuji","Kokushibo"), P("ds","Akaza","Kokushibo"),
 P("frieren","Frieren","Fern"), P("frieren","Frieren","Himmel"), P("frieren","Stark","Eisen"),
 P("ft","Natsu Dragneel","Grey Fullbuster"), P("ft","Erza Scarlett","Mirajane Strauss"), P("ft","Natsu Dragneel","Gajeel Redfox"),
 P("hxh","Gon Freecss","Killua Zoldyck"), P("hxh","Gon Freecss","Ging Freecss"), P("hxh","Hisoka","Illumi Zoldyck"), P("hxh","Hisoka","Chrollo Lucilfer"),
 P("jojo","Jotaro Kujo","Dio Brando"), P("jojo","Jonathan Joestar","Joseph Joestar"), P("jojo","Jotaro Kujo","Joseph Joestar"),
 P("solo","Sung Jin-Woo","Cha Hae-In"), P("solo","Sung Jin-Woo","Igris"),
 P("7ds","Meliodas","Ban"), P("7ds","Meliodas","Escanor"), P("7ds","Ban","Escanor"),
 P("sao","Kirito","Asuna"), P("sao","Asuna","Sinon"), P("sao","Kirito","Klein"),
 P("tg","Ken Kaneki","Touka Kirishima"), P("tg","Ken Kaneki","Rize Kamishiro"),
 P("bluelock","Yoichi Isagi","Meguru Bachira"), P("bluelock","Yoichi Isagi","Rin Itoshi"), P("bluelock","Yoichi Isagi","Michael Kaiser"), P("bluelock","Rin Itoshi","Michael Kaiser"),
 P("sxf","Loid Forger","Yor Forger"), P("sxf","Loid Forger","Anya Forger"),
 P("haikyu","Shoyo Hinata","Tobio Kageyama"), P("haikyu","Tetsuro Kuroo","Kenma Kozume"), P("haikyu","Toru Oikawa","Wakatoshi Ushijima"),
 P("bleach","Ichigo Kurosaki","Renji Abarai"), P("bleach","Ichigo Kurosaki","Byakuya Kuchiki"), P("bleach","Ichigo Kurosaki","Sosuke Aizen"), P("bleach","Byakuya Kuchiki","Kenpachi Zaraki"),
 P("dandadan","Okarun","Jiji"), P("dandadan","Momo Ayase","Aira Shiratori"),
 P("csm","Makima","Reze"), P("sxf","Yor Forger","Fiona Frost"), P("frieren","Frieren","Serie"),
 P("solo","Igris","Beru"), P("tg","Ken Kaneki","Kisho Arima"),
 // ---------- Jeux vidéo ----------
 P("lol","Jinx","Vi"), P("lol","Yasuo","Yone"), P("lol","Akali","Zed"),
 P("valorant","Jett","Reyna"), P("valorant","Phoenix","Raze"), P("valorant","Omen","Brimstone"),
 P("ow","Mercy","Ana"), P("ow","Widowmaker","Hanzo"), P("ow","Genji","Hanzo"),
 P("mario","Mario","Luigi"), P("mario","Bowser","Wario"), P("mario","Peach","Daisy"),
 P("sf","Ryu","Ken"), P("sf","Ryu","Akuma"), P("sf","Chun-Li","Cammy"),
 P("tekken","Jin Kazama","Kazuya Mishima"), P("tekken","King","Armor King"),
 P("mk","Scorpion","Sub-Zero"), P("mk","Sonya Blade","Kitana"), P("mk","Raiden","Liu Kang"),
 P("ff7","Cloud","Zack"), P("ff7","Cloud","Sephiroth"), P("ff7","Aerith","Tifa"), P("ff7","Sephiroth","Vincent"),
 P("kh","Sora","Roxas"), P("kh","Sora","Riku"), P("kh","Axel","Roxas"),
 P("genshin","Venti","Xiao"), P("genshin","Diluc","Kaeya"),
 P("hsr","Dan Heng","March 7th"), P("hsr","Himeko","Welt"),
 P("re","Leon Kennedy","Chris Redfield"), P("re","Jill Valentine","Claire Redfield"), P("re","Nemesis","Mr. X"),
 P("mgs","Solid Snake","Liquid Snake"), P("mgs","Solid Snake","Raiden"),
 P("gow","Kratos","Atreus"),
 P("witcher","Geralt de Riv","Vesemir"), P("witcher","Yennefer","Triss"),
 P("sonic","Sonic","Shadow"), P("sonic","Sonic","Tails"),
 P("ac","Ezio Auditore","Altaïr"), P("ac","Bayek","Kassandra"),
 P("gta","Michael","Trevor"), P("gta","Franklin","Michael"),
 P("minecraft","Steve","Alex"),
 P("fortnite","Skull Trooper","Ghoul Trooper"),
 P("souls","Ornstein","Smough"),
 P("p5","Joker","Akechi"),
 P("undertale","Sans","Papyrus"),
 P("brawl","Shelly","Colt"), P("brawl","Mortis","Crow"),
 P("cr","Sorcier électrique","Sorcier de glace"), P("cr","Prince","Prince noir"),
 P("gow","Kratos","Thor"), P("minecraft","Ender Dragon","Wither"), P("fortnite","Peely","Fishstick"), P("souls","Solaire","Siegmeyer"),
 P("p5","Joker","Ryuji Sakamoto"), P("p5","Ann Takamaki","Makoto Niijima"), P("undertale","Toriel","Asgore"), P("undertale","Undyne","Papyrus"),
 P("brawl","El Primo","Bull"), P("cr","P.E.K.K.A","Méga chevalier"), P("hsr","Kafka","Blade"), P("genshin","Zhongli","Shogun Raiden"),
 P("ac","Ezio Auditore","Edward Kenway"), P("witcher","Geralt de Riv","Ciri"), P("sonic","Shadow","Silver"), P("mgs","Raiden","Gray Fox"),
 P("re","Ada Wong","Jill Valentine"), P("ow","Reaper","Soldier: 76"), P("valorant","Sova","Cypher"),
 P("amongus","Ingénieur","Scientifique"), P("elden","Malenia","Radahn"), P("elden","Ranni","Melina"), P("elden","Godrick le Greffé","Margit"), P("rdr2","Arthur Morgan","John Marston"), P("rdr2","Dutch van der Linde","Hosea Matthews"), P("zelda","Link","Zelda"), P("zelda","Link","Ganondorf"), P("zelda","Zelda","Midona"), P("souls","Artorias","Ornstein"), P("souls","Gwyn","Nito"), P("fortnite","Midas","Meowscles"), P("gow","Zeus","Odin"), P("gow","Baldur","Thor"), P("gta","Trevor","Franklin"), P("gta","Franklin","Lamar"), P("minecraft","Creeper","Enderman"), P("minecraft","Zombie","Squelette"), P("tekken","Paul Phoenix","Marshall Law"), P("mario","Wario","Waluigi"), P("lol","Garen","Darius"), P("lol","Thresh","Blitzcrank"), P("kh","Kairi","Naminé"), P("sf","Zangief","E. Honda"),
 // ---------- Crossovers ----------
 P("naruto op","Naruto Uzumaki","Monkey D. Luffy"), P("db op","Son Goku","Monkey D. Luffy"), P("db sf","Son Goku","Ryu"), P("csm naruto","Denji","Naruto Uzumaki"),
 P("jjk naruto","Satoru Gojo","Kakashi Hatake"), P("dn geass","Light Yagami","Lelouch"), P("db naruto","Vegeta","Sasuke Uchiha"), P("mha db","Katsuki Bakugo","Vegeta"), P("naruto tekken","Sasuke Uchiha","Jin Kazama"), P("jojo ds","Dio Brando","Muzan Kibutsuji"), P("ds mha","Tanjiro Kamado","Izuku Midoriya"), P("ds op","Kyojuro Rengoku","Portgas D. Ace"), P("ds aot","Giyu Tomioka","Livaï Ackerman"), P("sxf aot","Yor Forger","Mikasa Ackerman"),
 P("jjk naruto","Megumi Fushiguro","Shikamaru Nara"), P("mha naruto","Shoto Todoroki","Gaara"), P("naruto bleach","Itachi Uchiha","Sosuke Aizen"), P("ow naruto","Hanzo","Itachi Uchiha"), P("naruto ff7","Madara Uchiha","Sephiroth"), P("naruto hxh","Orochimaru","Hisoka"), P("naruto op","Jiraiya","Silvers Rayleigh"), P("fma opm","Edward Elric","Genos"),
 P("bleach op","Byakuya Kuchiki","Dracule Mihawk"), P("pkmn db","Mewtwo","Cell"), P("mario zelda","Bowser","Ganondorf"), P("csm lol","Power","Jinx"), P("tg aot","Ken Kaneki","Eren Jäger"),
 P("fma op","Roy Mustang","Portgas D. Ace"), P("ff7 bleach","Cloud","Ichigo Kurosaki"), P("jjk tg","Yuji Itadori","Ken Kaneki"),
 P("mario sonic","Mario","Sonic"), P("mario sonic","Bowser","Docteur Robotnik"), P("sf mk","Ryu","Liu Kang"), P("tekken sf","Kazuya Mishima","Akuma"),
 P("gow witcher","Kratos","Geralt de Riv"), P("solo sao","Sung Jin-Woo","Kirito"), P("hxh naruto","Killua Zoldyck","Sasuke Uchiha"),
 P("p5 dn","Akechi","Light Yagami"), P("valorant lol","Jett","Yasuo"), P("valorant ow","Sova","Hanzo"), P("ft op","Natsu Dragneel","Monkey D. Luffy"),
 P("7ds mha","Escanor","All Might"), P("hsr genshin","Dan Heng","Xiao"),
 P("mario zelda","Peach","Zelda"), P("valorant ow","Sage","Mercy"), P("ow valorant","Reaper","Omen"), P("sonic db","Shadow","Vegeta")
];

var BY_ID = {};
UNIVERS.forEach(function (x) { BY_ID[x.id] = x; });
function univ(id) { return BY_ID[id]; }

// On ne garde que des ids connus (univers ou "crossover"), sans doublon.
function cleanOff(raw) {
  var out = [];
  (Array.isArray(raw) ? raw : []).forEach(function (id) { id = String(id); if ((BY_ID[id] || id === CROSSOVER) && out.indexOf(id) < 0) out.push(id); });
  return out;
}
function isCross(p) { return p.u.length > 1; }
function pool(off) {
  off = cleanOff(off);
  var noCross = off.indexOf(CROSSOVER) >= 0;
  return PAIRS.filter(function (p) {
    if (isCross(p) && noCross) return false;
    return p.u.every(function (id) { return off.indexOf(id) < 0; });
  });
}
// Tirage n° draw : ordre mélangé propre au salon, pas de répétition avant d'avoir vu toutes les paires.
function pickPair(off, seed, draw) {
  var all = pool(off);
  if (!all.length) return null;
  var order = C.shuffle(all, C.rng(seed + "|undercover"));
  return order[(draw - 1) % order.length];
}
// Les deux cartes d'une paire, chacune avec le nom de son univers.
function sides(p) {
  return [
    {name: p.a, univers: univ(p.u[0]).name},
    {name: p.b, univers: univ(p.u[p.u.length - 1]).name}
  ];
}
// Paires du même univers pour cet univers (pour le compteur de la case).
function pairsOf(id) { return PAIRS.filter(function (p) { return !isCross(p) && p.u[0] === id; }); }
function crossPairs() { return PAIRS.filter(isCross); }

var api = {CROSSOVER: CROSSOVER, UNIVERS: UNIVERS, PAIRS: PAIRS, univ: univ, cleanOff: cleanOff, isCross: isCross, pool: pool, pickPair: pickPair, sides: sides, pairsOf: pairsOf, crossPairs: crossPairs};
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SpyfallUndercover = api;
})(this);
