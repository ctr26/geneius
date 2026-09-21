# Universal Evo Deck: Game Modes

## Overview
The 80-card Universal Evo deck plays every shared game in `core_rules.md` ("Shared Game Modes", Games 1-8). This file only holds what is specific to this deck: the melds and scoring for **Evo-Rummy** (the evo name for Trait Rummy), the deck-specific parameters for Timeline, Ancestor Auction and Cladogram Builder, and two games that only work with clade markers and MYA values: **Do I Have It?** and **Extinction Roulette**.

| Evo deck game | Rules live in | Deck-specific content below |
|---------------|---------------|-----------------------------|
| Evo-Rummy | `core_rules.md` → Game 2: Trait Rummy | Melds, scoring |
| Timeline | `core_rules.md` → Game 1: Timeline | Attributes used |
| Ancestor Auction | `core_rules.md` → Game 3: Ancestor Auction | Budget, bid unit, card value, clade bonus |
| Cladogram Builder | `core_rules.md` → Game 4: Cladogram Builder | Root card, connection rules |
| Do I Have It? | This file (variant of Game 5: 20 Questions) | Organism list |
| Extinction Roulette | This file (deck-only) | Extinction cards, lives |

---

## Evo-Rummy (core_rules.md, Game 2: Trait Rummy)

**Players:** 3-7  
**Time:** 30-45 min  
**Key Attributes:** MYA (runs), System suit (sets), Clade markers (bonus sets)

Setup, turn structure and going out follow the core rules. The evo deck adds these melds and this scoring table.

### Melds

| Type | Requirement | Example |
|------|-------------|---------|
| Evolutionary Run | 3+ same system, MYA gaps ≤100 MY | Notochord→Jaws→Bony Skeleton |
| Clade Set | 3+ same clade marker | 🐁 Hair + Placenta + Neocortex |
| Convergent Set | 3+ cards with 🌿 | Eyes + Wings + Warm-blood |

### Scoring

| Item | Points |
|------|--------|
| Card in a run or clade set | 10 per card |
| Card in a convergent set | 15 per card (instead of 10) |
| Tight run (≤50 MY gaps) | +5 per card |
| Full system in a clade set | +15 |
| Going out | +25 |
| Caught with cards | -3 (ancient, >500 MYA), -5 (standard), -8 (recent, <50 MYA) per card |

### Going Out
Empty hand with at least one meld down.

---

## Timeline (core_rules.md, Game 1)

**Players:** 2-8  
**Time:** 20 min  
**Key Attributes:** MYA only (era codes are flavour)

Played exactly as in the core rules: 4 face-down cards each, place, reveal, keep if correct.

---

## Ancestor Auction (core_rules.md, Game 3)

**Players:** 3-6  
**Time:** 25 min  
**Key Attributes:** MYA (bidding), Clade markers (reveal)

| Parameter | Evo deck value |
|-----------|----------------|
| Budget | 500 MY per player |
| Bid unit | MY (bid the age you think the trait has) |
| Winning bid | Closest to the actual MYA without going over |
| Card value at end | MYA ÷ 10 |
| Clade Bonus variant | Dealer reveals the clade marker before bidding; players already holding a card of that clade get +50 MY budget for the round |

---

## Cladogram Builder (core_rules.md, Game 4)

**Players:** 2-4  
**Time:** 40 min  
**Key Attributes:** MYA, Clade markers, Prerequisites, Enables

| Parameter | Evo deck value |
|-----------|----------------|
| Root card | S01 Multicellularity (600 MYA) |
| Connection rule | The card's Prereq must name the parent trait (or the parent's Enables must name the card) |
| Ordering rule | The card's MYA must be later (a smaller number) than its parent's |
| Clade rule (optional) | The card must share at least one clade marker with its parent, unless it carries 🌿 |

Scoring as in the core rules: +5 correct placement, -5 invalid (card returns to hand), +20 for a branch of 5+ connected cards, +30 first to empty hand.

---

## Do I Have It?

**Players:** 3-8  
**Time:** 15 min  
**Key Attributes:** Clade markers, System suits

A deck-specific version of 20 Questions (core_rules.md, Game 5) where the questions are trait cards.

### Setup
Prepare organism cards separately:

| Organism | Clade | Notable |
|----------|-------|---------|
| Hagfish | 🐟 | No jaws |
| Shark | 🐟 | Jaws, no bony skeleton |
| Frog | 🐟🦎 | No amniotic egg |
| Turtle | 🦎 | Shell |
| Pigeon | 🐦 | Feathers, hollow bones |
| Platypus | 🐁 | Eggs, no nipples |
| Human | 🐁 | Language |
| Octopus | 🦑 | Camera eye, no skeleton |

### Turn
1. One player draws a secret organism
2. Others take turns playing trait cards as questions
3. Organism player answers "Yes I have it" or "No"
4. First to guess the organism wins the round

### Scoring
- Correct guess: 10 pts
- Organism player survives the full round: 5 pts

---

## Extinction Roulette

**Players:** 4-7  
**Time:** 30 min  
**Key Attributes:** MYA (survival threshold)

### Setup
- Deal 5 cards each
- Take the deck's two extinction specials out and shuffle them into the bottom half of the draw pile:

| Card | Event | MYA | Effect when flipped |
|------|-------|-----|---------------------|
| X01 | Mass Extinction (Permian) | 252 | Every trait older than 252 MYA loses 1 life |
| X02 | Mass Extinction (K-Pg) | 66 | Every trait older than 66 MYA loses 1 life |

### Round
1. Play proceeds as Evo-Rummy (draw, meld, discard)
2. When an extinction card is drawn, flip it and apply it to every player at once
3. Traits with MYA lower than the extinction date (they evolved afterwards) are unaffected
4. Each card has 1 life; a card in a meld has 2. At 0 lives the card is discarded

### Survival
- Last player with cards wins
- If the draw pile runs out first: highest total surviving MYA wins

### Strategy
Recent traits are safe (they post-date both extinctions) but score little; ancient traits score highly but are exposed to every event, so get them into melds early.

---

## Quick Reference: Which Attributes Matter

| Game | MYA | System | Clade | Prereq | Era |
|------|-----|--------|-------|--------|-----|
| Evo-Rummy | Runs | Suits | Sets | - | - |
| Timeline | Order | - | - | - | Flavour |
| Ancestor Auction | Bid | - | Bonus | - | - |
| Cladogram Builder | Order | - | Group | Connect | - |
| Do I Have It? | - | Filter | Filter | - | - |
| Extinction Roulette | Survive | - | - | - | Thematic |

---

## Recommended Progression

**For new players:**
1. Timeline (simplest, learn the cards)
2. Do I Have It? (social, learn the clades)
3. Evo-Rummy (full mechanics)

**For experienced players:**
- Cladogram Builder (strategic depth)
- Extinction Roulette (push your luck)
- Ancestor Auction (memory + bidding)
