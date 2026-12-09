import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { education, experiences, skills, type Experience } from '../config/cv'
import { contactLinks } from '../config/navigation'
import { paths } from '../config/paths'

function experienceDates({ startDate, endDate, current }: Experience): string {
  return `${startDate} to ${current ? 'now' : endDate ?? ''}`.toLowerCase()
}

function CvSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-4 font-display text-3xl text-heading">{title}</h2>
      {children}
    </section>
  )
}

function CvRow({ name, role, dates }: { name: string; role: string; dates: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 py-2">
      <span><b>{name.toLowerCase()}</b>, {role.toLowerCase()}</span>
      <span>{dates}</span>
    </div>
  )
}

/** Professional life and the cv. The homepage covers everything else. */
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
        <ul className="flex flex-wrap gap-x-6">
          <li><Link to={paths.mail} className="text-link inline-flex min-h-[44px] items-center">leave me a note</Link></li>
          {contactLinks.map(({ label, url }) => (
            <li key={url}><a href={url} className="text-link inline-flex min-h-[44px] items-center">{label}</a></li>
          ))}
        </ul>
      </div>
      <div id="cv" className="mt-16 text-lg">
      <CvSection title="experience">
        {experiences.map((experience) => (
          <CvRow key={experience.company + experience.startDate} name={experience.company} role={experience.role} dates={experienceDates(experience)} />
        ))}
      </CvSection>
      <CvSection title="education">
        <CvRow name={education.school} role={education.degree} dates={`${education.startYear} to ${education.endYear}`} />
      </CvSection>
      <CvSection title="skills">
        <dl className="space-y-2">
          {Object.entries(skills).map(([area, items]) => (
            <div key={area} className="flex gap-4">
              <dt className="w-24 shrink-0 font-bold">{area}</dt>
              <dd>{items.join(', ').toLowerCase()}</dd>
            </div>
          ))}
        </dl>
      </CvSection>
      </div>
    </>
  )
}
