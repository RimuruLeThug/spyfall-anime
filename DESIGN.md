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
  off-ink: "#525e75"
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
  lip: "#c3cedd"
  brand-lip: "#0c3a9a"
  plate: "#f6f9fd"
  rivet: "#b6c2d3"
  grid-dot: "#cfd9e8"
  grid-line: "#dde5f0"
  stripe-b: "#cfe0ff"
  danger: "#b02218"
  on-danger: "#ffffff"
  on-ink: "#ffffff"
  raise: "#ffffff"
  rivet-hi: "#ffffff"
  stripe-a: "#1657d9"
  band-a: "#8fb0ea"
  band-b: "#e6efff"
  brand-ink: "#1657d9"
  plate-line: "#1657d9"
  toast-bg: "#12203a"
  toast-ink: "#ffffff"
  knob: "#e9f1ff"
  knob-mark: "#12203a"
  cap-rim: "#12203a"
  logo-fill: "#ffffff"
  logo-line: "#12203a"
  machine-dark: "#121b2e"
  shell-dark: "#1c2841"
  raise-dark: "#2e3d5e"
  plate-dark: "#253352"
  lip-dark: "#070b15"
  seam-dark: "#33435f"
  seam-hi-dark: "#475a80"
  edge-dark: "#7a8cb0"
  ink-dark: "#e9effc"
  muted-dark: "#aab8d4"
  mark-dark: "#8291b2"
  off-ink-dark: "#a3b1cc"
  on-ink-dark: "#121b2e"
  paper-dark: "#13295a"
  paper-ink-dark: "#edf3ff"
  paper-muted-dark: "#b7c7e8"
  brand-dark: "#336aeb"
  brand-hi-dark: "#2859d0"
  brand-lip-dark: "#153585"
  brand-ink-dark: "#8db4ff"
  brand-soft-dark: "#21376b"
  on-brand-dark: "#ffffff"
  plate-line-dark: "#4a80f5"
  danger-dark: "#ff9486"
  on-danger-dark: "#2a0a06"
  lieu-dark: "#19b8bb"
  objet-dark: "#f4b400"
  groupe-dark: "#f0564c"
  perso-dark: "#36bd75"
  champion-dark: "#9d78f5"
  people-dark: "#f58a2a"
  grid-dot-dark: "#22304c"
  grid-line-dark: "#19243b"
  rivet-dark: "#3f4f72"
  rivet-hi-dark: "#7486ab"
  stripe-a-dark: "#3b70e4"
  stripe-b-dark: "#1a2e5c"
  band-a-dark: "#34539a"
  band-b-dark: "#1f2f55"
  toast-bg-dark: "#33446a"
  toast-ink-dark: "#e9effc"
  toast-edge-dark: "#475a80"
  knob-dark: "#edf3ff"
  knob-mark-dark: "#13295a"
  cap-rim-dark: "#0a101c"
  logo-fill-dark: "#e9effc"
  logo-line-dark: "#0b1322"
typography:
  display:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.4vw, 2.6rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  ticket:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.6vw, 2.75rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  code:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    letterSpacing: "0"
    fontFeature: "tnum"
  headline:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0"
  title:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "0"
  body:
    fontFamily: "Nunito, Baloo 2, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.55
  body-small:
    fontFamily: "Nunito, Baloo 2, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.55
  label:
    fontFamily: "Nunito, Baloo 2, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
  spec:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.1em"
    fontFeature: "tnum"
  button:
    fontFamily: "Baloo 2, Nunito, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
  caption:
    fontFamily: "Nunito, Baloo 2, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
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
  button-primary-lip:
    backgroundColor: "{colors.brand-lip}"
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
  code-plate:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    typography: "{typography.code}"
    rounded: "{rounded.plate}"
    padding: "10px 12px"
  number-plate:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.muted}"
    typography: "{typography.spec}"
    rounded: "6px"
    padding: "3px 10px"
---

# Design System: Capsule Inc

## Overview

**Creative North Star: "The Capsule Lab"**

