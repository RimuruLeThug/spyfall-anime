---
name: Capsule Inc
description: A friendly gadget lab for spy games played over Discord; every card is one numbered capsule, opened in private.
colors:
  machine: "#eef2f7"
  shell: "#ffffff"
  seam: "#d3dbe6"
  seam-hi: "#aab6c6"
  edge: "#8793a6"
  ink: "#12203a"
  muted: "#4a5870"
  mark: "#77849a"
  off-ink: "#5b677d"
  paper: "#e9f1ff"
  paper-ink: "#12203a"
  paper-muted: "#465672"
  brand: "#1657d9"
  brand-hi: "#0f46b8"
  on-brand: "#ffffff"
  brand-soft: "#e6efff"
  lieu: "#0ea5a8"
  objet: "#f4b400"
  groupe: "#e5483f"
  perso: "#2fae6b"
  champion: "#8a5cf0"
  people: "#f07f1c"
  capsule-silver: "#c3c6cd"
  danger: "#c2271b"
typography:
  display:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.75rem, 3.4vw, 2.6rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  ticket:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(1.75rem, 3.6vw, 2.75rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  code:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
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
  spec:
    fontFamily: "M PLUS Rounded 1c, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.1em"
    fontFeature: "tnum"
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
  memo: "10px"
  plate: "12px"
  field: "14px"
  panel: "20px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  page: "28px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "12px 22px"
  button-primary-hover:
    backgroundColor: "{colors.brand-hi}"
  button-ghost:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  button-ghost-hover:
    backgroundColor: "{colors.brand-soft}"
  dial:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "8px 20px 8px 8px"
  input:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "11px 14px"
  tabs:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.muted}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "4px"
  vote-tile:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.field}"
    padding: "12px 10px"
  ticket:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.ticket}"
    rounded: "{rounded.plate}"
    padding: "22px 20px"
  verdict-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.headline}"
    rounded: "{rounded.plate}"
    padding: "18px"
  phase-stepper:
    backgroundColor: "{colors.machine}"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "4px"
  phase-stepper-current:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.inset}"
  panel:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "22px"
---

# Design System: Capsule Inc

## Overview

**Creative North Star: "The Capsule Lab"**

Capsule Inc is a clean research lab that hands each player one sealed, numbered capsule. The page is the lab: white enamel panels on an off-white floor, hairline seams, pill-shaped controls, and exactly one confident blue for everything you press. The bright things are the capsule plastics, which name the card categories, and the pale blue label plates, which carry what you read. Your card is the capsule you were handed, twisted open in private: the two halves rotate apart and a label plate slides out with the name on it. The spy is handed a clear, empty capsule.

The system is light, rounded and calm, built for a tab sitting next to Discord for an hour. Density is moderate: two work areas on desktop (the capsule on the left, the round on the right), one column on a phone. The game screen shows no list of possible answers; the capsule and its plate are the only content about the card.

**Key Characteristics:**
- White enamel and lab-floor surfaces separated by 1px seams, not shadows.
- One blue for every action, the focus ring and the brand pill.
- Capsule plastics as the category system, clear for the spy, silver while closed.
- Pale blue label plates with dark ink for everything read as an outcome.
- One rounded family, M PLUS Rounded 1c, at 500 and 800, with small uppercase spec tags and tabular numerals.
- Light theme only, AA contrast, 3px focus ring, reduced motion respected.

## Colors

A cool, bluish neutral base, one brand blue, and six capsule plastics.

### Primary
- **Capsule Blue** (`#1657d9`): every pressable thing: solid buttons, the dial, the current phase, the focus ring, the caret, text selection, the "Inc" pill.
- **Capsule Blue Deep** (`#0f46b8`): hover and pressed state of the solid blue.
- **Blue Wash** (`#e6efff`): hover fill of ghost controls and chosen tiles.
- **On Blue White** (`#ffffff`): text on solid blue.

