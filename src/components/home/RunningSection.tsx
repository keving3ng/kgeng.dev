import { Link } from 'react-router-dom'
import RunHill from './RunHill'
import { postPath } from '../../config/paths'

export default function RunningSection() {
  return (
    <>
      <p>55 runs and 423.4 km between may 5 and race day on oct 18. next is the 2027 toronto waterfront marathon.</p>
      <p><Link to={postPath('running-once-again')} className="text-link">how i got back into it</Link></p>
      <RunHill />
    </>
  )
}