Capsule Inc is a clean research lab that hands each player one sealed, numbered capsule. The page is the lab, in two themes: by day, riveted white enamel panels with a solid lip under them, standing on an off-white blueprint floor; by night, the same lab with the lights down, raised blue-slate enamel on a deep slate floor. The theme follows the system by default, a header toggle switches it and the choice is saved. Both themes have with blue hazard frames on the things you must not miss, pill-shaped controls, and exactly one confident blue for everything you press. The bright things are the capsule plastics, which name the card categories, and the pale blue label plates, which carry what you read. Your card is the capsule you were handed, twisted open in private: the two halves rotate apart and a label plate slides out with the name on it. The spy is handed a clear, empty capsule.

The system is rounded, chunky and playful, built for a tab sitting next to Discord for an hour. It carries ornament on purpose (the owner asked for motifs, not flat minimalist surfaces), but the ornament lives on surfaces, frames and bands, never under the text you read. Density is moderate: two work areas on desktop (the capsule on the left, the round on the right), one column on a phone. The game screen shows no list of possible answers; the capsule and its plate are the only content about the card.

**Key Characteristics:**
- White enamel panels with rivets and a solid 3px lip, on a blueprint-grid floor; seams, lips and rivets, never blurred shadows.
- Blue hazard stripes on frames and bands (top bar, game-code plates, host tools), halftone and capsule-pattern bands on the showcase.
- One blue for every action, the focus ring and the brand pill.
- Capsule plastics as the category system, clear for the spies, silver while closed.
- Pale blue label plates with dark ink for everything read as an outcome.
- Two bold rounded families: Baloo 2 (800) for display and Nunito (600 body, 800 emphasis) for reading, with small uppercase spec tags and tabular numerals.
- Two themes, light and dark: the system setting by default, a header toggle (aria-pressed sun/moon button) and a saved choice; every colour is a token with a light and a dark value.
- AA contrast in both themes, 3px focus ring, reduced motion respected.

## Colors

A cool, bluish neutral base, one brand blue, and six capsule plastics.

### Primary
- **Capsule Blue** (`#1657d9`): every pressable thing: solid buttons, the dial, the current phase, the focus ring, the caret, text selection, the "Inc" pill.
- **Capsule Blue Deep** (`#0f46b8`): hover and pressed state of the solid blue.
- **Blue Wash** (`#e6efff`): hover fill of ghost controls and chosen tiles.
- **On Blue White** (`#ffffff`): text on solid blue.

### Secondary
- **Lieu Teal** (`#0ea5a8`), **Objet Amber** (`#f4b400`), **Groupe Tomato** (`#e5483f`), **Perso Mint** (`#2fae6b`), **Champion Violet** (`#8a5cf0`), **Personnalité Orange** (`#f07f1c`): capsule plastics, one per card category.
- **Alert Red** (`#b02218`): errors and destructive confirmations only; AA on white (`#ff9486` in dark, 6.88:1 on the dark shell). **On Alert** (`#ffffff`, `--on-danger`; `#2a0a06` in dark): text on a solid alert-red button.

### Neutral
- **Lab Floor** (`#eef2f7`): page background, field and segmented-track fill.
- **Enamel White** (`#ffffff`): panels and the top bar.
- **Seam Grey** (`#d3dbe6`) and **Seam Steel** (`#aab6c6`): 1px seams and the top bar hairline.
- **Control Edge** (`#8793a6`): borders of inputs and choice tiles.
- **Lab Ink** (`#12203a`): all primary text and the capsule outlines.
- **Spec Muted** (`#4a5870`): secondary text, tinted from the blue hue, 4.5:1 or better on white and lab floor. (Light values listed here; the dark values are in Themes.)
- **Printed Mark** (`#77849a`) and **Disabled Ink** (`#525e75`): non-text marks and disabled labels. Disabled Ink is also the placeholder colour; it reads 6.53:1 on white and 5.81:1 on the lab floor (`--machine`).
- **Label Plate Blue** (`#e9f1ff`), **Plate Ink** (`#12203a`), **Plate Muted** (`#465672`): the reading plate and its text.
- **Closed Capsule Silver** (`#c3c6cd`): the sealed capsule before it is opened.
- **Panel Lip** (`#c3cedd`) and **Button Lip** (`#0c3a9a`, the deep blue under solid buttons): the solid 3px lips; **Number Plate** (`#f6f9fd`): fill of the small printed tags.
- **Rivet** (`#b6c2d3`), **Grid Dot** (`#cfd9e8`), **Grid Line** (`#dde5f0`) and **Stripe Wash** (`#cfe0ff`, the pale partner of Capsule Blue in hazard stripes): pattern colours only, never used for text or fills of controls.

