import { usePage } from '../contexts/PageContext'
import ThemeToggle from './ThemeToggle'

/** Top right of every page. */
export default function PageControls() {
  const { still, setStill } = usePage()
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => setStill(!still)} className="text-link min-h-[44px] whitespace-nowrap">
        {still ? 'move again' : 'hold still'}
      </button>
      <ThemeToggle />
    </div>
  )
}
