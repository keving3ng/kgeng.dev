import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import PageControls from './PageControls'
import SquashyText from './SquashyText'
import { paths } from '../config/paths'

interface PageHeaderProps {
  title: string
  back?: { label: string; to: string }
  /** Buttons beside the theme toggle. */
  actions?: ReactNode
  /** Plain letters, for pages that are all about reading. */
  plain?: boolean
  /** Small line or intro under the title. */
  children?: ReactNode
}

const HOME = { label: 'home', to: paths.home }

/** Top of every page except the homepage. */
export default function PageHeader({ title, back = HOME, actions, plain = false, children }: PageHeaderProps) {
  return (
    <header className="mb-8">
      <div className="mb-8 flex min-h-[44px] items-center justify-between gap-4 md:mb-12">
        <Link to={back.to} className="text-link inline-flex min-h-[44px] items-center">
          {back.label}
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <PageControls />
        </div>
      </div>
      <h1 aria-label={title} className="font-display text-5xl leading-none text-heading break-words text-balance md:text-7xl">
        {plain ? title : <SquashyText text={title} />}
      </h1>
      {children && <div className="mt-4 max-w-prose text-lg text-content-secondary">{children}</div>}
    </header>
  )
}
