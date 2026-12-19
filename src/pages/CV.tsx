import { Navigate } from 'react-router-dom'
import { paths } from '../config/paths'

export default function CV() {
  return <Navigate to={`${paths.about}#cv`} replace />
}
