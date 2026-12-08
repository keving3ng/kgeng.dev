import { Link } from 'react-router-dom'
import { projectPath } from '../../config/paths'

export default function JonasSection() {
  return (
    <>
      <p>the server in my home that all of it runs on. it started as a media server. then i had spare compute sitting around.</p>
      <p><Link to={projectPath('keglab')} className="text-link">what it carries</Link></p>
    </>
  )
}