### Named Rules
**The Blue Is The Only Button Rule.** Everything pressable is blue, or an outlined pill that turns blue on hover. Each phase panel has exactly one solid blue action. No yellow, no second action color.

**The Plastic Means Category Rule.** The six plastics each name one card category and never appear as interface chrome. A new category needs a new plastic, not a reuse.

**The Label Plate Reads Rule.** What a player must read as the answer (their card, the verdict, the game code) sits on a pale blue plate with a 1.5px blue border and dark ink. Everything else lives on the enamel panel (white by day, slate by night) or the floor.

## Typography

**Display Font:** Baloo 2 at 800 (Nunito, then system-ui, as fallback)
**Body Font:** Nunito at 600, 800 for emphasis (Baloo 2, then system-ui, as fallback)

**Character:** two chunky, friendly rounded families, self-hosted as latin variable woff2 subsets (SIL OFL 1.1). The previous family (M PLUS Rounded 1c) was judged too thin at body sizes, so nothing in the system is lighter than 600. Baloo 2 gives the heavy, bubbly display voice; Nunito keeps running French text sturdy and readable with full accents. Hierarchy comes from weight, size and the small uppercase spec tag.

### Hierarchy
- **Display** (Baloo 2 800, `clamp(1.75rem, 3.4vw, 2.6rem)`, 1.15, -0.01em): home headline only.
- **Ticket** (Baloo 2 800, `clamp(1.75rem, 3.6vw, 2.75rem)`, 1.15, -0.01em): the card name; the largest type in the game.
- **Headline** (Baloo 2 800, 1.4rem): the verdict line.
- **Title** (Baloo 2 800, 1.25rem, tracking 0): panel headings and the wordmark.
- **Code** (Baloo 2 800, 1.75rem, tabular): the room code.
- **Body** (Nunito 600, 16px, 1.55): running text, capped at 65ch.
- **Label** (Nunito 800, 0.875rem): form labels, phase names, status values.
- **Spec** (Baloo 2 800, 0.72rem, uppercase, +0.1em, tabular): printed tags such as "Fiche", "Code salon", "No. 3".
- **Caption** (Nunito 600, 0.8rem): capsule captions and counts.

### Tracking and numerals
Baloo 2 is already open and wide, so display sizes use only -0.01em (h1, ticket) or 0 (headings, wordmark); the old -0.02em tightening is gone. Only the uppercase spec tag is tracked out (+0.1em). Numbers that change use tabular numerals (`font-variant-numeric: tabular-nums`).

### Named Rules
**The Numbers Are Printed Rule.** Numbers that change (player, round, score, code, capsule number) use tabular numerals; capsule numbers read as printed uppercase tags, never as decoration.

**The Nothing Is Hairline Rule.** No text below weight 600 and no thin faces. Muted text gets its hierarchy from colour and size, not from a lighter weight.

## Themes

Two complete themes, each composed rather than inverted. Light is the default look described above; dark is "the same lab with the lights down": blue-slate enamel, never black, with no glow and no neon.

**Mechanics.** The theme is the `data-theme` attribute ("light" or "dark") on `<html>`. With no attribute the system setting decides (`prefers-color-scheme`); an explicit attribute wins. The choice lives in `localStorage` under the key `capsule-theme` (raw value "light" or "dark"), shared by `index.html`, `regles.html`, `404.html` and `mentions-legales.html`. A tiny inline script in `<head>`, before `<style>`, applies the saved choice before first paint so there is no flash of the wrong theme. `color-scheme: light` / `dark` is set in each token block so scrollbars, form controls and the caret match, and two `<meta name="theme-color">` tags (one per scheme, `#ffffff` and `#1c2841`) colour the browser chrome; the script updates them when the choice overrides the system. The dark tokens are written twice, between `/*dark:start*/` and `/*dark:end*/`, once inside `@media (prefers-color-scheme: dark)` for the system default and once under `:root[data-theme="dark"]`; `tests/theme.test.js` checks both copies are identical and that no colour literal exists outside the token blocks.

