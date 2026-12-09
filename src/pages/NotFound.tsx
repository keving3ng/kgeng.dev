import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'

export default function NotFound() {
  return (
    <>
      <PageHeader title="nothing here">this page doesn’t exist, or it moved.</PageHeader>
      <p className="text-lg"><Link to={paths.home} className="button">go home</Link></p>
    </>
  )
}
