import type { ReactNode } from 'react'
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

export default function CV() {
  return (
    <div className="text-lg">
      <PageHeader title="cv" back={{ label: 'what i do for work', to: paths.about }} />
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
      <CvSection title="contact">
        <ul className="flex flex-wrap gap-x-6">
          {contactLinks.map(({ label, url }) => (
            <li key={url}><a href={url} className="text-link inline-flex min-h-[44px] items-center">{label}</a></li>
          ))}
        </ul>
      </CvSection>
    </div>
  )
}
