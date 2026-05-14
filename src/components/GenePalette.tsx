import { useState } from 'react'
import type { Gene, EdgeKind } from '../data/types'
import type { EdgeCandidate } from '../engine/puzzle'

interface Props {
  genes: Gene[]
  onPlace: (candidate: EdgeCandidate) => { ok: true } | { ok: false; error: string }
}

export function GenePalette({ genes, onPlace }: Props) {
  const [regulator, setRegulator] = useState<string>('')
  const [target, setTarget] = useState<string>('')
  const [kind, setKind] = useState<EdgeKind>('activating')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!regulator || !target) {
      setError('Pick a regulator and a target.')
      return
    }
    const result = onPlace({ regulator, target, kind })
    if (!result.ok) {
      setError(result.error)
      return
    }
    // Keep regulator/kind for fast repeat placements; clear target.
    setTarget('')
  }

  return (
    <form className="gene-palette" onSubmit={handleSubmit} aria-label="add edge">
      <h3>Add an edge</h3>
      <label>
        Regulator
        <select
          value={regulator}
          onChange={(e) => setRegulator(e.target.value)}
          aria-label="regulator"
        >
          <option value="">— pick —</option>
          {genes.map((g) => (
            <option key={g.id} value={g.id}>
              {g.symbol}
            </option>
          ))}
        </select>
      </label>
      <label>
        Target
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="target"
        >
          <option value="">— pick —</option>
          {genes.map((g) => (
            <option key={g.id} value={g.id}>
              {g.symbol}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="kind-fieldset">
        <legend>Kind</legend>
        <label>
          <input
            type="radio"
            name="kind"
            value="activating"
            checked={kind === 'activating'}
            onChange={() => setKind('activating')}
          />
          activating
        </label>
        <label>
          <input
            type="radio"
            name="kind"
            value="inhibitory"
            checked={kind === 'inhibitory'}
            onChange={() => setKind('inhibitory')}
          />
          inhibitory
        </label>
      </fieldset>
      <button type="submit">Place edge</button>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
    </form>
  )
}
