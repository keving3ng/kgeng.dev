import { Navigate } from 'react-router-dom'
import { paths } from '../config/paths'

export default function GoneHome() {
  return <Navigate to={paths.home} replace />
}
