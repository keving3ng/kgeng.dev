import { Link } from 'react-router-dom'
import { paths } from '../../config/paths'
import { useWorldTileDetail } from '../../hooks/useWorldTileDetail'
import type { TileDetail } from '../../lib/outputWorld/details'

const UNKNOWN = 'not recorded'

function rowsOf(detail: TileDetail): [string, string][] {
  const rows: [string, string][] = [
    ['shipped', detail.title ?? UNKNOWN],
    ['why', detail.why ?? UNKNOWN],
    ['who', detail.who ?? UNKNOWN],
    ['ticket', `${detail.ref}, ${detail.project}`],
  ]
  const cost = detail.usage.claude_cost_usd
  if (cost !== null) rows.push(['usage', `$${cost.toFixed(2)} of claude`])
  return rows
}

function Body({ token, tileId }: { token: string; tileId: number }) {
  const state = useWorldTileDetail(token, tileId)
  if (state.status === 'loading') return <p role="status" className="text-content-muted">loading what shipped</p>
  if (state.status === 'error') {
    return (
      <p role="alert" className="text-error">
        {state.message.toLowerCase()}{' '}
        <Link to={paths.cms} className="underline underline-offset-2">cms login</Link>
      </p>
    )
  }
  if (!state.detail) return <p className="text-content-muted">no details for this change yet</p>
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
      {rowsOf(state.detail).map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-content-muted">{label}</dt>
          <dd className="min-w-0 break-words">{value.toLowerCase()}</dd>
        </div>
      ))}
    </dl>
  )
}

export function TileDetails({ token, tileId }: { token: string; tileId: number }) {
  return (
    <div role="region" aria-label="only you can see this" tabIndex={0} className="col-span-2 mt-2 max-h-[35dvh] overflow-auto border-t border-border pt-2 text-sm">
      <Body token={token} tileId={tileId} />
    </div>
  )
}
