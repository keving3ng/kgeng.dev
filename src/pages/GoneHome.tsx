import { Navigate } from 'react-router-dom'
import { paths } from '../config/paths'

/** For deleted pages: old links land on the homepage. */
export default function GoneHome() {
  return <Navigate to={paths.home} replace />
}