### Secondary
- **Lieu Teal** (`#0ea5a8`), **Objet Amber** (`#f4b400`), **Groupe Tomato** (`#e5483f`), **Perso Mint** (`#2fae6b`), **Champion Violet** (`#8a5cf0`), **Personnalité Orange** (`#f07f1c`): capsule plastics, one per card category.
- **Alert Red** (`#c2271b`): errors and destructive confirmations only; AA on white.

### Neutral
- **Lab Floor** (`#eef2f7`): page background, field and segmented-track fill.
- **Enamel White** (`#ffffff`): panels and the top bar.
- **Seam Grey** (`#d3dbe6`) and **Seam Steel** (`#aab6c6`): 1px seams and the top bar hairline.
- **Control Edge** (`#8793a6`): borders of inputs and choice tiles.
- **Lab Ink** (`#12203a`): all primary text and the capsule outlines.
- **Spec Muted** (`#4a5870`): secondary text, tinted from the blue hue, 4.5:1 or better on white and lab floor.
- **Printed Mark** (`#77849a`) and **Disabled Ink** (`#5b677d`): non-text marks and disabled labels. Disabled Ink is also the placeholder colour; it reads 5.70:1 on white and 5.07:1 on the lab floor (`--machine`).
- **Label Plate Blue** (`#e9f1ff`), **Plate Ink** (`#12203a`), **Plate Muted** (`#465672`): the reading plate and its text.
- **Closed Capsule Silver** (`#c3c6cd`): the sealed capsule before it is opened.

### Named Rules
**The Blue Is The Only Button Rule.** Everything pressable is blue, or an outlined pill that turns blue on hover. Each phase panel has exactly one solid blue action. No yellow, no second action color.

**The Plastic Means Category Rule.** The six plastics each name one card category and never appear as interface chrome. A new category needs a new plastic, not a reuse.

**The Label Plate Reads Rule.** What a player must read as the answer (their card, the verdict, the game code) sits on a pale blue plate with a 1.5px blue border and dark ink. Everything else lives on white or lab floor.

## Typography

**Display Font:** M PLUS Rounded 1c at 800 (system-ui fallback)
**Body Font:** M PLUS Rounded 1c at 500 (system-ui fallback)

**Character:** one friendly rounded family, embedded as latin subsets (SIL OFL 1.1). Hierarchy comes from weight, size and the small uppercase spec tag, never from a second face.

### Hierarchy
- **Display** (800, `clamp(1.75rem, 3.4vw, 2.6rem)`, 1.15): home headline only.
- **Ticket** (800, `clamp(1.75rem, 3.6vw, 2.75rem)`, 1.15): the card name; the largest type in the game.
- **Headline** (800, 1.4rem): the verdict line.
- **Title** (800, 1.25rem): panel headings and the wordmark.
- **Code** (800, 1.75rem, tabular): the room code.
- **Body** (500, 16px, 1.55): running text, capped at 65ch.
- **Label** (800, 0.875rem): form labels, phase names, status values.
- **Spec** (800, 0.72rem, uppercase, +0.1em): printed tags such as "Fiche", "Code salon", "No. 3".
- **Caption** (500, 0.8rem): capsule captions and counts.

### Named Rules
**The Numbers Are Printed Rule.** Numbers that change (player, round, score, code, capsule number) use tabular numerals; capsule numbers read as printed uppercase tags, never as decoration.

## Layout

Single page, max width 1180px, 20px side padding. Desktop (900px and up): a sticky left work area (the capsule machine, 260px capsule in the lobby and result, 190px during talk and vote) and a flexible right work area (phase stepper, "Ta carte" memo, phase panel with the one primary action, round navigation, host tools). Below 900px the machine becomes a thin bar with the capsule at 58px beside its label so the action stays visible at 375x812. Breakpoints: 520px (phone), 640px (reflow of plastics and showcase), 900px (split). Spacing is a 4px-based rhythm: tight groups of 8 to 12px, panels padded 22px, 24px between columns, more space above a heading than below. Pages never scroll horizontally.

## Elevation & Depth

