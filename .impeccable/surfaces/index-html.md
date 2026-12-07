---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface: index.html (whole game page)

Scope: the single page of Capsule Inc: home (Créer, Animés, Rejoindre) and the game screen. Visitor mode: Operate. Build path: code-led (no image generation).

Audience and job: friends on a Discord call, each in their own Chrome tab on PC, no screen sharing. Host sets up in under a minute; players join with code + number, read their card, run the three phases, vote for another player (most votes is accused, a tie at the top saves the spy), see the verdict, move on together. The host can change the mode, themes and universes from the lobby.

In Undercover mode the talk phase is a words panel: one word per turn typed in the page, and a word log table (Tour 1, Tour 2) shared by everyone.

Constraints: French copy, static HTML, card logic and the card data in cards.js / undercover.js are product truth and stay unchanged. No anime artwork.

## Direction contract

THESIS: a friendly gadget lab hands each player one sealed, numbered capsule; yours is opened in private. No list of possible answers is shown (user decision: it made the spy's guess too easy). Refuses the category default: a grey lobby with a flat text card, and a dark arcade machine.

OWN-WORLD: white enamel panels on an off-white lab floor (#eef2f7 / #ffffff); one confident blue (#1657d9) for everything pressable; ink-outlined specimen capsules in category plastics (teal, amber, tomato, mint, violet, orange); pale-blue label plates for what you read; numbered "No." capsules; rounded pill shapes and soft industrial details; the capsule itself is the "open" control.

STORY: the visitor understands their role in one glance, trusts that everyone got the same capsule, and always knows the one next action of the phase.

FIRST VIEWPORT: top bar with name, the sound toggle and, in a game, the player, round (only while a round runs) and code pills. Desktop: left work area with the capsule machine (260px in the lobby and result, 190px during talk and vote), right work area with the phase stepper, the card memo ("Ta carte") and the phase panel holding the primary action, then round navigation and the host tools. Below 900px the machine is a thin bar (capsule at 58px beside its label) so the action is visible without scrolling at 375x812. At the result the verdict, score and "Manche suivante" come first, the log folds below.

FORM: replacement world "capsule lab" (new world, direction pinned by the brief), seed: none (pinned). Surface mode Operate for the game; ambition = precision and restraint. Signature move: the capsule twist-open reveal, halves rotating apart.

FINISH: single light theme, AA contrast, visible 3px blue focus ring, reduced motion respected, rasters rendered from original SVG/HTML with headless Chrome. Unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. Provenance: rendered on 2026-12-07 from icon.svg / original HTML+CSS with headless Chrome, no third-party imagery, fonts M PLUS Rounded 1c (OFL).

TRADEMARK DON'TS: no letter-in-circle emblem, no ring text around a logo, no star spheres (dragon-ball style orbs), no franchise names or art (never "Capsule Corp", "Capsule Corporation" or "Dragon Ball" in brand, logo, title or SEO). The logo and favicons are original drawings; only free-licensed fonts. A discreet "fan-made, unofficial tribute" note is allowed in the footer or rules page.
