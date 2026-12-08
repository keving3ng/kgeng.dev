import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { projectPath } from '../config/paths'
import { projects } from '../config/projects'

export default function Work() {
  return (
    <>
      <PageHeader title="projects">things i’ve built outside work.</PageHeader>
      <ul className="grid gap-x-10 gap-y-7 text-lg md:grid-cols-2">
        {projects.map(({ slug, name, description, stats }) => (
          <li key={slug}>
            <Link to={projectPath(slug)} className="text-link">{name}</Link>
            <br />
            {description} {stats?.status === 'on hiatus' && 'on hiatus for now.'}
          </li>
        ))}
      </ul>
    </>
  )
}
