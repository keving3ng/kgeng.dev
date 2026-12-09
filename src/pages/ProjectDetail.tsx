import { useParams } from 'react-router-dom'
import NotFound from './NotFound'
import PageHeader from '../components/PageHeader'
import { formatShortDate } from '../config/indexRows'
import { paths } from '../config/paths'
import { findProject, type Project } from '../config/projects'

function projectFacts({ stats, stack }: Project): string[] {
  return [
    stats?.status,
    stats?.started && `started ${formatShortDate(stats.started)}`,
    stats?.commits !== undefined && `${stats.commits} commits`,
    stack ? `built with ${stack.join(', ')}` : stats?.language && `written in ${stats.language}`,
  ].filter((fact): fact is string => Boolean(fact))
}

export default function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>()
  const project = findProject(slug)
  if (!project) return <NotFound />

  return (
    <article>
      <PageHeader title={project.name} back={{ label: 'projects', to: paths.work }}>{project.description}</PageHeader>
      <div className="max-w-prose space-y-5 text-lg">
        {project.note && <p>{project.note}</p>}
        {project.body?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {project.why && (
          <>
            <h2 className="pt-4 font-display text-3xl text-heading">why i built it</h2>
            <p>{project.why}</p>
          </>
        )}
        {project.highlights && (
          <ul className="list-disc space-y-1 pl-5">{project.highlights.map((item) => <li key={item}>{item}</li>)}</ul>
        )}
        <ul className="pt-4">{projectFacts(project).map((fact) => <li key={fact}>{fact}</li>)}</ul>
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          {project.url && <a href={project.url} className="text-link">visit {project.name}</a>}
          {project.repo && <a href={project.repo} className="text-link">source code</a>}
        </p>
      </div>
    </article>
  )
}
