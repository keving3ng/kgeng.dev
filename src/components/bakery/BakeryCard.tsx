import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Person from './Person'
import { neighbour } from './cardParam'
import { roomCards } from '../../config/bakeryRooms'
import { paths, projectPath } from '../../config/paths'
import { findProject } from '../../config/projects'
import type { BakeryNewsState } from '../../hooks/useBakeryNews'
import type { Bakery, BakeryTarget } from '../../lib/bakery/bakery'
import type { RoomId } from '../../lib/bakery/building'
import { CAST, CHARACTER_IDS, type CharacterId } from '../../lib/bakery/cast'
import { describeDrawn, describeReal, describeRoom } from '../../lib/bakery/status'

export type CardContent = BakeryTarget | { kind: 'staff' }

const ROOM_ORDER = Object.keys(roomCards) as RoomId[]
const STATUS_EVERY_MS = 1000

/** The real feed and the drawing, for the status at the bottom of the card. */
export interface LiveBakery extends Pick<BakeryNewsState, 'news' | 'snapshot'> {
  bakery: Bakery | null
}

interface BakeryCardProps {
  content: CardContent
  live: LiveBakery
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

/** Previous and next, at the bottom of the card so they stay put while you click through. */
function Steps<T extends string>({ label, ids, id, name, onStep }: { label: string; ids: readonly T[]; id: T; name: (id: T) => string; onStep: (id: T) => void }) {
  return (
    <nav aria-label={label} className="bakery-card-steps">
      {([-1, 1] as const).map((step) => {
        const next = neighbour(ids, id, step)
        return (
          <button key={step} type="button" onClick={() => onStep(next)} className="bakery-card-step">
            {step === -1 ? `‹ ${name(next)}` : `${name(next)} ›`}
          </button>
        )
      })}
    </nav>
  )
}

/** Re-reads the drawing every second, so the status keeps up with it. */
function useEverySecond(): void {
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setTick((tick) => tick + 1), STATUS_EVERY_MS)
    return () => window.clearInterval(timer)
  }, [])
}

function Status({ lines }: { lines: string[] }) {
  return (
    <div className="bakery-card-status">
      <h3 className="font-bold">right now</h3>
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  )
}

function PersonDetails({ id }: { id: CharacterId }) {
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
    </>
  )
}

function RoomDetails({ id }: { id: RoomId }) {
  const { title, text, link } = roomCards[id]
  return (
    <>
      <h2 className="bakery-card-title">{title}</h2>
      <p>{text}</p>
      {link && <p><Link to={link.to} className="text-link">{link.label}</Link></p>}
    </>
  )
}

function personStatus(id: CharacterId, live: LiveBakery): string[] {
  const real = describeReal(id, live.news, live.snapshot)
  const drawn = live.bakery?.whereabouts().find((person) => person.id === id)
  return [
    ...(real ? [`the real agent: ${real}`] : []),
    `in the drawing: ${drawn ? describeDrawn(drawn) : 'checking…'}`,
  ]
}

function roomStatus(id: RoomId, live: LiveBakery): string[] {
  return [live.bakery ? describeRoom(id, live.bakery.whereabouts()) : 'in here now: checking…']
}

/** What was tapped in the whole bakery. Always the same height, so the arrows at the bottom never move. */
export default function BakeryCard({ content, live, onPick, onClose }: BakeryCardProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [content.kind])
  useEverySecond()

  return (
    <section aria-label="details" className="bakery-card">
      <div className="bakery-card-body">
        <button ref={closeRef} type="button" onClick={onClose} className="text-link float-right min-h-[44px] pl-4">close</button>
        {content.kind === 'staff' && <Staff onPick={onPick} />}
        {content.kind === 'person' && <PersonDetails id={content.id} />}
        {content.kind === 'room' && <RoomDetails id={content.id} />}
      </div>
      {content.kind === 'person' && (
        <>
          <Status lines={personStatus(content.id, live)} />
          <Steps label="the rest of the staff" ids={CHARACTER_IDS} id={content.id} name={(id) => CAST[id].name} onStep={(id) => onPick({ kind: 'person', id })} />
        </>
      )}
      {content.kind === 'room' && (
        <>
          <Status lines={roomStatus(content.id, live)} />
          <Steps label="the other rooms" ids={ROOM_ORDER} id={content.id} name={(id) => roomCards[id].title} onStep={(id) => onPick({ kind: 'room', id })} />
        </>
      )}
    </section>
  )
}
