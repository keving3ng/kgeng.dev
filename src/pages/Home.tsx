import { Link, Navigate, useSearchParams } from 'react-router-dom'
import PageControls from '../components/PageControls'
import SquashyText from '../components/SquashyText'
import Companions from '../components/home/Companions'
import NowList from '../components/home/NowList'
import { homeSections } from '../config/homeSections'
import { legacyTypePaths, paths } from '../config/paths'
import { useSectionScene } from '../hooks/useSectionScene'

const NAME = 'kevin geng'

function HomePage() {
  useSectionScene()

  return (
    <>
      <div className="flex justify-end"><PageControls /></div>
      <h1 aria-label={NAME} className="home-name">
        <SquashyText text={NAME} />
      </h1>
      <p className="max-w-[26em] text-xl font-semibold leading-snug text-pretty md:text-2xl">
        canadian, living in toronto. i’m building a software factory at home, plus every other idea i can think of. i also work at faire, supporting brands.
      </p>
      <p className="mt-6"><Link to={paths.about} className="button">what i do for work</Link></p>
      <NowList />

      {homeSections.map(({ id, title, Component }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="pt-24 text-lg md:pt-32">
          <h2 id={`${id}-title`} aria-label={title} className="home-heading">
            <SquashyText text={title} />
          </h2>
          <div className="flex flex-col gap-4 [&>p]:max-w-prose"><Component /></div>
        </section>
      ))}
      <Companions />
    </>
  )
}

export default function Home() {
  const [searchParams] = useSearchParams()
  const legacyPath = legacyTypePaths[searchParams.get('type') ?? '']
  return legacyPath ? <Navigate to={legacyPath} replace /> : <HomePage />
}
