import { Link } from 'react-router-dom'
import Person from '../components/bakery/Person'
import PageHeader from '../components/PageHeader'
import { projectPath } from '../config/paths'
import { projects } from '../config/projects'
import { bakerOfProject } from '../lib/bakery/cast'

/** So the bakers don't all bob in step. */
const BOB_STAGGER_SECONDS = 0.37

export default function Work() {
  return (
    <>
      <PageHeader title="projects">things i’ve built outside work. each one has an agent looking after it in the bakery.</PageHeader>
      <ul className="grid gap-x-10 gap-y-7 text-lg md:grid-cols-2">
        {projects.map(({ slug, name, description, stats }, i) => (
          <li key={slug} className="flex items-start gap-4">
            <Link to={projectPath(slug)} tabIndex={-1} aria-hidden="true" className="shrink-0">
              <Person id={bakerOfProject(slug)} className="work-baker -my-2 h-20 w-16" style={{ animationDelay: `${-i * BOB_STAGGER_SECONDS}s` }} />
            </Link>
            <p>
              <Link to={projectPath(slug)} className="text-link">{name}</Link>
              <br />
              {description} {stats?.status === 'on hiatus' && 'on hiatus for now.'}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
