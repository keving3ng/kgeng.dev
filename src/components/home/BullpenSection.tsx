import { Link } from 'react-router-dom'
import { paths } from '../../config/paths'

export default function BullpenSection() {
  return (
    <>
      <p>i have more ideas than time to steer them. so i built an office of ai agents, one for each project, and leon runs it.</p>
      <p>i message leon on telegram. leon briefs the others and only bothers me when something needs a human.</p>
      <p><Link to={paths.bullpen} className="text-link">see who’s working</Link></p>
    </>
  )
}
