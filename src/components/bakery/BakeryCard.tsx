import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Person from './Person'
import { neighbour } from './cardParam'
import { roomCards } from '../../config/bakeryRooms'
import { paths, projectPath } from '../../config/paths'
import { findProject } from '../../config/projects'
import type { BakeryTarget } from '../../lib/bakery/bakery'
import { CAST, CHARACTER_IDS, type CharacterId } from '../../lib/bakery/cast'

export type CardContent = BakeryTarget | { kind: 'staff' }

interface BakeryCardProps {
  content: CardContent
  onPick: (target: BakeryTarget) => void
  onClose: () => void
}

function Staff({ onPick }: Pick<BakeryCardProps, 'onPick'>) {
  return (
    <>
      <h2 className="bakery-card-title">the staff</h2>
      <ul className="grid grid-cols-3 gap-2">
        {CHARACTER_IDS.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onPick({ kind: 'person', id })} className="w-full rounded-2xl pb-2 text-sm font-bold hover:bg-surface-secondary">
              <Person id={id} className="mx-auto h-20" />
              {CAST[id].name}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function PersonDetails({ id, onPick }: { id: CharacterId } & Pick<BakeryCardProps, 'onPick'>) {
  const { name, job, trait, projectSlug } = CAST[id]
  const project = findProject(projectSlug)
  return (
    <>
      <Person id={id} className="-ml-4 h-28" />
      <h2 className="bakery-card-title">{name}</h2>
      <p>{job}. {trait}</p>
      {id === 'leon' && <p>in real life, the chief of staff agent. <Link to={paths.bullpen} className="text-link">see who’s working</Link></p>}
      {id === 'kevin' && <p>hi, that’s me. <Link to={paths.about} className="text-link">what i do for work</Link></p>}
      {project && <p>in real life, {project.description} <Link to={projectPath(project.slug)} className="text-link">about {project.name}</Link></p>}
      <nav aria-label="the rest of the staff" className="flex justify-between gap-4 pt-2">
        {([-1, 1] as const).map((step) => {
          const next = neighbour(id, step)
          return (
            <button key={step} type="button" onClick={() => onPick({ kind: 'person', id: next })} className="bakery-card-step">
              {step === -1 ? `‹ ${CAST[next].name}` : `${CAST[next].name} ›`}
            </button>
          )
        })}
      </nav>
    </>
  )
}

function RoomDetails({ id }: { id: keyof typeof roomCards }) {
  const { title, text, link } = roomCards[id]
  return (
    <>
      <h2 className="bakery-card-title">{title}</h2>
      <p>{text}</p>
      {link && <p><Link to={link.to} className="text-link">{link.label}</Link></p>}
    </>
  )
}

/** What was tapped in the whole bakery. */
export default function BakeryCard({ content, onPick, onClose }: BakeryCardProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [content])

  return (
    <section aria-label="details" className="bakery-card">
      <button ref={closeRef} type="button" onClick={onClose} className="text-link float-right min-h-[44px] pl-4">close</button>
      {content.kind === 'staff' && <Staff onPick={onPick} />}
      {content.kind === 'person' && <PersonDetails id={content.id} onPick={onPick} />}
      {content.kind === 'room' && <RoomDetails id={content.id} />}
    </section>
  )
}
