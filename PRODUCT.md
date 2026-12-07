# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JS (`index.html`, `cards.js`, `undercover.js`) plus one Vercel Node function (`api/room.js`) backed by Upstash Redis through the Vercel integration. No build step. Deployed on Vercel from the GitHub repository RimuruLeThug/spyfall-anime (https://spyfall-anime.vercel.app).

## Users

A group of 3 to 5 friends playing together on a Discord voice call. Every player has the game open on their own device (phone or PC). Nobody shares their screen, so that no one reveals the word. One player is the host and creates the room.

## Product Purpose

Two game modes, chosen by the host when creating the room. **Spyfall** with anime content: each round, every player gets the same anime place, object, group or character, except the spy. The spy only knows which of the four categories it is. Players ask each other questions on voice, then vote. **Undercover**: everyone gets the same character except one player, who gets a close one and is not told; players give one word each, twice, then vote. The game is inspired by the Spyfall videos of the French YouTubers Sunroof Geeky and Reyd.

Success: the group plays round after round without friction, and nobody's card is exposed by accident.

## Positioning

No public Spyfall site offers anime cards with this round flow. No account: a 4-letter room code and a pseudo are enough.

## Operating Context

- The host ticks the themes (anime, League of Legends) on the "Thèmes" tab, types a pseudo in "Créer" and creates a room. The page shows a 4-letter code to paste in the Discord chat.
- Players open "Rejoindre", type the code and their pseudo. The room holds 3 to 5 players; the host starts once at least 3 are in.
- Round flow: 1. Discussion on voice. Questions go round in a fixed order (room order, starting from a random first player); the player whose turn it is picks who to ask and types the question; the person asked answers yes or no on their own page (user rule); no limit on asking the same person (user rule). Everyone sees the round's questions and answers, and the history stays on screen during the vote (user rule). The host can skip a stuck turn or answer for someone who cannot. Each player asks exactly 2 questions; the vote opens automatically once all have, and cannot be forced earlier (user rule). Players may debate on voice meanwhile. 2. Vote in the page (automatic after the questions): each player must vote for another player (no blank or "I don't know" vote, user rule); votes stay hidden until everyone has voted and can be changed until then. The accused is the player with the most votes, provided that top is unique; a tie at the top accuses nobody (user rule). 3. Result: if the spy is not the accused (tie, or an innocent accused), the spy wins. If unmasked, the spy says one guess aloud and the other players mark it right or wrong in the page. Score kept per room.
- Undercover mode (3 to 5 players, same room flow): every player gets a character card of identical shape; one player gets a close character instead and is not told he is the spy (classic Undercover, user rule). Talk phase: 2 turns of one word each, in a fixed order, typed in the page (30 characters max); the host can pass a stuck turn; the vote opens automatically; same vote rule. Accused spy: agents win; otherwise the spy wins; no guess. The result reveals both characters. No timer.
- Undercover content (`undercover.js`, user-approved): 52 universes (anime and video games), 192 pairs, including crossover pairs between two universes. The host picks universes and the Crossovers option at room creation (they cannot be changed in the lobby). A pair does not come back before every pair of the selection has been drawn.
- The host starts the next round for everyone, or sends the room back to the lobby so players can join or leave.
- The interface language is French.

## Capabilities and Constraints

- Two modes: Spyfall and Undercover, chosen when the room is created; rooms without a stored mode are Spyfall.
- 22 anime: Chainsaw Man, Code Geass, Dandadan, Death Note, Demon Slayer, Dragon Ball, Fairy Tail, Frieren, Fullmetal Alchemist, Hunter x Hunter, JoJo's Bizarre Adventure, Jujutsu Kaisen (with the Culling Game), L'Attaque des Titans, My Hero Academia, Naruto, One Piece, One Punch Man, Pokémon, Seven Deadly Sins, Solo Leveling, Sword Art Online, Tokyo Ghoul. Bleach was removed by the user; JoJo and L'Attaque des Titans were added from lists the user validated. Four categories: Lieu, Objet, Groupe and Personnage (the best-known characters, added at the user's request). 219 anime cards in `cards.js`; additions are proposed to the user and only validated items are added.
- A second theme besides anime, at the user's request: League of Legends, with all 173 champions (category Champion, up to Locke, patch 26.13) the 13 regions of Runeterra (category Lieu) and 49 well-known items validated by the user (category Objet). A third theme, "Personnalités" (category Personnalité): mostly French YouTubers and streamers, politicians, athletes, musicians, actors and TV figures, plus a few international figures the user asked for (62 names, curated by the user). Renamed from "Personnalités françaises" once non-French names were added. The host picks themes on the "Thèmes" tab; anime only is the default, any mix is possible. When several theme families are ticked (Animés, League of Legends, Personnalités, Objets du quotidien), each family has its own chance of being drawn regardless of its card count: equal by default, adjustable by the host with one slider per family (user rule).
- Community Discord: https://discord.gg/TbNMtRXX7s (#bienvenue, #cherche-joueurs, #suggestions, voice Partie 1-3 limited to 5), linked from the home page (how-to, FAQ, footer) and /regles.
- A fourth theme, "Objets et lieux du quotidien" (renamed from "Objets du quotidien"; categories Objet and Lieu; the spy sees "un lieu de la vraie vie" for its places): 2 real places (France Travail, Tasty Crousty) and 31 objects validated by the user (real-life ones, plus Fortnite's Pirate Token at the user's request) (consoles, phones, famous artworks and trophies, games and toys, food, everyday items).
- The spy sees the category and where the card comes from: "tiré d'un animé", "de League of Legends" or "une personnalité" (user rule). Objects are the exception: every Objet card, from an anime or from real life, only says "un objet", with no origin; the anime title itself is never revealed to the spy.
- One spy per round. No timer, by explicit user request. No list of possible answers on screen, by explicit user request (it made the spy's guess too easy).
- Rooms live in Redis and expire 6 hours after the last action. Each player only ever receives their own card; the spy is revealed at the result.
- The home page must not name any card (place, object, group or character); anime titles are fine.
- Anime names and card names are text only. No anime artwork, logos or characters are drawn or embedded.
- AdSense is planned later and needs a custom domain first.

## Brand Commitments

Name: "Spyfall Anime". Voice: casual French between friends, tutoiement.

## Evidence on Hand

The card list in `index.html`, curated by the user. No screenshots, testimonials or other assets exist; none may be invented.

## Product Principles

- The card stays private: hidden by default, revealed by the player, never shown to anyone else.
- The server is the single source of truth: every device shows the same phase, votes and result.
- The page follows the voice call: talking happens on voice, the page handles cards and votes.
- Setup takes under a minute for the host and seconds for players.

## Accessibility & Inclusion

Keyboard-operable controls and readable contrast. Played on desktop Chrome, should still work on a phone.

## Card repetition

Within one room, a card does not come back before every card of its theme family has been drawn. A new room has a new random seed, so cards can come back (user rule).
