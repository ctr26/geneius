# Legacy: Print Card Game System (parked)

This directory preserves the **original phylogenius design**: a printable physical card game system spanning three themed decks, with a Handlebars + Puppeteer Node pipeline that produces PDF card sheets for home printing. Pivoted away from on 2026-05-13 in favour of the digital browser puzzle game.

The work is preserved here for two reasons:

1. **Design value** — the rule set (`core_rules.md`), the deck taxonomies, and especially the Human Genetics deck (`human_genetics_deck.md`, 96 hand-curated real variants with rsIDs, gnomAD frequencies, peak regions, heritability estimates) are excellent biology content that informs the digital game.
2. **Reversibility** — should the physical card game ever resume, everything needed to regenerate the PDFs is intact.

## Contents

| File / dir | What it is |
|---|---|
| `core_rules.md` | Universal card anatomy, deck structure, scoring, 8 cross-deck game modes |
| `card_design_system.md` | Visual/layout specification across decks |
| `cambrian_prehistory_deck.md` | MYA-keyed evolutionary traits deck |
| `human_genetics_deck.md` | 96 real human variants — **reusable as digital puzzle content** |
| `human_genetics_game.md` | Genetic-traits game variants (Genetic Blackjack, Phenotype Poker, etc.) |
| `universal_evo_deck_1.md` | Combined evolutionary deck |
| `evo_deck_game_modes.md` | Evo-Rummy, Timeline, Auction, Cladogram Builder, etc. |
| `Makefile`, `package.json`, `package-lock.json` | Print pipeline build |
| `scripts/` | Handlebars renderers + Puppeteer PDF generator |
| `styles/`, `templates/` | HTML+CSS templates for printable cards/rulebook |

## Running the print pipeline (if ever needed)

The pipeline is not maintained in CI. To resurrect:

```bash
cd docs/legacy
npm install
make all          # builds cards + rulebook + PDFs into dist/
```

## How the digital game reuses this

- `human_genetics_deck.md` Metabolic + Immunity rows seed the first batch of pathway puzzles (CYP1A2 → caffeine metabolism, LCT/lactase persistence, ALDH2 → alcohol metabolism, CCR5-Δ32 → HIV pathway, HBB → malaria/sickle pathway, FTO → energy homeostasis, MTHFR → folate cycle).
- The Chain Builder / Cladogram Builder mode (in `evo_deck_game_modes.md`) is the conceptual precursor to the pathway-reconstruction mechanic.
- Card frequencies / heritabilities are not used in the digital game.