**Dark palette.**
- **Deep Slate Floor** (`#121b2e`, `--machine`): page background and field fill. **Slate Enamel** (`#1c2841`, `--shell`): panels and the top bar. **Raised Slate** (`#2e3d5e`, `--raise`) and **Plate Slate** (`#253352`, `--plate`): raised controls and small printed tags. **Panel Lip** (`#070b15`, `--lip`): the solid lip, darker than the floor so panels still look raised.
- **Seam** (`#33435f`), **Seam Steel** (`#475a80`), **Control Edge** (`#7a8cb0`, 5.08:1 on the floor, 4.34:1 on the shell).
- **Night Ink** (`#e9effc`, 12.75:1 on the shell, 14.91:1 on the floor), **Night Muted** (`#aab8d4`, 7.36:1 on the shell), **Night Disabled Ink** (`#a3b1cc`, 6.80:1 on the shell), **Printed Mark** (`#8291b2`).
- **Label Plate Navy** (`#13295a`, `--paper`) with **Plate Ink** (`#edf3ff`, 12.64:1) and **Plate Muted** (`#b7c7e8`, 8.27:1): the reading plate is a deep navy plate with light ink, still the most distinct surface on screen.
- **Capsule Blue** (`#336aeb`) with white text (4.77:1, solid buttons, dial, current phase), deep **`#2859d0`** on hover, **Button Lip** `#153585`; **Blue Ink** (`#8db4ff`, `--brand-ink`): blue used as text, link and focus ring, 7.07:1 on the shell and 8.27:1 on the floor; **Blue Wash** (`#21376b`) for hover and chosen tiles; plate border `#4a80f5` (3.82:1 on the plate).
- **Alert Red** `#ff9486` (6.88:1 on the shell), with dark ink **`#2a0a06`** (`--on-danger`) on the solid red button.
- **Plastics**, lifted for dark and still the same six hues: Lieu `#19b8bb`, Objet `#f4b400`, Groupe `#f0564c`, Perso `#36bd75`, Champion `#9d78f5`, Personnalité `#f58a2a`; each is at least 4.11:1 on shell, floor and plate.

**Motifs re-tuned.** Blueprint floor: dots `#22304c`, lines `#19243b`, a few percent lighter than the floor so the grid is visible but quiet. Rivets: `#3f4f72` with a `#7486ab` highlight. Header band (`--band-a/b`): `#34539a` over `#1f2f55`. Hazard frames: `--stripe-a` `#3b70e4` over `--stripe-b` `#1a2e5c` (3.24:1 against the shell). Neutral stripes `rgba(233,239,252,.14)`, hatch `rgba(233,239,252,.07)`, halftone `rgba(74,128,245,.16)` (light-blue dots on dark instead of blue on white). Capsule-pattern band: outline `#2d3c58`. Inset wells use `rgba(0,0,0,.28)` shade. Red hazard frames derive from `--danger` through `color-mix` (28% in light, 55% in dark). Capsule plastics keep their tinted top half at a stronger tint (42% against 30%) and a near-black rim (`#0a101c`); the logo pill is light with a dark outline (`#e9effc` / `#0b1322`). Toasts are a raised slate (`#33446a`, `#e9effc` text, 8.37:1) with a `#475a80` edge. The disc knob of the dial stays a pale plate (`#edf3ff`, mark `#13295a`).

**Contrast rule.** Every pair above is verified by `node tests/theme.test.js`: text 4.5:1, UI parts and the focus ring 3:1, in both themes.

## Layout

Single page, max width 1180px, 20px side padding. Desktop (900px and up): a sticky left work area (the capsule machine, 260px capsule in the lobby and result, 190px during talk and vote) and a flexible right work area (phase stepper, "Ta carte" memo, phase panel with the one primary action, round navigation, host tools). Below 900px the machine becomes a thin bar with the capsule at 58px beside its label so the action stays visible at 375x812. Breakpoints: 520px (phone), 640px (reflow of plastics and showcase), 900px (split). Spacing is a 4px-based rhythm: tight groups of 8 to 12px, panels padded 22px, 24px between columns, more space above a heading than below. Pages never scroll horizontally. In the lobby the seat plates are capped at the room size: empty placeholder seats are drawn up to the 3-player minimum, after that a line reads "Encore N places libres" instead of a wall of empty seats, and a `.many` density class (above 6 players) tightens seat padding and type so 15 capsules fit without a tall scroll. The lobby also shows the spy count that will apply ("7 joueurs · 2 espions") and the hint "1 espion de 3 à 5 joueurs, 2 de 6 à 10, 3 de 11 à 15".

