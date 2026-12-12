# Capsule Inc

Un site avec deux jeux d'espion à jouer entre potes sur Discord, de 3 à 15 joueurs : Spyfall version anime et Undercover. Dans le Spyfall, chaque manche, tout le monde tire la même capsule (un lieu, un objet, un groupe ou un personnage d'un animé), sauf les espions, qui savent seulement de quelle catégorie il s'agit.

Pas de compte : un code de salon à 4 lettres et un pseudo suffisent. Les salons vivent côté serveur (Redis) et le serveur est la seule source de vérité : chaque joueur ne reçoit que sa propre carte.

## Jouer

1. L'host choisit les thèmes dans l'onglet « Thèmes » (animés, League of Legends, personnalités françaises), entre son pseudo dans « Créer » et crée le salon. Il reçoit un code de 4 lettres.
2. Il envoie le code à ses potes. Chacun va dans « Rejoindre », entre le code et son pseudo. De 3 à 15 joueurs (le salon est plein à 15). Le nombre d'espions suit le nombre de joueurs au début de chaque manche : 1 espion de 3 à 5 joueurs, 2 de 6 à 10, 3 de 11 à 15 (`ceil(n/5)`). Les espions ne se connaissent pas.
3. L'host lance la partie. Chacun ouvre sa capsule sur son propre appareil, sans partage d'écran.
4. Discussion en vocal : chacun pose 2 questions, toujours dans le même ordre, à qui il veut (on écrit sa question sur la page, la personne interrogée répond oui ou non sur la sienne). Le vote s'ouvre tout seul ensuite : chacun a autant de voix que d'espions (k) et les donne à k autres joueurs différents (jamais à soi-même, pas de vote blanc, pas de second vote). Les votes sont modifiables tant que le vote est ouvert.
5. Les k joueurs les plus votés sont démasqués. Si l'égalité déborde de la k-ième place : elle ne démasque tous ses joueurs que s'ils sont tous espions, et personne de ce palier si un agent s'y trouve (avec un seul espion, une égalité en tête sauve donc l'espion). En Spyfall, chaque espion démasqué écrit sa propre réponse (sans voir celle des autres) et c'est l'host (ou le premier joueur non espion dans l'ordre du salon si l'host est espion) qui juge chaque réponse séparément, avec confirmation. Il n'y a plus de camp gagnant : on marque des points (voir plus bas).

## Mode Undercover

Au moment de créer le salon, l'host choisit le mode : Spyfall ou Undercover. En Undercover (3 à 15 joueurs), tout le monde reçoit le même personnage sauf les espions (1 à 3), qui reçoivent tous le même personnage très proche et ne savent pas qu'ils sont espions. Chacun donne un mot par tour, deux tours dans un ordre fixe (un mot ou une courte expression : 30 caractères maximum, au moins une lettre ; espaces, chiffres, trait d'union et apostrophe permis ; jamais deux fois le même mot (même au pluriel ou avec « l' ») ni le nom de son propre personnage, à une ou deux lettres près ; l'host peut passer un tour bloqué), puis le vote s'ouvre tout seul avec la même règle que le Spyfall (k voix sur k joueurs différents). Il n'y a pas de devinette, et les deux personnages sont révélés au résultat. Le mode et les univers (animés, jeux vidéo, crossovers) se choisissent à la création du salon, et l'host peut les changer depuis le lobby tant que la partie n'a pas commencé. Il y a 187 paires, sur 52 univers, dont 48 crossovers.

## Scores, départs et présence

