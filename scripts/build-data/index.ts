/**
 * Opt-in pathway importer CLI.
 *
 * Without arguments it exits 0 (a no-op used by `pnpm build:data:check` in CI).
 * With `--reactome ID1,ID2,...` it fetches each Reactome pathway and emits a
 * combined JSON collection at the chosen output path (default
 * `public/data/pathways.reactome.json`).
 *
 * Hand-curated pathways under `public/data/pathways.json` remain canonical;
 * this CLI never touches that file.
 */
import { resolve } from 'node:path'
import { emitCollection } from './emit'
import { fetchReactomePathway } from './fetch-reactome'
import type { PathwayGraph } from '../../src/data/types'

interface ParsedArgs {
  reactomeIds: string[]
  outPath: string
}

function parseArgs(argv: string[]): ParsedArgs {
  const args: ParsedArgs = {
    reactomeIds: [],
    outPath: resolve(process.cwd(), 'public/data/pathways.reactome.json'),
  }
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    if (flag === '--reactome') {
      const value = argv[++i]
      if (!value) throw new Error('--reactome requires a comma-separated ID list')
      args.reactomeIds = value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (flag === '--out') {
      const value = argv[++i]
      if (!value) throw new Error('--out requires a path')
      args.outPath = resolve(process.cwd(), value)
    } else if (flag === '--help' || flag === '-h') {
      printHelp()
      process.exit(0)
    } else if (flag !== undefined) {
      throw new Error(`Unknown flag: ${flag}`)
    }
  }
  return args
}

function printHelp(): void {
  console.log(
    [
      'Usage: pnpm exec tsx scripts/build-data/index.ts [--reactome ID1,ID2,...] [--out PATH]',
      '',
      'Without --reactome the script exits 0 (CI no-op).',
      '',
      'Example:',
      '  pnpm exec tsx scripts/build-data/index.ts --reactome R-HSA-5673001,R-HSA-450294',
    ].join('\n'),
  )
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.reactomeIds.length === 0) {
    // No-op exit 0 — wired into CI as `pnpm build:data:check`.
    return
  }
  const fetchImpl = async (url: string) => {
    const res = await fetch(url)
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      json: () => res.json() as Promise<unknown>,
    }
  }
  const collected: PathwayGraph[] = []
  for (const id of args.reactomeIds) {
    process.stderr.write(`Fetching Reactome ${id}...\n`)
    collected.push(await fetchReactomePathway(id, fetchImpl))
  }
  await emitCollection(collected, args.outPath)
  process.stderr.write(`Wrote ${collected.length} pathway(s) to ${args.outPath}\n`)
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