Flat and tonal. Depth comes from enamel white on lab floor and a 1px seam, not from shadow. The only cast shadow is a hairline lift under the selected tab segment; the top bar carries a 2px blue line over a stacked hairline; inputs get a soft blue halo on focus. Gloss and inner shade belong to capsule plastic only. Shadows always have an offset and a soft blur, and never a zero-offset colored halo as decoration.

### Named Rules
**The Seam Not Shadow Rule.** Panels, tiles and plates separate by tone and a 1px seam. Nothing floats.

## Shapes

Controls, chips, tabs and the status pills are full pills (999px). Panels are 20px, plates and the phase track 12px, fields and vote tiles 14px, inner segments 9 to 10px. Capsules are true half-circle ends with a band. The capsule itself is the "open" control.

### Named Rules
**The Everything Is A Pill Or A Rounded Panel Rule.** If it can be touched or read, its corners are rounded. Sharp corners do not exist in this world.

## Components

### Buttons
Solid blue pill with white text, 12px 22px; hover Capsule Blue Deep; active moves 1px down; disabled becomes transparent with a dashed edge and Disabled Ink. Ghost: outlined pill, ink text, blue border and blue wash on hover. The Coin Dial is a blue pill with a paper knob that turns a quarter on hover, used only for "Manche suivante".

### The Capsule
Signature object. A clear tinted top half and a plastic bottom half, each with an inked rim and a band; the closed capsule is silver; the spy's is clear with an ink outline and a "?". Desktop machines carry a printed "No. n" plate. The halves rotate apart to open (0.7s, one exponential ease).

### Label Plates
Ticket, verdict, game code and the "Ta carte" memo: Label Plate Blue, 1.5px blue border, 12px radius, spec tag in Plate Muted, content in Plate Ink.

### Inputs, Tabs and Tiles
Fields: lab floor fill, Control Edge border, 14px radius; focus turns the border blue with a soft halo and the 3px outline. Tabs and the mode switch: pill track, selected segment is an enamel white pill. Vote tiles: 14px, tabular, blue border when chosen.

### Phase Stepper
Three-segment track: current phase solid blue with white text, done phases in ink, upcoming muted.

### Brand and Logo
The mark is an original capsule drawn from scratch: a white pill tilted 24 degrees, its left half filled blue, a 3px ink outline, a central ink band and a small highlight. The wordmark is "Capsule" in M PLUS Rounded 1c 800 followed by an "Inc" pill in Capsule Blue. The favicons (`favicon.ico`, `favicon-192.png`, `apple-touch-icon.png`, `icon.svg`) and `og.png` are original: the PNGs are rendered on 2026-12-07 from `icon.svg` and original HTML+CSS with headless Chrome, with no third-party imagery; the only font is M PLUS Rounded 1c (OFL).

The name "Capsule Inc" is a playful fan nod, and the site is an unofficial tribute (stated in the footer and the rules page). Spyfall and Undercover are mode names only.

## Do's and Don'ts

### Do
- **Do** give every card category its plastic and draw the spy as a clear capsule with an ink outline.
- **Do** keep the closed capsule silver until the player opens it; category color appears only after the twist.
- **Do** put the card name, the verdict and the game code on a label plate.
- **Do** keep one solid blue action per phase panel; navigation and quit stay small ghost pills.
- **Do** keep the 3px blue focus ring on every control and respect `prefers-reduced-motion`.
- **Do** keep text at 4.5:1 or better on its surface, with secondary text tinted blue-grey.

### Don't
- **Don't** use any third-party logo, lettering, character, star-ball motif or artwork. The logo and favicons are original drawings.
- **Don't** write the names of the source franchise or its corporation in the brand, logo, title or SEO.
- **Don't** use yellow, or any plastic color, as an action color.
- **Don't** nest cards, add eyebrow labels, number sections 01/02/03, or use gradient text or one-sided border bars.
- **Don't** separate surfaces with drop shadows, hard offset shadows or zero-offset colored halos.
- **Don't** use emoji or Unicode glyphs as icons; icons are inline SVG.
- **Don't** show a list of possible answers on the game screen.