- Points par manche (les deux modes) : chaque agent marque +1 par voix donnée à un vrai espion (0 à k) ; chaque espion marque +1 s'il n'est pas démasqué ; en Spyfall, un espion démasqué marque +1 si sa propre réponse est jugée bonne. Les points dépendent du vote, pas du camp gagnant. Le tableau (par joueur : points, manches jouées, fois espion) remplace les anciennes victoires ; en plus, des totaux « espions démasqués / cachés » remplacent le score par camp. Le titre du résultat décrit l'issue (« Espion démasqué », « L'espion s'en sort », « 1 espion sur 2 démasqué », « Tous les espions démasqués », « Aucun espion démasqué ») et chaque joueur voit « +X point(s) ».
- Les scores et l'historique des manches sont gardés par salon, y compris quand l'host ramène tout le monde au lobby. Ils ne repartent de zéro qu'avec un nouveau salon (ou à l'expiration de l'ancien).
- Un joueur qui quitte ou perd la connexion revient avec le même code et le même pseudo. L'host peut retirer un joueur ; la manche est annulée (sans score) si un espion part ou est retiré, ou si moins de 3 joueurs restent. Si un espion démasqué part pendant le jugement, sa réponse compte comme fausse et la manche se termine.
- Présence : un `GET` avec identifiants écrit l'heure de dernière activité du joueur au plus toutes les 5 s. Elle ne prolonge jamais le TTL de 6 h ni `updatedAt`. Un joueur est « hors ligne » après environ 15 s sans activité.
- Les numéros de manche continuent d'un retour au lobby à l'autre (compteur `room.played` côté serveur) : après 3 manches, la suivante est la manche 4, et une manche abandonnée ne consomme pas de numéro. Chaque entrée de l'historique a la forme `{n, mode, k, card|pair, spies:[{name, found, guess?:{text, ok}}], accused:[noms des non-espions démasqués], points:{nom: pts}, void?:raison, legacy?:true}` : `n` est le numéro de manche, `k` le nombre d'espions, `card` (Spyfall) ou `pair` (Undercover) ce qui a été tiré, `guess` n'existe que pour les espions démasqués en Spyfall (`text` peut être vide s'il n'a rien écrit ou est parti, la réponse comptant alors comme fausse), et `points` ne liste que les joueurs à plus de 0 point. Une manche annulée porte `void` (la raison) à la place de `accused` et `points` (pour les nouvelles entrées) : ses espions sont tous à `found: false` et rien n'est compté dans les statistiques. `legacy: true` marque une entrée convertie depuis l'ancien format (un seul espion, un gagnant) ; elle n'a pas de `points`, et une ancienne manche annulée garde un `accused` (éventuellement vide) à côté de `void`.

## Fonctionnement

- `index.html` : la page du jeu. `cards.js` : les cartes, partagées entre la page et l'API.
- `undercover.js` : les univers et les paires de personnages du mode Undercover, ainsi que la liste des univers décochés (`off`) et le tirage des paires. Chargé par la page et par l'API.
- `api/room.js` : l'API des salons (fonction Vercel). Les salons sont stockés dans Upstash Redis (intégration Vercel, variables `KV_REST_API_URL` et `KV_REST_API_TOKEN`) et expirent 6 h après la dernière action.
- Actions de l'API (`POST`) : `create`, `join`, `leave`, `kick`, `takeHost`, `setMode`, `setMask`, `setOff` (ces trois dernières, host et lobby seulement), `start`, `ask`, `say`, `answer`, `skip`, `vote`, `guessText`, `guess`, `next`, `lobby`. `vote` prend `{targets}` (liste de k ids distincts, `target` reste accepté comme alias d'un seul id) ; `guessText` prend `{text}` (la réponse écrite par un espion démasqué, Spyfall) ; `guess` prend `{target, found}` (l'espion jugé et le verdict de l'host). Une erreur renvoie `{error}` et, quand c'est utile au client, un champ `reason` : `kicked` (retiré par l'host), `left` (parti de lui-même), `not-member` (inconnu du salon), `name-busy` (pseudo encore marqué en ligne). En partie, la vue du salon expose `roundIds` (les ids des joueurs de la manche en cours), `spyCount` (k), `votesNeeded` (`min(k, joueurs actifs − 1)`), `me.votes` (les cibles déjà choisies par le joueur) et `totals` (espions démasqués / cachés depuis le début du salon). Au résultat, `result` contient `status` (`final`, `pending` tant qu'une réponse d'espion attend le juge, ou `void`), `void` (`{reason, who}` ou null), `spies` (tous les espions de la manche), `found` (espions démasqués), `accused` (tous les joueurs démasqués, espions ou non), `tied` (le palier à égalité écarté), `counts` (votes reçus par joueur), `votes` (bulletin de chaque joueur), `points` (points de la manche par joueur, `null` tant que la manche n'est pas finale), `guesses` (`[{id, state, text?, ok?}]`, en attente, le texte n'est visible que par le juge et l'auteur, et le jugement (`ok`) que par le juge), `judgeId` (le juge pendant l'attente, sinon null) et `answer` (Spyfall) ou `pair` (Undercover). Aucune vue n'expose jamais l'identité des espions avant le résultat, ni à un autre espion. Les salons déjà stockés avec l'ancien format (un seul espion, un vote simple, des victoires) sont mis à niveau à la lecture.
- `tests/` : tests de l'API des salons, à lancer avec `node tests/rooms.test.js`.
- Chaque joueur ne reçoit que sa propre carte ; les espions ne sont révélés qu'au résultat.

