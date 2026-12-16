import { Link } from 'react-router-dom'
import RunHill from './RunHill'
import { postPath } from '../../config/paths'
import { runs as savedRuns } from '../../config/runs'
import { useRunSummary } from '../../hooks/useRunSummary'
import type { RunSummary } from '../../lib/runs/runLog'

const NEXT_RACE = 'next is the brooklyn experience half marathon on april 25, 2027.'
const SAVED_LINE = `55 runs and 423.4 km between may 5 and race day on oct 18. ${NEXT_RACE}`

function yearLine({ yearRuns, yearKm }: RunSummary): string {
  return `${yearRuns} ${yearRuns === 1 ? 'run' : 'runs'} and ${yearKm} km so far this year. ${NEXT_RACE}`
}

/** Live from /api/runs, which a daily job keeps up to date. The saved runs show until it answers, or if it can't. */
export default function RunningSection() {
  const summary = useRunSummary()
  const isLive = summary !== null && summary.runs.length > 0
  return (
    <>
      <p>{summary ? yearLine(summary) : SAVED_LINE}</p>
      <p><Link to={postPath('running-once-again')} className="text-link">how i got back into it</Link></p>
      <RunHill key={isLive ? 'live' : 'saved'} runs={isLive ? summary.runs : savedRuns} />
    </>
  )
}
