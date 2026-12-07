---
name: Spyfall Anime
description: A capsule machine for Spyfall rounds played over Discord; every card is one capsule, opened in private.
colors:
  machine: "#1a1a1c"
  shell: "#242426"
  seam: "#3a3a3d"
  seam-hi: "#4a4a4e"
  ink: "#f5f3ee"
  muted: "#c0c0c5"
  mark: "#8f8f96"
  paper: "#fbfaf7"
  paper-ink: "#1b1b1d"
  paper-muted: "#5d5d63"
  lieu: "#4fb3ff"
  objet: "#ffd23f"
  objet-lit: "#ffdc66"
  groupe: "#ff6159"
  perso: "#5fd8a4"
  champion: "#b893ff"
  people: "#ff9f43"
  capsule-silver: "#c3c6cd"
  alert: "#ff958e"
typography:
  display:
    fontFamily: "Mochiy Pop One, M PLUS Rounded 1c, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.4vw, 2.6rem)"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  ticket:
    fontFamily: "Mochiy Pop One, M PLUS Rounded 1c, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.6vw, 2.75rem)"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  code:
    fontFamily: "Mochiy Pop One, M PLUS Rounded 1c, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 400
    letterSpacing: "0.06em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Mochiy Pop One, M PLUS Rounded 1c, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1.2
  title:
    fontFamily: "Mochiy Pop One, M PLUS Rounded 1c, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.55
  body-small:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
  button:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
  caption:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
    lineHeight: 1.35
rounded:
  inset: "9px"
  field: "10px"
  control: "12px"
  panel: "14px"
  pill: "999px"
  round: "50%"
spacing:
  hair: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  panel: "22px"
  xl: "24px"
  xxl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.objet}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 18px"
  button-primary-hover:
    backgroundColor: "{colors.objet-lit}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 18px"
  button-ghost-small:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "8px 12px"
  button-choice:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 18px"
  dial:
    backgroundColor: "{colors.objet}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "8px 20px 8px 8px"
  dial-hover:
    backgroundColor: "{colors.objet-lit}"
  dial-knob:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.round}"
    size: "40px"
  capsule:
    size: "200px"
    width: "200px"
    height: "300px"
  capsule-game-desktop:
    size: "260px"
  capsule-game-phone:
    size: "58px"
  capsule-verdict:
    size: "60px"
  ticket:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.ticket}"
    rounded: "{rounded.control}"
    padding: "22px 20px"
  phase-stepper:
    backgroundColor: "{colors.machine}"
    rounded: "{rounded.control}"
    padding: "4px"
  phase-current:
    backgroundColor: "{colors.objet}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.inset}"
    padding: "8px 4px"
  phase-upcoming:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  phase-done:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
  verdict-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.headline}"
    rounded: "{rounded.control}"
    padding: "18px"
  panel:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "22px"
  input:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "11px 12px"
  tabs:
    backgroundColor: "{colors.machine}"
    rounded: "{rounded.control}"
    padding: "4px"
  tab-selected:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inset}"
    padding: "9px 8px"
  vote-tile:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 10px"
  status-pill:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  code-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.code}"
    rounded: "{rounded.control}"
    padding: "14px 16px"
---

# Design System: Spyfall Anime

## Overview

**Creative North Star: "The Capsule Machine"**

Every round is a pull from a gachapon machine. The page is the machine's body: a matte graphite shell with soft seams, and the only bright things on it are the plastic capsules and the one yellow lever you pull next. Your card is the capsule you got, twisted open in private: the two halves rotate apart and a white paper ticket slides out with the name on it. The spy pulls a clear, empty capsule.

