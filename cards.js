/* Spyfall Anime : cartes et tirage, partagés entre la page et l'API. */
(function (root) {
var ANIME = [
 {id:"csm",name:"Chainsaw Man",
  L:["L'Enfer","L'appartement d'Aki","Les bureaux de la Sécurité publique"],
  O:["La cordelette de Denji"],
  G:["La 4e section spéciale de la Sécurité publique"],
  P:["Denji", "Power", "Makima", "Aki Hayakawa", "Pochita"]},
 {id:"dn",name:"Death Note",
  L:["Le QG de la cellule d'enquête","Le monde des Shinigami","La chambre de Light"],
  O:["Le Death Note","Une pomme de Ryuk","Le paquet de chips"],
  G:["Les Shinigami"],
  P:["Light Yagami", "L", "Ryuk", "Misa Amane"]},
 {id:"ds",name:"Demon Slayer",
  L:["Le Train de l'Infini","Le Château Infini"],
  O:["Un sabre Nichirin","Le bambou de Nezuko","Le masque de sanglier d'Inosuke"],
  G:["Les Piliers","Les Lunes démoniaques"],
  P:["Tanjiro Kamado", "Nezuko Kamado", "Zenitsu Agatsuma", "Inosuke Hashibira", "Kyojuro Rengoku", "Muzan Kibutsuji"]},
 {id:"db",name:"Dragon Ball",
  L:["La Kame House","La planète Namek","La Salle de l'esprit et du temps","Le Tournoi des Arts Martiaux"],
  O:["Les Dragon Balls","Un scouter","Le nuage magique","Les haricots magiques"],
  G:["Les Saiyans","Les Nameks","Le Commando Ginyu","L'Armée du Ruban Rouge"],
  P:["Son Goku", "Vegeta", "Piccolo", "Freezer", "Bulma", "Krilin"]},
 {id:"ft",name:"Fairy Tail",
  L:["La ville de Magnolia","L'île Tenrō"],
  O:["Les clés célestes de Lucy"],
  G:["La guilde Fairy Tail","Les Dragon Slayers"],
  P:["Natsu Dragneel", "Lucy Heartfilia", "Happy", "Erza Scarlett", "Grey Fullbuster"]},
 {id:"fma",name:"Fullmetal Alchemist",
  L:[],
  O:["La pierre philosophale","L'armure d'Alphonse","La montre d'Alchimiste d'État"],
  G:["Les Homonculus"],
  P:["Edward Elric", "Alphonse Elric", "Roy Mustang", "Winry Rockbell"]},
 {id:"hxh",name:"Hunter x Hunter",
  L:["L'examen de Hunter","Greed Island","La Tour Céleste","Yorknew City"],
  O:["La licence de Hunter","Les yeux écarlates"],
  G:["La Brigade fantôme","La famille Zoldyck","Les Fourmis-Chimères"],
  P:["Gon Freecss", "Killua Zoldyck", "Kurapika", "Hisoka", "Leorio"]},
 {id:"jjk",name:"Jujutsu Kaisen",
  L:["L'École d'exorcisme de Tokyo","Shibuya","Shinjuku","Le Culling Game"],
  O:["Un doigt de Sukuna","Le bandeau de Gojo"],
  G:["Le clan Zen'in","Les Fléaux"],
  P:["Yuji Itadori", "Satoru Gojo", "Megumi Fushiguro", "Nobara Kugisaki", "Ryomen Sukuna","Kenjaku"]},
 {id:"mha",name:"My Hero Academia",
  L:["Le lycée Yuei"],
  O:[],
  G:["La Ligue des Super-vilains","La Seconde A"],
  P:["Izuku Midoriya", "All Might", "Katsuki Bakugo", "Shoto Todoroki"]},
 {id:"naruto",name:"Naruto",
  L:["Konoha","Ichiraku Ramen"],
  O:["Le bandeau frontal","Un kunai","Le Paradis du Batifolage"],
  G:["L'Akatsuki","L'Équipe 7"],
  P:["Naruto Uzumaki", "Sasuke Uchiha", "Sakura Haruno", "Kakashi Hatake", "Itachi Uchiha"]},
 {id:"op",name:"One Piece",
  L:["Le Thousand Sunny","Marineford","Impel Down","Le pays des Wa"],
  O:["Le chapeau de paille","Un fruit du démon","Le One Piece","Un avis de recherche"],
  G:["L'équipage du Chapeau de paille","La Marine","Les Quatre Empereurs","Les Sept Grands Corsaires"],
  P:["Monkey D. Luffy", "Roronoa Zoro", "Nami", "Sanji", "Tony Tony Chopper"]},
 {id:"opm",name:"One Punch Man",
  L:[],
  O:[],
  G:["La classe S"],
  P:["Saitama", "Genos", "Tatsumaki", "Garou"]},
 {id:"pkmn",name:"Pokémon",
  L:["Bourg Palette","Le Centre Pokémon","Une arène Pokémon","La Ligue Pokémon"],
  O:["Une Poké Ball","Le Pokédex","Un badge d'arène","La casquette de Sacha"],
  G:["La Team Rocket","Les champions d'arène"],
  P:["Sacha", "Pikachu", "Ondine", "Pierre", "Mewtwo"]},
 {id:"sao",name:"Sword Art Online",
  L:["Aincrad","Alfheim"],
  O:["Le NerveGear"],
  G:[],
  P:["Kirito", "Asuna", "Sinon"]},
 {id:"lol",name:"League of Legends",kind:"jeu",
  O:["La Larme de la déesse", "Le Sceptre de cristal de Rylai", "La Coiffe de Rabadon", "Le Sablier de Zhonya", "La Lame d'infini", "La Soif-de-sang", "La Lame du roi déchu", "La Force de la trinité", "L'Ange gardien", "L'Âme-volée de Mejai", "Le Cœur gelé", "La Cotte épineuse", "L'Armure de Warmog", "Le Visage spirituel", "Le Présage de Randuin", "La Plaque du mort", "L'Égide du feu solaire", "L'Hydre vorace", "L'Hydre titanesque", "Le Couperet noir", "La Lame fantôme de Youmuu", "Le Collecteur", "Le Pistolame Hextech", "Le Bâton de l'archange", "Manamune", "Le Bâton du vide", "Le Tourment de Liandry", "Le Voile de la banshee", "Morellonomicon", "Le Fléau de liche", "La Dent de Nashor", "L'Écho de Luden", "Le Bâton séculaire", "La Lame enragée de Guinsoo", "L'Ouragan de Runaan", "Le Danseur fantôme", "Le Cimeterre mercuriel", "Le Tueur de krakens", "Les Prestelames navori", "Le Rappel mortel", "Le Médaillon des Solari de fer", "La Balise de contrôle", "La Lame de Doran", "L'Anneau de Doran", "Le Bouclier de Doran", "La Potion de soin", "Les Chaussures de sorcier", "Les Jambières du berserker", "Les Bottes de mercure"],
  L:["Demacia", "Noxus", "Ionia", "Freljord", "Piltover", "Zaun", "Shurima", "Targon", "Bilgewater", "Les Îles obscures", "Bandle", "Ixtal", "Le Néant"],
  C:["Aatrox", "Ahri", "Akali", "Akshan", "Alistar", "Ambessa", "Amumu", "Anivia", "Annie", "Aphelios", "Ashe", "Aurelion Sol", "Aurora", "Azir", "Bard", "Bel'Veth", "Blitzcrank", "Brand", "Braum", "Briar", "Caitlyn", "Camille", "Cassiopeia", "Cho'Gath", "Corki", "Darius", "Diana", "Dr. Mundo", "Draven", "Ekko", "Elise", "Evelynn", "Ezreal", "Fiddlesticks", "Fiora", "Fizz", "Galio", "Gangplank", "Garen", "Gnar", "Gragas", "Graves", "Gwen", "Hecarim", "Heimerdinger", "Hwei", "Illaoi", "Irelia", "Ivern", "Janna", "Jarvan IV", "Jax", "Jayce", "Jhin", "Jinx", "K'Sante", "Kai'Sa", "Kalista", "Karma", "Karthus", "Kassadin", "Katarina", "Kayle", "Kayn", "Kennen", "Kha'Zix", "Kindred", "Kled", "Kog'Maw", "LeBlanc", "Lee Sin", "Leona", "Lillia", "Lissandra", "Locke", "Lucian", "Lulu", "Lux", "Malphite", "Malzahar", "Maokai", "Master Yi", "Mel", "Milio", "Miss Fortune", "Mordekaiser", "Morgana", "Naafiri", "Nami", "Nasus", "Nautilus", "Neeko", "Nidalee", "Nilah", "Nocturne", "Nunu et Willump", "Olaf", "Orianna", "Ornn", "Pantheon", "Poppy", "Pyke", "Qiyana", "Quinn", "Rakan", "Rammus", "Rek'Sai", "Rell", "Renata Glasc", "Renekton", "Rengar", "Riven", "Rumble", "Ryze", "Samira", "Sejuani", "Senna", "Seraphine", "Sett", "Shaco", "Shen", "Shyvana", "Singed", "Sion", "Sivir", "Skarner", "Smolder", "Sona", "Soraka", "Swain", "Sylas", "Syndra", "Tahm Kench", "Taliyah", "Talon", "Taric", "Teemo", "Thresh", "Tristana", "Trundle", "Tryndamere", "Twisted Fate", "Twitch", "Udyr", "Urgot", "Varus", "Vayne", "Veigar", "Vel'Koz", "Vex", "Vi", "Viego", "Viktor", "Vladimir", "Volibear", "Warwick", "Wukong", "Xayah", "Xerath", "Xin Zhao", "Yasuo", "Yone", "Yorick", "Yunara", "Yuumi", "Zaahen", "Zac", "Zed", "Zeri", "Ziggs", "Zilean", "Zoe", "Zyra"]},
 {id:"jojo",name:"JoJo's Bizarre Adventure",
  L:["Le manoir de DIO au Caire", "Morioh", "La prison de Green Dolphin Street"],
  O:["Le masque de pierre", "La Flèche à Stand", "Le rouleau compresseur de DIO"],
  G:["La famille Joestar", "Les Hommes du Pilier", "Passione", "L'équipe Bucciarati"],
  P:["Jonathan Joestar", "Joseph Joestar", "Jotaro Kujo", "DIO", "Jean-Pierre Polnareff", "Josuke Higashikata", "Yoshikage Kira", "Giorno Giovanna"]},
 {id:"aot",name:"L'Attaque des Titans",
  L:["Le Mur Maria", "Le district de Shiganshina", "L'île du Paradis"],
  O:["L'équipement tridimensionnel", "L'écharpe de Mikasa"],
  G:["Le Bataillon d'exploration"],
  P:["Eren Jäger", "Mikasa Ackerman", "Armin Arlert", "Livaï", "Erwin Smith", "Reiner Braun", "Annie Leonhart"]},
 {id:"solo",
  name:"Solo Leveling",
  L:["L'île de Jeju"],
  G:["L'armée des ombres"],
  P:["Sung Jin-Woo", "Igris", "Beru"]},
 {id:"frieren",
  name:"Frieren",
  P:["Frieren", "Fern", "Stark"]},
 {id:"dandadan",
  name:"Dandadan",
  O:["Les bijoux d'Okarun"],
  P:["Momo Ayase", "Okarun", "Mamie Turbo", "Seiko Ayase"]},
 {id:"tg",
  name:"Tokyo Ghoul",
  L:["L'Antique (le café)"],
  O:["Le masque de Kaneki"],
  G:["Le CCG", "L'Arbre Aogiri"],
  P:["Ken Kaneki", "Touka Kirishima", "Rize Kamishiro"]},
 {id:"7ds",
  name:"Seven Deadly Sins",
  G:["Les Sept Péchés capitaux"],
  P:["Meliodas", "Ban", "King", "Diane", "Escanor"]},
 {id:"geass",
  name:"Code Geass",
  P:["Lelouch", "C.C."]},
 {id:"fr",
  name:"Personnalités",
  kind:"people",
  F:["Squeezie", "Inoxtag", "Michou", "Tibo InShape", "Cyprien",  "Amixem", "Natoo", "Mister V", "ZeratoR", "Gotaga", "Kameto", "HugoDécrypte","Alderiate","Sardoche","Fildrong","Skyart", "Emmanuel Macron", "Jean-Luc Mélenchon", "Marine Le Pen", "Jordan Bardella", "Sébastien Lecornu", "François Hollande", "Nicolas Sarkozy", "Raphaël Glucksmann","Sarah Knafo","David Guiraud","Alice Cordier","Clémence Guetté","Rima Hassan","Antoine Léaument","Gabriel Attal","David Lisnard", "Édouard Philippe", "Kylian Mbappé", "Zinedine Zidane","Thierry Henry", "Antoine Griezmann", "Teddy Riner",  "Léon Marchand", "Victor Wembanyama", "Tony Parker", "Jean-Jacques Goldman", "Aya Nakamura", "Jul", "Ninho", "Orelsan", "Gims", "Louane", "Florent Pagny", "Omar Sy", "Jean Dujardin", "Cyril Hanouna","Pascal Praud","Nagui", "Thomas Pesquet", "Vincent Bolloré","Bernard Arnault","Xavier Niel","Donald Trump","Zohran Mamdani","Charlie Kirk","Quentin Deranque"]},
 {id:"objets",name:"Objets et lieux du quotidien",kind:"objects",
  L:["France Travail", "Tasty Crousty"],
  O:["La Xbox", "La Nintendo DS", "La PS5", "La Nintendo Switch", "La Game Boy", "La Wii", "La PlayStation 2", "L'iPhone", "Les AirPods", "Le Nokia 3310","Le Pirate Token", "La Joconde", "Le trophée de la Coupe du monde", "Le Ballon d'or", "La flamme olympique", "Le Rubik's Cube", "Le Monopoly", "Le Uno", "Les Lego", "La Barbie", "Les cartes Pokémon", "Le jeu d'échecs", "La baguette", "Le croissant", "Le Nutella", "Le Coca-Cola", "Le kebab", "La Twingo", "Le préservatif", "La brosse à dents", "La carte Vitale"]},
 {id:"mario",name:"Super Mario",kind:"jeu",
  L:["Le Royaume Champignon", "Le château de Peach", "Le château de Bowser", "La Route Arc-en-ciel"],
  O:["Un Super Champignon", "Une Super Étoile", "Une Fleur de feu", "La carapace bleue"],
  G:["Les Goombas", "Les Koopalings"],
  P:["Mario", "Luigi", "Peach", "Bowser", "Yoshi", "Toad", "Wario", "Donkey Kong"]},
 {id:"minecraft",name:"Minecraft",kind:"jeu",
  L:["Le Nether", "L'End", "Une forteresse du Nether", "Une mine abandonnée"],
  O:["La pioche en diamant", "L'établi", "Un bloc de TNT", "Un seau d'eau"],
  G:["Les villageois", "Les Piglins", "Les pillards"],
  P:["Steve", "Alex", "Creeper", "Enderman", "Ender Dragon", "Wither", "Zombie", "Squelette"]},
 {id:"zelda",name:"The Legend of Zelda",kind:"jeu",
  L:["Le château d'Hyrule", "Le village de Cocorico", "La montagne de la Mort", "La forêt Kokiri"],
  O:["La Triforce", "L'Épée de légende (Master Sword)", "Le bouclier hylien", "L'Ocarina du Temps"],
  G:["Les Zoras", "Les Gorons", "Les Gerudos"],
  P:["Link", "Zelda", "Ganondorf", "Navi", "Epona", "Midona", "Sidon", "Impa"]},
 {id:"fortnite",name:"Fortnite",kind:"jeu",
  L:["Tilted Towers", "Pleasant Park", "Retail Row", "Loot Lake"],
  O:["Le bus de combat", "Le planeur", "Un lama de ravitaillement", "Les V-Bucks"],
  G:["Les Sept"],
  P:["Jonesy", "Peely", "Fishstick", "Skull Trooper", "Midas", "Le Chevalier noir", "Raven"]},
 {id:"gta",name:"GTA V",kind:"jeu",
  L:["Los Santos", "Sandy Shores", "Le mont Chiliad", "Fort Zancudo", "Le Vanilla Unicorn"],
  O:["L'Oppressor Mk II", "Le tank Rhino", "Le téléphone iFruit"],
  G:["Les Ballas", "Les Families", "Les Lost MC"],
  P:["Michael", "Franklin", "Trevor", "Lamar", "Lester", "Chop"]},
 {id:"genshin",name:"Genshin Impact",kind:"jeu",
  L:["Mondstadt", "Liyue", "Inazuma", "Sumeru", "Fontaine"],
  O:["Un œil divin", "Les primo-gemmes", "Un Gnosis"],
  G:["Les Fatui", "Les Sept Archons", "L'Ordre de Favonius"],
  P:["Paimon", "Le Voyageur", "Venti", "Zhongli", "Shogun Raiden", "Diluc", "Hu Tao", "Furina"]},
 {id:"cr",name:"Clash Royale",kind:"jeu",
  L:["L'Arène légendaire", "Le Stade gobelin", "La tour du Roi"],
  O:["L'élixir", "Un coffre légendaire", "La Bûche", "La Boule de feu"],
  G:["L'armée de squelettes", "Le gang de gobelins", "Les barbares d'élite"],
  P:["Le Chevalier", "Le Prince", "P.E.K.K.A", "Le Chevaucheur de cochon", "Le Géant", "La Princesse", "Le Mineur", "Le Méga chevalier"]},
 {id:"valorant",name:"Valorant",kind:"jeu",
  L:["Ascent", "Bind", "Haven", "Split"],
  O:["Le Spike", "Le Vandal", "Le Phantom", "L'Operator"],
  G:["Le Protocole VALORANT"],
  P:["Jett", "Reyna", "Phoenix", "Raze", "Sage", "Sova", "Omen", "Cypher"]},
 {id:"ow",name:"Overwatch",kind:"jeu",
  L:["King's Row", "Hanamura", "Route 66", "Ilios"],
  O:["Le marteau de Reinhardt", "Une boîte de butin", "Le Caducée de Mercy"],
  G:["La Griffe", "Blackwatch"],
  P:["Tracer", "Mercy", "Genji", "Hanzo", "Widowmaker", "Reaper", "Winston", "D.Va"]},
 {id:"amongus",name:"Among Us",kind:"jeu",
  L:["Le Skeld", "Polus", "Mira HQ", "La cafétéria", "La salle électrique", "L'infirmerie"],
  O:["Le bouton d'urgence", "Un conduit d'aération", "Les câbles", "Le réacteur"],
  G:["L'équipage"],
  P:["L'Imposteur", "L'Équipier", "Le Fantôme", "Le Métamorphe", "L'Ingénieur", "Le Scientifique"]},
 {id:"sonic",name:"Sonic",kind:"jeu",
  L:["Green Hill Zone", "Angel Island", "Le Death Egg"],
  O:["Les anneaux", "Les Émeraudes du Chaos", "Les baskets rouges de Sonic"],
  G:["Les Chao", "La Team Chaotix", "Les Badniks"],
  P:["Sonic", "Tails", "Knuckles", "Amy Rose", "Shadow", "Silver", "Docteur Robotnik", "Metal Sonic"]},
 {id:"elden",name:"Elden Ring",kind:"jeu",
  L:["Nécrolimbe", "Le château de Voilorage", "Caelid", "L'Arbre-Monde"],
  O:["Le Cercle d'Elden", "La fiole de larmes écarlates", "Un site de grâce"],
  G:["Les Sans-éclat", "Les demi-dieux"],
  P:["Malenia", "Radahn", "Ranni", "Melina", "Godrick le Greffé", "Margit", "Blaidd", "Torrent"]},
 {id:"re",name:"Resident Evil",kind:"jeu",
  L:["Raccoon City", "Le manoir Spencer", "Le château Dimitrescu"],
  O:["L'herbe verte", "La machine à écrire", "Le virus T"],
  G:["Umbrella Corporation", "Les S.T.A.R.S.", "Les Ganados"],
  P:["Leon Kennedy", "Chris Redfield", "Jill Valentine", "Claire Redfield", "Ada Wong", "Albert Wesker", "Nemesis", "Lady Dimitrescu"]},
 {id:"ff7",name:"Final Fantasy VII",kind:"jeu",
  L:["Midgar", "Le Septième Ciel", "Nibelheim", "Le Gold Saucer"],
  O:["L'Épée broyeuse (Buster Sword)", "Une matéria", "La Masamune"],
  G:["Avalanche", "La Shinra", "Les Turks"],
  P:["Cloud", "Tifa", "Aerith", "Barret", "Sephiroth", "Zack", "Vincent", "Red XIII"]},
 {id:"witcher",name:"The Witcher",kind:"jeu",
  L:["Kaer Morhen", "Novigrad", "Skellige", "Toussaint"],
  O:["Le médaillon du loup", "L'épée d'argent", "Un jeu de Gwynt"],
  G:["Les sorceleurs", "La Chasse sauvage", "L'empire de Nilfgaard"],
  P:["Geralt de Riv", "Yennefer", "Triss", "Ciri", "Vesemir", "Jaskier", "Le Baron sanglant"]},
 {id:"rdr2",name:"Red Dead Redemption 2",kind:"jeu",
  L:["Saint Denis", "Valentine", "Blackwater", "Rhodes"],
  O:["Le lasso", "Le journal d'Arthur", "Le revolver Cattleman"],
  G:["La bande de Van der Linde", "Les O'Driscoll", "Les Pinkerton"],
  P:["Arthur Morgan", "John Marston", "Dutch van der Linde", "Micah Bell", "Sadie Adler", "Hosea Matthews", "Charles Smith"]}
];
var CATS=[{k:"L",label:"Lieu",plural:"Lieux"},{k:"O",label:"Objet",plural:"Objets"},{k:"G",label:"Groupe",plural:"Groupes"},{k:"P",label:"Personnage",plural:"Personnages"},{k:"C",label:"Champion",plural:"Champions"},{k:"F",label:"Personnalité",plural:"Personnalités",art:"une"}];
var LEGACY_IDS=Object.freeze(["csm","dn","ds","db","ft","fma","hxh","jjk","mha","naruto","op","opm","pkmn","sao","lol","jojo","aot","solo","frieren","dandadan","tg","7ds","geass","fr","objets"]);
// Ancien format : masque de bits, bit i = LEGACY_IDS[i]. Ne jamais modifier cette liste.
function kindOf(a){return a.kind||"anime";}
var ALL_IDS=ANIME.map(function(a){return a.id;});
// Par défaut : tous les animés, sans les jeux vidéo ni les personnalités.
var DEFAULT_IDS=ANIME.filter(function(a){return kindOf(a)==="anime";}).map(function(a){return a.id;});
// Sélection de thèmes : liste d'ids, ou ancien masque numérique (entier ou chaîne de chiffres, 0 à 2^25-1).
// Renvoie toujours une nouvelle liste d'ids connus, dans l'ordre de ANIME ; [] si la valeur est invalide.
function themeIds(sel){
  var on={};
  if(typeof sel==="string"&&/^[0-9]{1,16}$/.test(sel))sel=Number(sel);
  if(typeof sel==="number"){
    if(!Number.isInteger(sel)||sel<0||sel>33554431)return [];
    for(var i=0;i<LEGACY_IDS.length;i++)if(Math.floor(sel/Math.pow(2,i))%2===1)on[LEGACY_IDS[i]]=1;
  }else if(Array.isArray(sel)){
    sel.slice(0,200).forEach(function(id){if(typeof id==="string"&&ALL_IDS.indexOf(id)>=0)on[id]=1;});
  }else return [];
  return ALL_IDS.filter(function(id){return on[id];});
}
// Ancien masque numérique d'une sélection (ids hors des 25 anciens thèmes ignorés).
function legacyMask(sel){
  var m=0;themeIds(sel).forEach(function(id){var i=LEGACY_IDS.indexOf(id);if(i>=0)m+=Math.pow(2,i);});
  return m;
}

function hash(str){
  var h1=0xdeadbeef^0,h2=0x41c6ce57^0;
  for(var i=0;i<str.length;i++){var c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h1>>>0)^(h2>>>0);
}
function rng(seed){var a=hash(seed)>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function shuffle(arr,r){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function pool(sel){
  var out=[],on={};
  themeIds(sel).forEach(function(id){on[id]=1;});
  ANIME.forEach(function(a){
    if(!on[a.id])return;
    CATS.forEach(function(c){(a[c.k]||[]).forEach(function(name){out.push({name:name,anime:a.name,cat:c.k,kind:kindOf(a)});});});
  });
  return out;
}
// Familles de thèmes : chacune a sa propre chance d'être tirée, quel que soit son nombre de cartes.
var FAMILIES=[{k:"anime",label:"Animés"},{k:"jeu",label:"Jeux vidéo"},{k:"people",label:"Personnalités"},{k:"objects",label:"Objets et lieux du quotidien"}];
function cleanWeights(raw){
  var w={};FAMILIES.forEach(function(f){var v=raw&&Number(raw[f.k]);w[f.k]=(isFinite(v)&&v>=0)?Math.min(100,Math.round(v)):1;});
  return w;
}
// Tirage n° draw : on choisit d'abord la famille selon les poids, puis la carte suivante
// dans l'ordre mélangé propre à cette famille (pas de répétition avant d'avoir tout vu).
function pickCard(sel,seed,draw,weights){
  var all=pool(sel),byFam={},fams=[];
  all.forEach(function(c){if(!byFam[c.kind]){byFam[c.kind]=[];fams.push(c.kind);}byFam[c.kind].push(c);});
  var w=cleanWeights(weights),orders={},used={};
  fams.forEach(function(f){orders[f]=shuffle(byFam[f],rng(seed+"|ordre|"+f));used[f]=0;});
  var live=fams.filter(function(f){return w[f]>0;});if(!live.length)live=fams;
  var total=live.reduce(function(t,f){return t+(w[f]||1);},0),fam=live[0];
  for(var k=1;k<=draw;k++){
    var x=rng(seed+"|famille|"+k)()*total,acc=0;fam=live[live.length-1];
    for(var i=0;i<live.length;i++){acc+=(w[live[i]]||1);if(x<acc){fam=live[i];break;}}
    used[fam]++;
  }
  var o=orders[fam];return o[(used[fam]-1)%o.length];
}
// Mots du mode Undercover : comparaison sans accents, casse ni ponctuation.
function normWord(s){return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
// Message d'erreur (français) si le mot n'est pas valable, sinon null. givenWords : mots déjà donnés dans la manche. ownName : nom de TA carte.
function wordProblem(word,givenWords,ownName){
  var w=String(word==null?'':word).replace(/\s+/g,' ').trim();
  if(!w)return 'Écris ton mot.';
  if(w.length>30)return '30 caractères maximum.';
  // Caractères permis : lettres, chiffres, espace, tiret, apostrophes. Au moins une lettre.
  if(/[^\p{L}\p{N} '’-]/u.test(w)||!/\p{L}/u.test(w))return "Un mot contient au moins une lettre. Chiffres, espace, tiret et apostrophe sont acceptés en plus.";
  if(!/^[\p{L}\p{N}]+(?:(?:['’-]| )[\p{L}\p{N}]+)*$/u.test(w))return "Le tiret et l'apostrophe vont entre deux lettres ou chiffres, un seul à la fois.";
  // Forme simplifiée : sans élision initiale (l', d', qu'), sans accents ni signes, sans s ou x final dès 3 lettres.
  function simple(s){
    var t=String(s==null?'':s).replace(/^[\p{L}]{1,2}['’](?=.)/u,''),n=normWord(t);
    if(!n)n=normWord(s);
    return n.length>=3&&/[sx]$/.test(n)?n.slice(0,-1):n;
  }
  function near(a,b){
    if(!a||!b)return false;
    if(a===b)return true;
    var s=a.length<b.length?a:b,l=s===a?b:a;
    return s.length>=4&&l.length-s.length<=2&&l.indexOf(s)===0;
  }
  var n=normWord(w),sw=simple(w);
  if(sw&&(givenWords||[]).some(function(g){return g&&simple(g)===sw;}))return 'Ce mot a déjà été donné dans cette manche. Trouves-en un autre.';
  if(ownName){
    var full=normWord(ownName),toks=[];
    String(ownName).split(/[\s.\-'’]+/).forEach(function(t){var x=normWord(t);if(x.length>=3)toks.push(x);});
    var parts=[n,sw].concat(w.split(/[\s'’-]+/).map(normWord));
    if(parts.some(function(p){
      if(!p)return false;
      if(p===full||toks.indexOf(p)>=0)return true;
      return toks.some(function(t){return t.length>=4&&near(p,t);})||(full.length>=4&&near(p,full));
    }))return 'Tu ne peux pas donner le nom de ton personnage. Trouve un mot qui y fait penser.';
  }
  return null;
}
function catOf(k){for(var i=0;i<CATS.length;i++)if(CATS[i].k===k)return CATS[i];}

var api={ANIME:ANIME,CATS:CATS,LEGACY_IDS:LEGACY_IDS,ALL_IDS:ALL_IDS,DEFAULT_IDS:DEFAULT_IDS,themeIds:themeIds,legacyMask:legacyMask,kindOf:kindOf,FAMILIES:FAMILIES,cleanWeights:cleanWeights,pickCard:pickCard,hash:hash,rng:rng,shuffle:shuffle,pool:pool,catOf:catOf,normWord:normWord,wordProblem:wordProblem};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SpyfallCards=api;
})(this);
