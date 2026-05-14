import type { Edge, EdgeKind, PathwayGraph } from '../data/types'
import { mulberry32, shuffled } from './rng'

export interface EdgeCandidate {
  regulator: string
  target: string
  kind: EdgeKind
}

export interface PlacedEdge extends EdgeCandidate {
  /** Stable id assigned at placement so the UI can address it. */
  placementId: string
}

export interface Puzzle {
  pathway: PathwayGraph
  seed: number
  /** Edges left on the board as scaffolding. */
  keptEdges: Edge[]
  /** Ground-truth edges the player must rediscover. Hidden from rendering. */
  hiddenEdges: Edge[]
  /** Edges placed so far by the player. */
  placements: PlacedEdge[]
  /** Hidden edges revealed to the player via the hint mechanic. */
  revealedHints: Edge[]
  /** Number of hints consumed so far (mirrors `revealedHints.length`). */
  hintsUsed: number
}

export interface GenerateOptions {
  /** 1-based difficulty; controls how many edges are hidden. */
  difficulty: number
  /** Seed for reproducible puzzles. Defaults to the pathway id hash. */
  seed?: number
}

export interface CheckResult {
  solved: boolean
  /** Hidden edges the player has not yet matched. */
  missing: Edge[]
  /** Player placements that do not match any hidden edge. */
  wrong: PlacedEdge[]
  /** Player placements that correctly match hidden edges. */
  correct: PlacedEdge[]
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function edgesToHide(totalEdges: number, difficulty: number): number {
  if (totalEdges < 2) return 0
  const clamped = Math.max(1, Math.min(5, Math.floor(difficulty)))
  // Level 1 → hide 1; level 5 → hide up to half (rounded up).
  const cap = Math.max(1, Math.ceil(totalEdges / 2))
  return Math.min(cap, clamped)
}

export function generatePuzzle(pathway: PathwayGraph, opts: GenerateOptions): Puzzle {
  if (pathway.edges.length === 0) {
    throw new Error(`Pathway ${pathway.id} has no edges; cannot generate puzzle`)
  }
  const seed = opts.seed ?? hashSeed(`${pathway.id}:${opts.difficulty}`)
  const rng = mulberry32(seed)
  const toHide = edgesToHide(pathway.edges.length, opts.difficulty)
  const ordered = shuffled(pathway.edges, rng)
  const hiddenEdges = ordered.slice(0, toHide)
  const hiddenIds = new Set(hiddenEdges.map((e) => e.id))
  const keptEdges = pathway.edges.filter((e) => !hiddenIds.has(e.id))
  return {
    pathway,
    seed,
    keptEdges,
    hiddenEdges,
    placements: [],
    revealedHints: [],
    hintsUsed: 0,
  }
}

function placementId(p: EdgeCandidate, n: number): string {
  return `p${n}-${p.regulator}-${p.target}-${p.kind}`
}

function isDuplicate(a: EdgeCandidate, b: EdgeCandidate): boolean {
  return a.regulator === b.regulator && a.target === b.target && a.kind === b.kind
}

export function applyEdgePlacement(puzzle: Puzzle, candidate: EdgeCandidate): Puzzle {
  // Reject placements that duplicate the kept scaffolding or any existing placement.
  for (const kept of puzzle.keptEdges) {
    if (isDuplicate(kept, candidate)) {
      throw new Error(`Edge ${candidate.regulator}→${candidate.target} is already on the board`)
    }
  }
  for (const placed of puzzle.placements) {
    if (isDuplicate(placed, candidate)) {
      throw new Error(`Edge ${candidate.regulator}→${candidate.target} was already placed`)
    }
  }
  // Reject placements that reference unknown genes.
  const known = new Set(puzzle.pathway.genes.map((g) => g.id))
  if (!known.has(candidate.regulator) || !known.has(candidate.target)) {
    throw new Error(`Edge references an unknown gene`)
  }
  // Reject self-loops in the placement UX — none of our seed pathways have them.
  if (candidate.regulator === candidate.target) {
    throw new Error(`Self-loops are not allowed`)
  }
  const next: PlacedEdge = {
    ...candidate,
    placementId: placementId(candidate, puzzle.placements.length + 1),
  }
  return { ...puzzle, placements: [...puzzle.placements, next] }
}

export function removeEdgePlacement(puzzle: Puzzle, placementId: string): Puzzle {
  return {
    ...puzzle,
    placements: puzzle.placements.filter((p) => p.placementId !== placementId),
  }
}

export function resetPlacements(puzzle: Puzzle): Puzzle {
  return { ...puzzle, placements: [] }
}

export function checkSolution(puzzle: Puzzle): CheckResult {
  const matched = new Set<string>()
  const correct: PlacedEdge[] = []
  const wrong: PlacedEdge[] = []
  for (const placement of puzzle.placements) {
    const match = puzzle.hiddenEdges.find(
      (h) =>
        !matched.has(h.id) &&
        h.regulator === placement.regulator &&
        h.target === placement.target &&
        h.kind === placement.kind,
    )
    if (match) {
      matched.add(match.id)
      correct.push(placement)
    } else {
      wrong.push(placement)
    }
  }
  const missing = puzzle.hiddenEdges.filter((h) => !matched.has(h.id))
  const solved = missing.length === 0 && wrong.length === 0
  return { solved, missing, wrong, correct }
}