## Elevation & Depth

Built from seams, lips and rivets. Panels, the machine and host tools sit on a solid 3px lip (`0 3px 0 var(--lip)`, zero blur; in dark the lip is `#070b15`, darker than the floor, so the slate panel still reads as raised) under a 1.5px seam, and carry four rivets in the corners; buttons get the same idea in their own deeper blue (`--brand-lip`) and press down 1 to 3px into it. The top bar keeps a stacked hairline plus a 5px blue hazard band. Gloss and inner shade belong to capsule plastic. The only soft shadows left are the hairline lift under the selected tab segment (`--shadow-lift`), the focus halo on text inputs and the toast (`--shadow-toast`); in dark these use black at higher opacity and nothing glows. Every shadow is either a solid offset with no blur (lip) or an offset hairline; there are no large blurred floating shadows and no zero-offset coloured halos as decoration.

### Named Rules
**The Seams, Lips And Rivets Rule.** Panels, tiles and plates separate by tone, a seam, and a solid lip or rivets. Solid lips and rivets are allowed; blurred floating shadows and coloured halos are still banned.

## Patterns

Ornament is a controlled set of motifs, each with one job. All are drawn with CSS gradients or one tiny inline SVG data-URI; no raster images. Tokens (`--grid-dot`, `--grid-line`, `--rivet`, `--rivet-hi`, `--stripe-a/b/n/d`, `--band-a/b`, `--halftone`, `--hatch`, `--pat-capsules`) are all in `:root` and overridden in the dark blocks. `--stripe-d` derives from `--danger` (`color-mix`), so it follows the red of each theme.

