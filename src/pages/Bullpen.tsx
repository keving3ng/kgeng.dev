import { Link } from 'react-router-dom'
import BullpenMap from '../components/BullpenMap'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'
import { useBullpenSnapshot } from '../hooks/useBullpenSnapshot'

export default function Bullpen() {
  const { data, loading: snapshotLoading } = useBullpenSnapshot()

  return (
    <div className="text-lg">
      <PageHeader title="bullpen">
        the office my ai agents work in. leon is the chief of staff. leon runs the desks.
      </PageHeader>

      <section aria-labelledby="bullpen-map" className="mb-12">
        <h2 id="bullpen-map" className="mb-4 font-display text-3xl text-heading">who’s in</h2>
        <BullpenMap snapshot={data?.snapshot ?? null} loading={snapshotLoading} />
        <p className="mt-4"><Link to={paths.mail} className="text-link">leave me a private note</Link>, and leon will bring it to me.</p>
        <p className="mt-2"><Link to={paths.world} className="text-link">every change shipped, one tile each</Link></p>
      </section>
    </div>
  )
}
