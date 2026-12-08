import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { skills } from '../config/cv'
import { contactLinks } from '../config/navigation'
import { paths } from '../config/paths'

/** Professional life. The homepage covers everything else. */
export default function About() {
  return (
    <>
      <PageHeader title="what i do for work">
        i’m a software engineer at <a href="https://faire.com/careers" className="text-link">faire</a>. i joined in may 2025.
      </PageHeader>
      <div className="max-w-prose space-y-5 text-lg">
        {/* kevin: what you work on at faire goes here, in a sentence or two. */}
        <p>before that i spent two years at quarksys, and before that i was at amazon. i studied software engineering at carleton.</p>
        <p>
          i’ve worked with {skills.frontend.slice(0, 2).join(' and ').toLowerCase()} on the front end, and{' '}
          {skills.backend.slice(0, 3).join(', ').toLowerCase()} on the back end.
        </p>
        <p>
          at home i’m building an autonomous software factory.{' '}
          <Link to={`${paths.home}#factory`} className="text-link">here’s how it works</Link>.
        </p>
        <p className="pt-3"><Link to={paths.cv} className="button">read my cv</Link></p>
        <ul className="flex flex-wrap gap-x-6">
          <li><Link to={paths.mail} className="text-link inline-flex min-h-[44px] items-center">leave me a note</Link></li>
          {contactLinks.map(({ label, url }) => (
            <li key={url}><a href={url} className="text-link inline-flex min-h-[44px] items-center">{label}</a></li>
          ))}
        </ul>
      </div>
    </>
  )
}