### Motif map
- **Blueprint floor** (page body): a 22px dot grid over a 110px line grid in `--grid-dot` / `--grid-line` on Lab Floor (Deep Slate Floor in dark). The only pattern on the page background.
- **Riveted plates** (panels, the capsule machine, host tools): four rivets in the corners (`--rivet` with a white highlight), a 1.5px seam and the solid lip. Phone layouts keep the two top rivets only.
- **Panel header band** (every `.panel`): a 7px diagonal-stripe band across the top edge, `--band` (`--band-a` stripe over `--band-b`, a blue-grey stripe over Blue Wash in light, 6px steps), sitting above the riveted body; the panel top padding grows to 30px to clear it.
- **Blue hazard frames** (game-code and lobby-code plates, the top bar's lower band): diagonal stripes in `--stripe-a` / `--stripe-b`, as a 5px frame around the plate or a 5px band, never filling a surface.
- **Neutral and red hazard bands** (host tools top band, host-off notice: grey `--stripe-n`; destructive confirmation frame: `--stripe-d`, derived from `--danger`): 6px strips or a 4px frame, never filling a surface.
- **Halftone band** (home showcase): a 10px dot screen in `--halftone`, visible only in the top-right corner and faded out to the flat panel colour behind the copy.
- **Capsule-pattern band** (the plastics strip): a tiled outlined capsule in Seam Grey (`#2d3c58` in dark) at 48px, fading to the floor.
- **Hatch** (disabled buttons): 45 degree hairlines in `--hatch`, replacing the old plain transparent state.
- **Numbered plates** (the capsule "No. n" plate, seat "No. n", "Unité de jeu"): small printed tag with a 6px radius, `--plate` fill and a seam border. These are the only numbers used as ornament, and they are the existing capsule and seat numbers; there are still no 01/02/03 section numbers and no eyebrow labels.

### Guard-rails
- **One motif per surface.** A surface carries at most one of: rivets + one frame/band, or halftone, or capsule pattern. The floor grid is the page, not a surface.
- **No pattern under body copy.** Text sits on a flat fill (`--shell`, `--paper`, `--machine`). Where a motif reaches the text zone (showcase halftone), it is masked to flat before the copy.
- **AA against the pattern colour.** Anything printed near a motif keeps 4.5:1 (3:1 for large text and UI parts) against the worst pixel, meaning the pattern colour as well as the fill.
- **Stripes only in frames and bands**, 4 to 6px thick; a stripe never fills a panel or a button.
- **No amber stripes.** Amber is Objet capsule plastic and must not read as a warning or action colour; hazard stripes are blue, neutral grey or alert red only.
- **Performance:** CSS gradients and one small SVG data-URI only; no image requests.

## Shapes

Controls, chips, tabs and the status pills are full pills (999px). Panels are 20px, plates and the phase track 12px, fields and vote tiles 14px, inner segments 9 to 10px. Capsules are true half-circle ends with a band. The capsule itself is the "open" control.

### Named Rules
**The Everything Is A Pill Or A Rounded Panel Rule.** If it can be touched or read, its corners are rounded. Sharp corners do not exist in this world.

## Components

### Buttons
Lipped pills: solid blue with white text, 13px 22px 11px, resting on a solid 3px `--brand-lip` lip (`0 3px 0`); hover Capsule Blue Deep; active moves down 1px and the lip shortens, as if pressed into the panel; disabled drops to a 45 degree hatch with a dashed edge and Disabled Ink. Ghost and choice buttons: outlined pills on a 2px `--lip` lip, ink text, blue border and blue wash on hover. The danger confirm pill is solid `--danger` with `--on-danger` text on a darker red lip; it is used only to confirm removing a player (lobby and host tools), every other confirmation stays blue. The Coin Dial is a blue pill with a paper knob carrying a chevron mark (`--knob-mark`, pointing right, not a bar) that makes a full turn on hover, used only for "Manche suivante"; disabled, the chevron takes the floor colour.

### The Capsule
Signature object. A clear tinted top half and a plastic bottom half, each with an inked rim and a band; the closed capsule is silver; a spy's is clear with an ink outline and a "?". Desktop machines carry a printed numbered "No. n" plate. The halves rotate apart to open (0.7s, one exponential ease).

### Label Plates, Code Plates and Numbered Plates
Ticket, verdict and the "Ta carte" memo: Label Plate Blue, 1.5px blue border, 12px radius, spec tag in Plate Muted, content in Plate Ink. The game code (create and lobby) is a code plate: the same Label Plate Blue fill framed by a 5px blue hazard stripe, so the code is the most hazard-marked thing on screen. Numbered plates are the small printed "No. n" tags (capsule and seat numbers, "Unité de jeu"): `--plate` fill, seam border, 6px radius, spec type. Panels, the machine and host tools are riveted plates.

### Inputs, Tabs and Tiles
Fields: floor fill (lab floor or deep slate floor), Control Edge border, 14px radius; focus turns the border blue with a soft halo and the 3px outline. Tabs and the mode switch: pill track, selected segment is an enamel white pill. Vote tiles: 14px, tabular; the chosen tile is solid `--brand` with `--on-brand` text and a check mark (not just a border), also for the question target grid, so it reads in dark. The vote grid is multi-select: each tile is a toggle exposing `aria-pressed`, the player picks k tiles (k = number of spies), a counter in tabular numerals reads "N votes à donner" before any tile is chosen (e.g. "2 votes à donner"), then "Encore X vote(s) à donner (Y/N)" while the ballot is partial, and once k tiles are on and saved it switches to "Tes votes : A et B. Tu peux encore changer tant que tout le monde n'a pas voté." (singular "Ton vote : …" with one spy), so the counter never shows a zero state; the other tiles stay reachable so a choice can be swapped while the vote is open. With 15 players the grid keeps a 2-column minimum at 320px and never scrolls horizontally.

**The Balanced Vote Grid Rule (no orphan).** The column count is not a fixed auto-fill: `pickCols(n, max)` picks it per breakpoint tier from the number of tiles, with tiers of at most 2 (phones, up to 520px), 3 (up to 899px) and 4 (desktop) columns exposed as `--cols-s`, `--cols-m` and `--cols-l`. It prefers a count that divides n, then one that does not leave a single tile alone on the last row (5 players: 3+2, never 4+1); if neither exists (for instance 3 columns for 7 tiles) the lone last tile spans the full row through the `lone-s`, `lone-m` or `lone-l` class. The same helper sizes the question target grid.

### Theme Selection Groups
With 41 Spyfall themes the "Thèmes" tab is split into four groups (Animés, Jeux vidéo, Personnalités, Objets du quotidien), each opened by a group header `.grp-h`: the group title in the display font (Baloo 2 800), a count "x/y" of ticked themes in the same display font with tabular numerals (so the figure does not jitter while ticking), and two ghost buttons, "Tout" and "Rien", that tick or clear the whole group (pill, transparent fill, Control Edge border, 3px focus ring, 44px touch target on phones). Above the groups a bulk row of 6 quick selections (for example Animés, Jeux vidéo, Personnalités, Objets, Tout, Rien) sits in the same pill style, and the sticky selection strip keeps the running total. The header wraps on 320px (title and count on one line, the two ghost buttons on the next), never scrolls horizontally, and the selected theme chips follow the existing chip rules. Light and dark come from the existing tokens only: no new colour, no new pattern, and the header sits on a flat fill, never on a motif.

### Sticky Vote Recap Plate
The "Tes votes (1/2) : Hana, Mio" line (`#v-mine`, `role="status"`) is plain bold text in the flow under the grid above 520px. At 520px and below only it becomes a plate of its own (machine fill, `--seam-hi` border, 12px radius, solid `--lip` lip) and `position:sticky` at the bottom of the screen (`bottom:8px`) so the recap stays visible however far the grid or the log is scrolled. It carries the saved ballot, the partial-selection warning, the cancellation message when a chosen player left, and the "Renvoyer mon vote" button.

### Sticky Start Bar
The lobby start button lives in `.start-bar`. For the host it is a sticky plate (`--plate` fill, `--plate-edge` border, 12px radius) pinned at `bottom:8px` with a seam shadow cast upward (`0 -6px 12px -6px`, a hard-edged seam rather than a blurred glow), so "Lancer la partie" and its error line stay reachable beside a 15-seat list. Non-hosts only see the waiting line. The room summary card carries a "Changer le mode ou les thèmes" ghost pill that scrolls to the settings.

### Tag Mini
`.tag.mini` is the small variant of the outlined pill tag (0.7rem, 1px 7px padding, no auto margin) used for "host" and "toi" next to a name in seats, result rows, board rows and history rows, always as a framed pill rather than loose words, so "Hote host réfléchit" never reads as a sentence at 320px. `.tag.mini.you` is the "toi" variant; in the scoreboard a departed player gets the muted "parti" mark.

### Details More
`details.more` is the quiet disclosure for secondary rules ("Combien d'espions ?", the tie-break detail under the vote hint, the vote rule): a bold 0.875rem brand-ink summary on a 32px minimum tap row, underlined on hover, with a muted hint paragraph inside. Journal, "Qui a voté" and the Undercover words log use the existing chevron `details.log` so a 15-player vote page stays short.

### Dense Seats
With 7 or more players the lobby list takes `.seats.many` (tighter rows, smaller capsule, two columns from 560px); with 8 or more it takes `.seats.dense`: two columns from the phone up. At 560px and below only, `.dense` also hides the "No. n" plate and the capsule, puts the name on one line with its tags wrapping below, and shrinks the kick button to a 44px square showing a cross (`.kx`) instead of the word; above 560px the plate, the capsule and the worded kick button stay. The confirm row and the "+N places libres" row span both columns.

### Words List
The Undercover words recap is a table (`table.words`, fixed layout) above 420px. At 420px and below it is replaced by `.words-list`: one plate per player, name on the first line (with the "Ton tour" pill for the current player) and "mot 1 · mot 2" below, broken at spaces and hyphens only (`overflow-wrap:break-word`, never mid-letter), so 11 players no longer produce a 1000px table.

### History Rows
The round history (`ol.hist`) shows one line per player inside a bordered `.h-rows` list: name (with the "toi" tag), round points as "+N" in tabular numerals, and the role in text, including players at 0 point. Roles come from `players` and the tied tier is stated in words ("égalité à la limite : pas démasqué") instead of a dense sentence. The totals above carry their context ("Depuis le début (2 manches)").

### Theme Toggle
A round button next to the sound toggle in the header, same size, border and style. `id="thm"`, `aria-label="Thème sombre"`, `aria-pressed` true while dark is on, an inline authored SVG with the same stroke as the sound icon: a sun while the dark theme is on (to go back to light) and a moon while light is on. Present on the home, rules and 404 pages (same `capsule-theme` key).

### Header, Skip Link and Verdict Tag
The sticky header sits at `z-index` 10, above capsules (each capsule is its own stacking context via `isolation`); toasts stay above it at 20 and the "Aller au contenu" skip link at 30, visible only on focus, first element of `index.html` and `regles.html`. On the result, a spec tag "+X point(s)" ("+0 point", "+2 points") sits above the verdict headline for every player of the round (text, never colour alone, tabular numerals); there is no victory or defeat wording because no team wins. Nothing for a cancelled round, pending guess judging or a player outside the round. The verdict headline describes the outcome ("Espion démasqué", "1 espion sur 2 démasqué"). Result rows are merged per player: name, role chip (spy or agent, text), a found/hidden chip, the votes received, the Spyfall guess as a text chip with its judgement, and the round points in a tabular right-aligned column, so 15 rows stay one line each on desktop and wrap into two lines on phones. No-spy round: the verdict headline reads "Surprise : aucun espion !" with a "Manche surprise" spec tag and "+0 point" for everyone; in Undercover a single pair plate (`.pair.solo`, "Tout le monde avait") replaces the two-sided pair; wrongly accused players get an "accusé à tort" chip instead of "démasqué à tort", and the history row adds the sub-line "Manche surprise : aucun espion, personne ne marque".

### Phase Stepper
Three-segment track: current phase solid blue with white text, done phases in ink, upcoming muted.

### Brand and Logo
The mark is an original capsule drawn from scratch: a white pill tilted 24 degrees, its left half filled blue, a 3px ink outline, a central ink band and a small highlight. Its colours are tokens (`--logo-fill`, `--logo-line`, `--logo-hi`) so in dark the pill is a light slate-white with a near-black outline and stays readable; the "Inc" badge uses the theme's blue with white text. The wordmark is "Capsule" in Baloo 2 800 followed by an "Inc" pill in Capsule Blue. The favicons (`favicon.ico`, `favicon-192.png`, `apple-touch-icon.png`, `icon.svg`) and `og.png` are original: the PNGs are rendered on 2026-12-07 from `icon.svg` and original HTML+CSS with headless Chrome, with no third-party imagery; the only fonts are Baloo 2 and Nunito (OFL). `og.png` was re-rendered on 2026-12-07 with the new fonts, the blueprint floor and a blue hazard band; the favicons and `icon.svg` are unchanged.

The name "Capsule Inc" is a playful fan nod, and the site is an unofficial tribute (stated in the footer and the rules page). Spyfall and Undercover are mode names only.

## Do's and Don'ts

### Do
- **Do** give every card category its plastic and draw each spy as a clear capsule with an ink outline.
- **Do** keep the closed capsule silver until the player opens it; category color appears only after the twist.
- **Do** put the card name, the verdict and the game code on a label plate.
- **Do** keep one solid blue action per phase panel; navigation and quit stay small ghost pills.
- **Do** keep the 3px blue focus ring on every control and respect `prefers-reduced-motion`.
- **Do** keep text at 4.5:1 or better on its surface, with secondary text tinted blue-grey, and against the pattern colour wherever a motif sits near text.
- **Do** keep one motif per surface and put patterns on floors, frames and bands only.
- **Do** keep body text at weight 600 or heavier.
- **Do** use tokens only: no colour literal outside the token blocks, and any new colour needs both a light and a dark value (plus a check in `tests/theme.test.js`).

### Don't
- **Don't** use any third-party logo, lettering, character, star-ball motif or artwork. The logo and favicons are original drawings.
- **Don't** write the names of the source franchise or its corporation in the brand, logo, title or SEO.
- **Don't** use yellow, or any plastic color, as an action color.
- **Don't** nest cards, add eyebrow labels, number sections 01/02/03 (numbered plates are only the existing capsule and seat numbers), or use gradient text or one-sided border bars.
- **Don't** use blurred floating drop shadows or zero-offset coloured halos; solid lips, rivets and seams are the way to give depth.
- **Don't** put a pattern under body copy, stack two motifs on one surface, or use amber stripes.
- **Don't** use a thin face or any text weight below 600.
- **Don't** use emoji or Unicode glyphs as icons; icons are inline SVG.
- **Don't** show a list of possible answers on the game screen.
