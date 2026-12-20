import { Component, ErrorInfo, ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { paths } from '../config/paths'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

class Boundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center">
        <h2 className="text-xl font-semibold text-content mb-2">something went wrong</h2>
        <p className="text-content-secondary mb-4">an unexpected error occurred while loading this page.</p>
        <Link
          to={paths.home}
          className="px-4 py-2 bg-content text-surface rounded hover:opacity-80 transition-opacity"
        >
          back home
        </Link>
      </div>
    )
  }
}

export default function ErrorBoundary({ children }: Props) {
  const { pathname } = useLocation()
  return <Boundary key={pathname}>{children}</Boundary>
}
