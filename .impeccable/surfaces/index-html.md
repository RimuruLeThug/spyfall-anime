---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface: index.html (whole game page)

Scope: the single page of Capsule Inc: home (Créer, Animés, Rejoindre) and the game screen. Visitor mode: Operate. Build path: code-led (no image generation).

Audience and job: friends on a Discord call, each in their own Chrome tab on PC, no screen sharing. Host sets up in under a minute; players join with code + number, read their card, run the three phases, vote for k other players (k = number of spies, 1 to 3; the k most voted are unmasked, a tie at the cutoff unmasks only if every tied player is a spy; points per vote, no winning team), see the verdict, move on together. The host can change the mode, themes and universes from the lobby.

In Undercover mode the talk phase is a words panel: one word per turn typed in the page, and a word log table (Tour 1, Tour 2) shared by everyone.

Constraints: French copy, static HTML, card logic and the card data in cards.js / undercover.js are product truth and stay unchanged. No anime artwork.

## Direction contract

THESIS: a friendly gadget lab hands each player one sealed, numbered capsule; yours is opened in private. No list of possible answers is shown (user decision: it made the spy's guess too easy). Refuses the category default: a grey lobby with a flat text card, and a black neon arcade cabinet. The dark theme is the same lab with the lights down: blue-slate enamel, raised riveted panels, no glow, no neon.

OWN-WORLD: white enamel panels on an off-white lab floor (#eef2f7 / #ffffff), and in the dark lab blue-slate enamel on a deep slate floor (#1c2841 / #121b2e) with the brand blue lifted to #336aeb; one confident blue (#1657d9) for everything pressable; ink-outlined specimen capsules in category plastics (teal, amber, tomato, mint, violet, orange); pale-blue label plates for what you read; numbered "No." capsules; rounded pill shapes and soft industrial details; the capsule itself is the "open" control. Ornament added 2026-12-07: a blueprint dot-and-line floor, riveted enamel plates with a solid lip, blue hazard-stripe frames (code plates, top bar band), halftone and capsule-pattern bands on the showcase, numbered "No." plates; type is Baloo 2 (display, 800) and Nunito (body, 600/800).

STORY: the visitor understands their role in one glance, trusts that everyone got the same capsule, and always knows the one next action of the phase.

FIRST VIEWPORT: top bar with name, the sound toggle, the theme toggle (sun/moon, aria-label "Thème sombre", follows the system by default) and, in a game, the player, round (only while a round runs) and code pills. Desktop: left work area with the capsule machine (260px in the lobby and result, 190px during talk and vote), right work area with the phase stepper, the card memo ("Ta carte") and the phase panel holding the primary action, then round navigation and the host tools. Below 900px the machine is a thin bar (capsule at 58px beside its label) so the action is visible without scrolling at 375x812. At the result the verdict, score and "Manche suivante" come first, the log folds below.

FORM: replacement world "capsule lab" (new world, direction pinned by the brief), seed: none (pinned). Surface mode Operate for the game; ambition = precision with ornament (restraint relaxed). Signature move: the capsule twist-open reveal, halves rotating apart.

FINISH: light and dark themes (system default, header toggle, saved in capsule-theme, no-flash head script), AA contrast in both, visible 3px blue focus ring, reduced motion respected, rasters rendered from original SVG/HTML with headless Chrome. Unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. Provenance: rendered on 2026-12-07 from icon.svg / original HTML+CSS with headless Chrome, no third-party imagery, fonts Baloo 2 and Nunito (OFL, self-hosted woff2 from google/fonts; replace M PLUS Rounded 1c, which was judged too thin). og.png re-rendered 2026-12-07 with the new fonts; favicons and icon.svg unchanged.

RELAXED RESTRAINT: 2026-12-07: restraint relaxed at the owner's request ("pas des trucs unis minimalistes"); ornament allowed on surfaces and frames, bounded by: no pattern under body copy, one motif per surface, AA contrast against the pattern colour. Font changed (M PLUS Rounded 1c judged too thin).

TRADEMARK DON'TS: no letter-in-circle emblem, no ring text around a logo, no star spheres (dragon-ball style orbs), no franchise names or art (never "Capsule Corp", "Capsule Corporation" or "Dragon Ball" in brand, logo, title or SEO). The logo and favicons are original drawings; only free-licensed fonts. A discreet "fan-made, unofficial tribute" note is allowed in the footer or rules page.

NO-SPY ROUND (rare surprise, 1 in 100, user request): the result verdict reads "Surprise : aucun espion !" (spec tag "Manche surprise", +0 point for all), Undercover shows one pair plate (`.pair.solo`, "Tout le monde avait"), voted players carry an "accusé à tort" chip, and the history row adds the sub-line "Manche surprise : aucun espion, personne ne marque". Nothing hints at it before the result.