## Thème clair et sombre

Le site existe en thème clair et en thème sombre. Par défaut il suit le réglage du système (`prefers-color-scheme`) ; le bouton « Thème sombre » dans l'en-tête, à côté du bouton de son, bascule de l'un à l'autre. Le choix est enregistré dans le navigateur (`localStorage`, clé `capsule-theme`) et partagé par `index.html`, `regles.html` et `404.html` (les trois pages ont le bouton de thème). `index.html` et `regles.html` ont aussi un lien « Aller au contenu » (visible au focus). Un petit script en ligne dans le `<head>` applique le choix avant le premier affichage, donc pas de flash du mauvais thème. Les couleurs sont des jetons CSS (variables) définis dans le `:root` des trois pages, avec les valeurs sombres entre `/*dark:start*/` et `/*dark:end*/` (écrites deux fois : réglage système et choix manuel). Une nouvelle couleur doit avoir une valeur claire et une valeur sombre. Pour vérifier les jetons, la structure et les contrastes WCAG AA des deux thèmes : `node tests/theme.test.js`.

## Déploiement

Le projet Vercel `spyfall-anime` est relié à ce dépôt : chaque push sur `main` redéploie https://spyfall-anime.vercel.app.

## Marque

Capsule Inc est un projet de fan, gratuit et non officiel : un petit clin d'œil, sans lien avec les auteurs ni les éditeurs des œuvres citées. Le logo (une capsule bleue et blanche), les favicons et `og.png` sont des créations originales dessinées pour le site, sans aucune illustration ni lettrage tiers ; seules des polices libres sont utilisées. Spyfall et Undercover sont uniquement les noms des deux modes de jeu.

## SEO

Le nom du site pour Google est « Capsule Inc » (données structurées `WebSite`). Les balises de la page (titre, description, aperçu de partage `og.png`, données structurées), `robots.txt` et `sitemap.xml` pointent vers `https://spyfall-anime.vercel.app/`. Si Vercel donne une autre adresse, ou si tu branches un nom de domaine, remplace cette adresse dans `index.html`, `robots.txt` et `sitemap.xml`.

## Polices

Deux familles libres sont embarquées dans `fonts/`, au format woff2 (sous-ensembles latins variables) : Baloo 2 (titres, boutons, logo, graisse 800) et Nunito (texte courant, graisses 600 et 800). Licence SIL OFL 1.1, voir `fonts/LICENSE-fonts.txt`. Aucune police n'est chargée depuis un service tiers.

## Modifier les cartes

Les cartes sont dans `cards.js`, dans le tableau `ANIME` (`L` pour les lieux, `O` pour les objets, `G` pour les groupes, `P` pour les personnages, `C` pour les champions de League of Legends, `F` pour les personnalités). Ajouter, retirer ou réordonner des animés change le masque des salons : attends qu'aucune partie ne soit en cours.

## Modifier les paires

Les univers et les paires Undercover sont dans `undercover.js`. Réordonner ou modifier les données change le tirage des salons en cours : attends qu'aucune partie ne soit en cours.
