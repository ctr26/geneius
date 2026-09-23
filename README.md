# Phylogenius

A card-game generation system for evolutionary and genetics decks. The decks are
written as Markdown tables; the build reads them and produces browsable HTML card
pages, 3×3 A4 print sheets, an HTML rulebook and print-ready PDFs.

## The three decks

| Deck | Source file | Cards | Primary value |
|------|-------------|-------|---------------|
| Cambrian Prehistory | `cambrian_prehistory_deck.md` | 80 | MYA (millions of years ago), era, clade |
| Human Genetics | `human_genetics_deck.md` | 96 | Global frequency %, gene, rsID, heritability |
| Universal Evo | `universal_evo_deck_1.md` | 80 | MYA, era, clade |

Rules live in `core_rules.md` (shared mechanics and the eight cross-deck games),
`evo_deck_game_modes.md` (evo-deck tables), the deck files (deck-specific games)
and `card_design_system.md` (print/visual specs).

## Build

Requires Node 20 or newer (ESM; CI runs 20). `npm install` also downloads the Chromium that puppeteer
uses for PDFs.

```
npm install
npm run cards      # HTML card pages + print sheets  -> dist/cards/
npm run rulebook   # HTML rulebook                   -> dist/rulebook/
npm run pdf        # PDFs from the built HTML        -> dist/*.pdf  (needs cards + rulebook first)
npm run build      # all three in order
npm run dev        # watch *.md, templates/, styles/, scripts/ and rebuild cards + rulebook (no PDFs)
npm test           # parser + generator regression tests (node:test)
npm run clean      # rm -rf dist/
```

Build a single deck with `--deck`:

```
node scripts/build.js cards --deck human     # cambrian | human | evo
```

There is also a `Makefile` with the same targets (`make cards rulebook pdf test dev clean`).

Set `PUPPETEER_EXECUTABLE_PATH` to use a system Chromium for the PDF step.

The HTML in `dist/` works straight from disk (`file://`), except that Firefox blocks
fonts loaded from parent folders over `file://`; for the exact fonts in Firefox, serve
`dist/` locally, e.g. `npx http-server dist`.

## Output layout

```
dist/
├── index.html                 landing page (links below)
├── styles/                    copied stylesheets + fonts/ (self-hosted woff2, no network needed)
├── cards/
│   ├── index.html             all decks
│   └── <deck>/                cambrian | human | evo
│       ├── index.html         deck index grouped by suit
│       ├── <ID>-<slug>.html   one page per card
│       └── sheets/
│           ├── print-index.html
│           └── sheet-NN.html  3×3 A4 print sheets
├── rulebook/
│   ├── index.html
│   └── core|cambrian|human|evo|modes|design.html
├── phylogenius-rulebook.pdf
├── cambrian-cards.pdf
├── human-cards.pdf
└── evo-cards.pdf
```

## Markdown table contract

The parsers (`scripts/parsers/`) find card tables by their columns, and take the
suit from the nearest preceding heading, so a deck file needs:

- **One heading per suit** of the form `### <icon> <Suit Name> (N cards)`, e.g.
  `### 🛡 Armour/Defence (14 cards)`. The suit name must match a key in
  `scripts/utils/color-utils.js` (matching is case-insensitive and by prefix).
- **A card table directly under it.** Column headers are normalised (lower-case,
  `#` → `number`, `%` → `percent`, `²` → `2`, other punctuation → `_`), so the
  header text must be:

  | Deck type | Required columns |
  |-----------|------------------|
  | `cambrian`, `evo` | `# \| Trait \| MYA \| Era \| Clade \| Prereq \| Enables` |
  | `human` | `# \| Trait \| Gene \| rsID \| Global % \| Peak Region \| Effect \| h²` |

- **A special-cards table** under a heading containing the word "Special"
  (e.g. `### ⚡ Special Cards (4 cards)`) with columns `# | Card | Effect`.
- Rows may omit the trailing `|`; a literal pipe inside a cell is written `\|`.
- Era codes must be listed in `ERA_COLORS` (`scripts/utils/color-utils.js`).
- A non-numeric `MYA` or `h²` cell prints a warning naming the card at build time
  and renders without that row rather than as `0`.

`npm test` checks that every table row becomes a card, that the expected total
per deck is produced, and that rendered cards contain no `undefined`/`NaN`.

## Project layout

```
scripts/
├── build.js                   CLI entry (cards | rulebook | pdf | dev | all)
├── parsers/                   markdown tables -> card objects
├── generators/                card/sheet/rulebook HTML and PDFs
└── utils/                     colours, files, Handlebars template loading
templates/card.hbs             the card face
styles/                        fonts (self-hosted Josefin Sans, Crimson Pro, IBM Plex Mono), variables, card, print (A4 sheet geometry), rulebook
test/                          node:test suite
```
