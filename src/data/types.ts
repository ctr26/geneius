import { z } from 'zod'

export const GeneSchema = z.object({
  id: z.string().min(1),
  symbol: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
})
export type Gene = z.infer<typeof GeneSchema>

export const EdgeKindSchema = z.enum(['activating', 'inhibitory'])
export type EdgeKind = z.infer<typeof EdgeKindSchema>

export const EdgeSchema = z.object({
  id: z.string().min(1),
  regulator: z.string().min(1),
  target: z.string().min(1),
  kind: EdgeKindSchema,
  confidence: z.number().min(0).max(1),
  evidence: z.array(z.string()).default([]),
  weight: z.number().min(0).max(2).default(1),
})
export type Edge = z.infer<typeof EdgeSchema>

export const PathwayGraphSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  source: z.string().default('hand-curated'),
  difficulty: z.number().int().min(1).max(5),
  genes: z.array(GeneSchema).min(2),
  edges: z.array(EdgeSchema).min(1),
})
export type PathwayGraph = z.infer<typeof PathwayGraphSchema>

export const PathwayCollectionSchema = z.object({
  version: z.string(),
  generatedAt: z.string(),
  pathways: z.array(PathwayGraphSchema),
})
export type PathwayCollection = z.infer<typeof PathwayCollectionSchema>
