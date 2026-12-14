# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JS (`index.html`, `cards.js`, `undercover.js`) plus one Vercel Node function (`api/room.js`) backed by Upstash Redis through the Vercel integration. No build step. Deployed on Vercel from the GitHub repository RimuruLeThug/spyfall-anime (https://spyfall-anime.vercel.app).

## Users

A group of 3 to 15 friends playing together on a Discord voice call. Every player has the game open on their own device (phone or PC). Nobody shares their screen, so that no one reveals the word. One player is the host and creates the room.

## Product Purpose

Capsule Inc is the site that hosts two game modes, chosen by the host when creating the room. **Spyfall** with anime content: each round, every player gets the same anime place, object, group or character, except the spies (1 to 3 depending on the player count). A spy only knows which of the four categories it is. Players ask each other questions on voice, then vote. **Undercover**: everyone gets the same character except the spies, who all get the same close one and are not told; players give one word each, twice, then vote. The game is inspired by the Spyfall videos of the French YouTubers Sunroof Geeky and ReyD.

Success: the group plays round after round without friction, and nobody's card is exposed by accident.

## Positioning

No public Spyfall site offers anime cards with this round flow. No account: a 4-letter room code and a pseudo are enough.

## Operating Context

- The host ticks the themes (anime, video games such as League of Legends or Super Mario, personalities, objects) on the "Thèmes" tab, types a pseudo in "Créer" and creates a room. The page shows a 4-letter code to paste in the Discord chat.
- Players open "Rejoindre", type the code and their pseudo. The room holds 3 to 15 players; the host starts once at least 3 are in.
- Round flow: 1. Discussion on voice. Questions go round in a fixed order (room order, starting from a random first player); the player whose turn it is picks who to ask and types the question; the person asked answers yes or no on their own page (user rule); no limit on asking the same person (user rule). Everyone sees the round's questions and answers, and the history stays on screen during the vote (user rule). The host can skip a stuck turn (it uses up that player's question or word) or answer for someone who cannot, from "Outils de l'host", with a confirmation. Each player asks exactly 2 questions; the vote opens automatically once all have, and cannot be forced earlier (user rule). Players may debate on voice meanwhile. 2. Vote in the page (the "Tes votes (n/k)" recap stays on screen on phones, the question log and the "who has voted" list are collapsed only above 7 round players (open at 7 or fewer), and an incomplete selection is not saved; if a chosen player leaves or is kicked the ballot is cancelled and the player is told to choose again) (automatic after the questions): each player has k votes (k = number of spies) and gives them to k distinct other players, never themselves (no blank or "I don't know" vote, no second vote, user rule); votes stay hidden until everyone has cast all k and can be changed until then. The k players with the most votes are unmasked; if a tie overflows past place k, the tied tier is unmasked only if all of them are spies, and nobody of that tier is unmasked if an agent is among them (with one spy, a tie at the top saves the spy; user rule). 3. Result: there is no winning team, points are scored from the votes (user rule): each agent gets +1 per vote cast on a real spy, each spy gets +1 if not unmasked, and in Spyfall each unmasked spy types their own guess independently (never seeing the others') and the host (the first non-spy in room order if the host is a spy) marks each guess right or wrong in the page, after a confirmation (+1 per right guess); others see a waiting state, with a fixed line saying who validates and, for the judge, how many guesses have come in. While judging is pending the server only exposes the spies already unmasked and does not name the tied players (a generic sentence instead); everyone is named at the final result. The result title describes the outcome (e.g. "1 espion sur 2 démasqué") and each player sees "+X point(s)". A round with spies is void (nobody scores) if a spy leaves or is kicked, or if fewer than 3 players remain. Score and round history are kept per room, across returns to the lobby, and reset only with a new room (or when it expires). Round numbering persists per room too: after a return to the lobby the next round continues the count (round 4 after three played), and an abandoned round does not use up a number. The history lists, per round, the spies, who was unmasked, the guesses and each player's points (or the cancel reason). The scoreboard counts points per player (with rounds played and times spy), plus totals of spies unmasked and hidden.
- Undercover mode (3 to 15 players, same room flow): every player gets a character card of identical shape; the spies (1 to 3, they do not know each other) all get the same close character instead and are not told they are spies (classic Undercover, user rule). Talk phase: 2 turns of one word each, in a fixed order, typed in the page (one word or short phrase: 30 characters max, at least one letter; spaces, digits, hyphen and apostrophe allowed; a word already given in the round or the player's own character name is refused); the host can pass a stuck turn; the vote opens automatically; same vote and points rule; no guess. The result reveals both characters. No timer.
- Undercover content (`undercover.js`, user-approved): 55 universes (anime and video games), 381 pairs, including 64 crossover pairs between two universes. The host picks universes and the Crossovers option at room creation and can change them, like the mode and the Spyfall themes, from the lobby until the round starts (actions setMode, setMask, setOff, lobby and host only). A pair does not come back before every pair of the selection has been drawn.
- Legal page: `mentions-legales.html`, served at /mentions-legales and linked from every footer (publisher kept anonymous, host Vercel, data and intellectual-property notices).
- No-spy round (user rule, owner request of 2026-12-14): in both modes, about 1 round in 100 has no spy at all and everybody gets the same card or word. It is decided server-side from the room seed and the draw, fully hidden until the result (the client state looks like a normal round, the lobby spy count stays ceil(n/5)); the vote runs normally with the same N votes each, then the result reveals "Surprise : aucun espion !". Nobody scores (0 points) and it counts as a played round.
- The host starts the next round for everyone, or sends the room back to the lobby so players can join or leave (scores and history are kept).
- Leaving and returning: a player who leaves or drops comes back with the same room code and pseudo and takes his seat again (actions leave, kick, takeHost). The host can kick a player (confirmation required); a kicked player can only return after the room goes back to the lobby. A round is cancelled, with no score, if a spy leaves or is kicked, or if fewer than 3 players remain; otherwise turns and votes go on without the departed player. If the host is offline for 45 s, another player can take over (takeHost); the server rule stays 45 s from the host's last activity, and the "Devenir l'host" button appears 30 s after the client first sees the host offline (so it is always accepted), with a countdown before that.
- The interface language is French.

## Capabilities and Constraints

- Two modes: Spyfall and Undercover, chosen when the room is created; rooms without a stored mode are Spyfall.
- 22 anime: Chainsaw Man, Code Geass, Dandadan, Death Note, Demon Slayer, Dragon Ball, Fairy Tail, Frieren, Fullmetal Alchemist, Hunter x Hunter, JoJo's Bizarre Adventure, Jujutsu Kaisen (with the Culling Game), L'Attaque des Titans, My Hero Academia, Naruto, One Piece, One Punch Man, Pokémon, Seven Deadly Sins, Solo Leveling, Sword Art Online, Tokyo Ghoul. Bleach was removed by the user; JoJo and L'Attaque des Titans were added from lists the user validated. Four categories: Lieu, Objet, Groupe and Personnage (the best-known characters, added at the user's request). 219 anime cards in `cards.js`; additions are proposed to the user and only validated items are added.
- Video game themes, at the user's request ("rajoute plus de jeux vidéo", off by default, the default selection stays anime only): 17 games forming the family "Jeux vidéo": League of Legends, Super Mario, Minecraft, The Legend of Zelda, Fortnite, GTA V, Genshin Impact, Clash Royale, Valorant, Overwatch, Among Us, Sonic, Elden Ring, Resident Evil, Final Fantasy VII, The Witcher and Red Dead Redemption 2, with the same ids and names as in Undercover. Theme selections are lists of ids (a numeric bitmask from older rooms is converted on read). League of Legends came first, with all 173 champions (category Champion, up to Locke, patch 26.13) the 13 regions of Runeterra (category Lieu) and 49 well-known items validated by the user (category Objet). Another theme, "Personnalités" (category Personnalité): mostly French YouTubers and streamers, politicians, athletes, musicians, actors and TV figures, plus a few international figures the user asked for (62 names, curated by the user). Renamed from "Personnalités françaises" once non-French names were added. The host picks themes on the "Thèmes" tab; anime only is the default, any mix is possible. When several theme families are ticked (Animés, Jeux vidéo, Personnalités, Objets du quotidien), each family has its own chance of being drawn regardless of its card count: equal by default, adjustable by the host with one slider per family (user rule).
- Community Discord: https://discord.gg/TbNMtRXX7s (#bienvenue, #cherche-joueurs, #suggestions, voice Partie 1-3 limited to 5), linked from the home page (how-to, FAQ, footer) and /regles.
- A fourth theme, "Objets et lieux du quotidien" (renamed from "Objets du quotidien"; categories Objet and Lieu; each spy sees "un lieu de la vraie vie" for its places): 2 real places (France Travail, Tasty Crousty) and 31 objects validated by the user (real-life ones, plus Fortnite's Pirate Token at the user's request) (consoles, phones, famous artworks and trophies, games and toys, food, everyday items).
- Each spy sees the category and where the card comes from: "tiré d'un animé", the game name ("de Super Mario", "d'Among Us", "de League of Legends"), "une personnalité" or everyday life (user rule). Only League of Legends has the Champion category. Objects are the exception: every Objet card, from an anime or from real life, only says "un objet", with no origin; the anime title itself is never revealed to the spy.
- 1 to 3 spies per round, k = ceil(n/5) with n the active players at the start of the round (3-5: 1, 6-10: 2, 11-15: 3), frozen for the round; spies never know each other. No timer, by explicit user request. No list of possible answers on screen, by explicit user request (it made the spy's guess too easy).
- Presence: each player shows "hors ligne" after about 15 s without a poll. A GET with credentials writes the player's last-seen time at most every 5 s, in a separate hash (`spyfall:seen:CODE`) with the room's remaining TTL; it never writes the room key, so polls cannot make a vote or a join fail, and it never extends the 6 h TTL nor changes `updatedAt`.
- Concurrency: actions are compare-and-set on the room key with up to 20 jittered attempts, then `503 busy`; the client retries 3 times without clearing the vote selection and automatically resends a complete ballot that did not go through. Polling is 1.5 s, 2.5 s above 8 players present, 5 s in a hidden tab.
- Tests: `tests/rooms.test.js`, run with `node tests/rooms.test.js`.
- Rooms live in Redis and expire 6 hours after the last action. Each player only ever receives their own card; the spies are revealed at the result.
- The home page must not name any card (place, object, group or character); anime titles are fine.
- Anime names and card names are text only. No anime artwork, logos or characters are drawn or embedded.
- AdSense is planned later and needs a custom domain first.

## Brand Commitments

Name: "Capsule Inc", a playful fan nod; the site is an unofficial tribute. Never use the source's name, logo, lettering, characters or artwork. Spyfall and Undercover are mode names only. Voice: casual French between friends, tutoiement.

## Evidence on Hand

The card list in `cards.js` and the pair list in `undercover.js`, curated by the user. The logo, the favicons and `og.png` are original, generated from code (SVG and HTML rendered with headless Chrome); no third-party imagery. No screenshots, testimonials or other assets exist; none may be invented.

## Product Principles

- The card stays private: hidden by default, revealed by the player, never shown to anyone else.
- The server is the single source of truth: every device shows the same phase, votes and result.
- The page follows the voice call: talking happens on voice, the page handles cards and votes.
- Setup takes under a minute for the host and seconds for players.

## Accessibility & Inclusion

Light and dark themes: the default follows the system setting, a toggle in the header switches it and the choice is saved. AA contrast in both themes (4.5:1 for text, 3:1 for large text and non-text marks), keyboard-operable controls with a visible focus ring, and reduced motion respected. Played on desktop Chrome, should still work on a phone.

## Card repetition

Within one room, a card does not come back before every card of its theme family has been drawn. A new room has a new random seed, so cards can come back (user rule).
