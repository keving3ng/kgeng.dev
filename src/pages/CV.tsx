import { Navigate } from 'react-router-dom'
import { paths } from '../config/paths'

/** The cv is part of the about page now. Old links land on it. */
export default function CV() {
  return <Navigate to={`${paths.about}#cv`} replace />
}