The system is dark, rounded and calm, built for a tab sitting next to Discord for an hour. Density is moderate: two work areas on desktop (the capsule and its ticket on the left, the round's phase on the right), one column on a phone. Color carries meaning, never decoration: three capsule plastics name the three card categories, paper white marks the thing you read, yellow marks the thing you press. The game screen shows no list of possible answers; the capsule and its ticket are the only content about the card.

**Key Characteristics:**
- Graphite machine body in two tones, separated by 1px seams rather than shadows.
- Capsule plastics as the category system: sky blue Lieu, yellow Objet, tomato Groupe, mint Personnage, violet Champion (League of Legends), orange Personnalité (French personalities), clear for the spy, silver while still closed.
- White paper surfaces with dark ink for everything that is read as an outcome: the ticket, the verdict, the game code.
- A pop rounded display face for names and headings over a rounded workhorse body at 500 and 800.
- One springy ease for every mechanical motion; nothing moves when reduced motion is requested.

## Colors

A graphite body, three saturated capsule plastics, and a warm paper white.

### Primary
- **Gacha Yellow** (`objet`): the Objet plastic and, because there is one lever on this machine, the single action color: primary buttons, the coin dial, the current phase, focus rings, text selection, caret, links, checkbox accent and step-number markers. **Lit Yellow** (`objet-lit`) is its hover state only.

### Secondary
- **Sky Plastic** (`lieu`): the Lieu capsule, category dot and capsule rim. Category only.
- **Tomato Plastic** (`groupe`): the Groupe capsule, category dot and capsule rim. Category only.
- **Closed Silver** (`capsule-silver`): the capsule before it is opened, drawn as a brushed metal gradient. It says "not yet revealed" and carries no category.

### Neutral
- **Machine Graphite** (`machine`): the page ground, and the recessed wells set into panels (inputs, tab track, phase track, vote tiles, choice buttons, the capsule shelf).
- **Shell Graphite** (`shell`): raised panels, the sticky top bar, the machine housing, the selected tab.
- **Seam** (`seam`): 1px borders on every panel, pill and well; ghost button outlines.
- **Bright Seam** (`seam-hi`): hover border on inputs and anime tiles, the capsule label outline, the choice button stroke.
- **Shell Ink** (`ink`): primary text on graphite.
- **Shell Muted** (`muted`, #c0c0c5, about 8.5:1 on shell): secondary text, hints, upcoming phases, status pill labels, ballots. Raised from #adadb2 so every secondary text passes WCAG AA on the dark shell.
- **Mark** (`mark`, #8f8f96): non-text marks only (order-chip number rings, pending dots, arrows); it is at least 3:1 against shell and is never used for text.
- **Ticket Paper** (`paper`): the reading surface: ticket, verdict card, code box, dial knob.
- **Paper Ink** (`paper-ink`): text on paper and on yellow.
- **Paper Muted** (`paper-muted`): secondary text on paper (category line, notes).
- **Soft Alert** (`alert`): inline form errors on graphite. The only warning color; it is not a capsule.

### Named Rules
**The Plastic Means Category Rule.** Sky blue, yellow and tomato are capsule plastics and each one names a category (Lieu, Objet, Groupe). Blue and red never appear as interface chrome; a fourth category would need a fourth plastic, not a reuse.

**The One Lever Rule.** Yellow is the only interactive color. Each phase panel has exactly one yellow action; everything else is ghost, well or link.

**The Paper Reads Rule.** What a player must read as the answer (their card, the verdict, the game code) sits on paper with dark ink. Everything else lives on graphite.

## Typography

**Display Font:** Mochiy Pop One (with M PLUS Rounded 1c, system-ui)
**Body Font:** M PLUS Rounded 1c at 500, 700 and 800 (with system-ui, -apple-system, Segoe UI, Roboto)

**Character:** A chunky, friendly pop face that reads like the lettering on a capsule toy, paired with a round-terminal sans that stays quiet at small sizes. Both are self-hosted woff files.

### Hierarchy
- **Display** (400, clamp 1.75 to 2.6rem, 1.15): the home page headline only.
- **Ticket** (400, clamp 1.75 to 2.75rem, 1.15, centered, balanced): the card name on the opened ticket; the largest type on the game screen on purpose.
- **Code** (400, 1.75rem, +0.06em, tabular): the generated game code in its paper box.
- **Headline** (400, 1.4rem, 1.2): the verdict line ("Les agents gagnent").
- **Title** (400, 1.25rem, 1.25): panel headings and the brand wordmark.
- **Body** (500, 16px, 1.55): running text; lead paragraphs at 1.05rem capped at 60ch, FAQ answers at 65ch, ticket notes at 34ch.
- **Body small** (500, 0.875rem): hints and helper lines, in muted.
- **Label** (800, 0.875rem): form labels, phase names, status values. 700 is used for pill text and errors.
- **Button** (800, 1rem): every button and the dial.
- **Caption** (500, 0.8rem, 1.35): capsule captions, vote tile sub-lines, anime counts.

### Named Rules
**The Pop Face Names Things Rule.** Mochiy Pop One is for names and headings only: the headline, panel titles, the card name, the verdict, the code, the wordmark, and the "?" inside the spy capsule. It never sets body copy, labels or buttons.

**The Two Weights Rule.** Body text runs at 500, emphasis and controls at 800. Numbers that change (player, round, score, code) are tabular.

## Layout

A centered column of 1180px max, padded 28px 20px 72px. Below 900px the machine becomes a compact bar (see Compact Machine Bar) and everything stacks in one column with 24px gaps. From 900px the page splits into two work areas: a left track of 340 to 420px and a flexible right track; on the game screen the left track (the capsule machine) is sticky at 84px from the top so the card stays beside every phase. Inside a column, blocks stack at 20px; inside a panel, at 16px.

The sticky top bar holds the wordmark, the sound toggle and, during a game, three status pills (player, round, code). The round pill ("Manche N") only shows while a round is running, never in the lobby, and keeps its full label on phones. Below 520px padding tightens to 20px 14px 56px and the game capsule stays in its 58px compact bar. Below 640px the home capsule shelf goes from four columns to two and the how-to steps stack.

Spacing steps cluster on 4, 8, 12, 16, 20, 22 (panel padding), 24 and 28px.

## Elevation & Depth

Flat by default. Depth comes from tonal layering: graphite page, shell-tone panels on top, machine-tone wells cut back into them, each edge drawn with a 1px seam. The only cast shadow is a small lift on the selected tab (`0 1px 3px rgba(0,0,0,.4)`). The capsules carry their own material depth: a gloss highlight dot on each half, a soft vertical sheen, a colored inset rim on the top half and, when open, an inset shade at the bottom half's lip.

### Named Rules
**The Seam Not Shadow Rule.** Panels, tiles and cards separate by tone and a 1px seam, never by drop shadow. Gloss and sheen belong to capsule plastic only.

## Shapes

Everything is rounded, nothing is square. Panels take a 14px radius, controls and paper surfaces 12px, fields and small buttons 10px, the inner segments of tab and phase tracks 9px. Status chips, anime name chips, score chips, the capsule label and the dial are full pills; the knob and category dots are circles. The capsule is two half-discs whose radius equals the capsule width, joined at a band 4% wider than the body. Focus rings are 3px yellow with a 3px offset and an 8px radius.

### Named Rules
**The Round Machine Rule.** If it can be touched or read, its corners are rounded. Sharp corners do not exist in this world.

## Components

### Capsule (signature)
A sized object (`--cs`, 200px default; 190px on the desktop game screen during talk and vote, 58px below 900px, 104 to 118px on the home shelf, 60px in the verdict), 1.5 times as tall as it is wide.
- **Category plastic:** clear tinted top (the category color at 30% over a white sheen, with a gloss dot and a 70% category rim), a solid category-colored bottom half, and a band in the category color at 80% brightness.
- **Closed:** silver brushed gradient bottom, no category, a hidden "?".
- **Spy (clear):** both halves near-transparent white with a 3px white outline and a white band; a pop-face "?" shows inside. On paper (the verdict) the outline and band switch to paper ink.
- **Open:** the top half lifts and tilts (translate -3% / -40%, rotate -10deg), the bottom half drops and tilts the other way (translate 2% / 10%, rotate 4deg). Halves move over 0.7s on the system ease.
- **Hover (closed, as a button):** the top half twists -5deg and the label pill's border turns yellow, inviting the twist.
- **Label:** a pill under the capsule ("Tourne pour ouvrir", then "Refermer ma capsule").

### Ticket
The white slip that comes out of the opened capsule. Paper surface, 12px radius, 22px 20px padding, centered: card name in the ticket face, then a category dot with "Catégorie · Animé" in paper muted 800. The spy ticket reads "Tu es l'espion" with a hollow dot, plus one note naming the category. It reveals by growing its row from 0fr to 1fr while a clip-path wipes top to bottom and the slip rises 14px into place, all over 0.6s.

### Buttons
- **Shape:** 12px radius, 12px 18px padding, 800 1rem.
- **Primary:** yellow fill, paper ink text; hover goes to lit yellow; press nudges down 1px (0.15s).
- **Ghost:** transparent with a seam border and ink text; hover brightens the border to muted and fills a hair lighter. On paper (code box) the border and hover lighten to match the paper.
- **Small:** 8px 12px, 0.875rem, 10px radius; used for round navigation and bulk toggles.
- **Choice:** a machine-tone well with a 2px bright-seam stroke that turns yellow on hover; used for the two-way "Bonne réponse / Mauvaise réponse" call.
- **Link:** yellow, 800, underlined with a 4px offset.
- **Disabled:** 40% opacity, no press.

### Coin Dial
The pull lever for the next round, used only for "Manche suivante". A yellow pill (8px 20px 8px 8px) carrying a 40px paper knob with a dark horizontal slot. On hover the pill lights and the knob turns a quarter (90deg over 0.6s), like a coin dial.

### Phase Stepper
A machine-tone track (12px radius, 4px padding) split into three equal segments: Discussion, Vote, Résultat. The current phase is a yellow segment with paper ink; finished phases turn ink; upcoming phases stay muted. The current one carries `aria-current="step"`. On the home page the same phase names appear as small graphite pills above each how-to step.

### Verdict Card
A paper card (12px radius, 18px padding) with a 60px capsule on the left and text on the right: the headline in the pop face, then a muted sentence with names and the answer set in paper ink 800. Agents winning shows the open capsule in the card's category; the spy winning shows the clear capsule drawn in paper ink; a cancelled round ("Manche annulée") shows a neutral silver closed capsule on the void, with no reveal animation, no vote count and no ballots. Below it, the score pills prefixed by the label "Manches gagnées" (Espion, Agents), then the coin dial with a ghost "Retour au salon" beside it once the round is finished. When fewer than 3 players remain, the dial is disabled with a visible line ("Il faut au moins 3 joueurs présents pour continuer.") and "Retour au salon" becomes the primary button; the others read that the host can bring everyone back to the lobby.

### Vote Tiles
An auto-filling grid of machine-tone wells (minimum 130px, 8px gaps, 12px radius), one per player, with an optional caption line (pseudo, "toi"; a small "Ton vote" on the chosen tile). Hover turns the border yellow. At 520px and below the grid is a single full-width column.

### Mode Switch
A two-option segmented control in a fieldset with the legend "Mode de jeu" (Spyfall, Undercover) on the Créer tab. Same track as the Tabs (machine-tone well, seam border, 12px radius, 4px padding); the options are visually hidden radio inputs with labels, the checked one is a shell-tone segment with ink text and the small shadow. A hint line below describes the chosen mode. Keyboard focus draws the yellow outline on the label.

### Word Log
A table of the round's words in the Undercover talk, vote and result panels: one row per player in turn order, one column per turn ("Tour 1", "Tour 2"). Machine-tone well, seam grid lines, 12px radius, 0.9rem. Given words are 800 ink; pending cells are muted "…"; skipped turns read "tour passé"; the cell of the player whose turn it is is a yellow segment with paper ink ("à toi" or "à lui").

### Pair Reveal
In the Undercover verdict, a two-column grid of paper tiles under the verdict card ("Les agents avaient", "L'espion avait"). Each tile has a muted caption, the character in the pop face (1.25rem), and its universe in paper muted. Stacks to one column on phones.

### Universe Grid
On the Thèmes tab in Undercover mode: the same checkbox tiles as the anime themes (auto-fill, 200px minimum), grouped under "Animés" and "Jeux vidéo", each tile showing its pair count (or "crossovers seulement"). A single "Crossovers" tile in its own group carries the count of crossover pairs possible with the current selection. Unchecked tiles dim. Small ghost shortcuts sit by the title: "Que les animés", "Que les jeux vidéo", "Tout" and "Rien" (the filters and "Rien" leave the Crossovers tile as it was). When no pair is in play, a red `.err` warning line ("Aucune paire en jeu : coche au moins un univers.") shows under the count and on the mobile strip, in lieu of colour alone; Spyfall themes get the equivalent capsule line. A live count of pairs in play closes the panel.

### Vote Count Chips
At the result, the vote count is shown as small chips in the voted-list style (seam-bordered pills, "pseudo · n voix"); every player is listed, including those with 0 voix, and the accused is a yellow segment with paper ink. On a tie at the top nobody is accused: the tied players carry a 2px bright-seam border and ink text ("ex aequo"), never the yellow reserved for the accused. A cancelled round shows no chips at all (the list is hidden and emptied).

### Compact Machine Bar
Below 900px the machine panel becomes a thin row (6px 14px padding): the capsule at 58px beside its label, the ticket hidden; the capsule button is the only control for the card (the open card appears as the Card Memo strip right below the bar). The action (word input, question form, Oui/Non) stays above the fold at 375x812. On desktop the capsule shrinks from 260px to 190px during talk and vote.

### Card Memo
Phones only (below 900px), all phases including the result: a paper strip directly under the compact bar, inside the machine, showing the name and universe (agents, Undercover) or the category hint (Spyfall spy). It has no control of its own: the capsule bar toggles it (`aria-controls="ticket-wrap memo-card"`). Hidden by default, wipes in when opened, wraps long names (`overflow-wrap:anywhere`). From 900px it is not displayed, the capsule's ticket does the job.

### Asked Card
The pending question in Spyfall: a paper card with the who-line muted above and the question in the body face, weight 800, 1.15rem, line-height 1.4 (`text-wrap:pretty`, wraps anywhere). Never the display face: free player text is not a name or a title.

### Host-offline Banner
A shell-tone strip with a bright-seam border (12px radius) at the top of the game column, under the phase stepper and outside any zone re-rendered by `setHtml`. It reads "L'host (Ana) est hors ligne." (or "a quitté la partie"); after 45 seconds it adds a small "Devenir l'host" button in the same place. A toast announces each host change.

### Inline Confirmation
Destructive or irreversible actions (leave, back to lobby, kick, skip a turn, the guess verdict) open a `.confirm` box in place of the button: a machine-tone well with a bright-seam border, one sentence saying what happens, a yellow confirm button and a ghost cancel. The box freezes re-rendering of its zone until it closes.

### Order Chips
The turn order is a wrap-friendly list of pills, labelled "Ordre de jeu et tours joués" with a count "(tours joués : n/total)" computed on the players still present (a skipped turn counts as played); only players who are present, or were in the round, are listed; your own pill reads "(toi)" and the host's reads "host" (text tags in the Presence Tag style); each carries its own number in a ring (mark border; yellow once done, paper ink when current; dashed for a player who left), so no arrow can be orphaned at a line end on 375px.

### Host Tools
A collapsed "Outils de l'host" disclosure on every phase: skip the current turn (explains that it uses up that player's question or word), answer for the asked player, kick a player, back to the lobby. Each action asks for confirmation (except the lobby shortcut at the result, where the round is over). When the host is offline, a host-offline banner (below) shows above the phase panels; the "Joueurs" list keeps everyone, including players who left. "Retour au salon" and "Quitter la partie" are kept apart.

### Presence Tag
A small muted text tag after a name: "hors ligne", "parti" (struck-through name), "host" or "(toi)". Always text, never color alone.

### Scoreboard
A compact table (named by its visible heading through `aria-labelledby`, no caption; columns: player, parties, victoires, espion) followed by a `.hint` legend line ("Victoires : manches gagnées par le joueur, comme agent ou comme espion."), then the round history list ("Manche n · mode · carte ou paire · espion · gagnant"). Shown in the result next to the verdict and in the lobby after a game. Numbers are tabular and right-aligned.

### Result Reveal
On entering the result phase the page scrolls to and focuses the verdict. The mini capsule closes to silver then reopens over 350ms to show the true answer (Spyfall) or both characters (Undercover); the headline pops. Score and "Manche suivante" sit right under the verdict, and the log folds into a collapsible below. Reduced motion shows the final state with no animation.

### Sound Toggle
An icon button in the top bar (`aria-pressed`, on by default, remembered in localStorage). When it becomes your turn the tab title flashes, the device vibrates if supported, the input takes focus and two soft notes play if sound is on.

### Inputs / Fields
Machine-tone well, seam border, 10px radius, 11px 12px padding, 500 1rem. Hover brightens the border; focus turns it yellow with no outline. Labels sit 6px above in 800 0.875rem. The join code field is uppercase, 800, tracked +0.12em and tabular.

### Tabs
A machine-tone track holding three equal buttons (Créer, Thèmes, Rejoindre). Unselected tabs are muted text; the selected one is a shell-tone segment with ink text and the system's single small shadow.

### Panels and Chips
Panels are shell-tone, seam-bordered, 14px radius, 22px padding (18px on phones), stacking content at 16px. Status, score and anime chips are seam-bordered pills (4px 12px) with 700 text and 800 values.

### Motion
One ease for everything mechanical: `cubic-bezier(.16,1,.3,1)`, a fast start with a soft landing. Durations: capsule halves 0.7s, ticket reveal and dial knob 0.6s, the spy "?" fades in over 0.4s after 0.15s, button feedback 0.15s. Under `prefers-reduced-motion: reduce`, every transition on every element and pseudo-element is removed, so states switch instantly.

## Do's and Don'ts

### Do:
- **Do** give every card category its plastic: Lieu sky blue, Objet yellow, Groupe tomato, and draw the spy as a clear capsule with a white outline.
- **Do** keep the closed capsule silver until the player opens it; category color appears only after the twist.
- **Do** put the card name, the verdict and the game code on paper with paper ink.
- **Do** keep one yellow action per phase panel; round navigation and quit stay small ghost buttons.
- **Do** use the coin dial for the next-round pull and nothing else.
- **Do** run every mechanical motion on the one ease (`cubic-bezier(.16,1,.3,1)`) and honor reduced motion by dropping transitions.
- **Do** separate surfaces by graphite tone and 1px seams.

### Don't:
- **Don't** show a list of possible answers on the game screen; the user removed it because it made the spy's guess too easy.
- **Don't** draw or embed anime artwork, logos or characters; anime and card names are text only.
- **Don't** use blue or red for buttons, links, focus or status; they are capsule plastics.
- **Don't** add drop shadows to panels, tiles or cards.
- **Don't** set body copy, labels or buttons in Mochiy Pop One.
- **Don't** reveal a card's category color on the closed capsule.
