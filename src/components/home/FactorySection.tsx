import { Link } from 'react-router-dom'
import { paths, projectPath } from '../../config/paths'
import { FEATURED_PROJECT_SLUGS, findProject, type Project } from '../../config/projects'

const featured = FEATURED_PROJECT_SLUGS.map(findProject).filter((p): p is Project => p !== undefined)

export default function FactorySection() {
  return (
    <>
      <p>i have an idea. it becomes a ticket. leon hands it to an agent, which writes the code and runs the tests. then it ships to the server in my home.</p>
      <ul className="space-y-3 pt-2">
        {featured.map(({ slug, name, description }) => (
          <li key={slug}>
            <Link to={projectPath(slug)} className="text-link">{name}</Link>
            <br />
            {description}
          </li>
        ))}
      </ul>
      <p><Link to={paths.work} className="text-link">every project</Link></p>
    </>
  )
}
