import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { nowItems, type NowItem } from '../../config/now'
import { postPath, projectPath } from '../../config/paths'
import { useBullpenSnapshot } from '../../hooks/useBullpenSnapshot'
import { usePosts } from '../../hooks/usePosts'
import { recentlyShipped } from '../../lib/recentlyShipped'
import type { BullpenSnapshot } from '../../types/bullpen'
import type { Post } from '../../types/post'

interface LiveData {
  snapshot: BullpenSnapshot | null
  posts: Post[]
}

function Note({ text, to }: { text: string; to?: string }) {
  if (!to) return <>{text}</>
  if (!to.startsWith('/')) return <a href={to} className="text-link">{text}</a>
  return <Link to={to} className="text-link">{text}</Link>
}

function LastShipped({ snapshot, count }: { snapshot: BullpenSnapshot; count: number }) {
  return (
    <>
      last shipped:{' '}
      {recentlyShipped(snapshot, count, Date.now()).map(({ key, slug, name, age }, i) => (
        <span key={key}>
          {i > 0 && ', '}
          {slug ? <Link to={projectPath(slug)} className="text-link">{name}</Link> : name} {age}
        </span>
      ))}
    </>
  )
}

/** One line of the list, or null when a live item has nothing to show. */
function renderItem(item: NowItem, { snapshot, posts }: LiveData): ReactNode {
  switch (item.kind) {
    case 'note':
      return <Note text={item.text} to={item.to} />
    case 'last-shipped':
      if (!snapshot || recentlyShipped(snapshot, item.count, Date.now()).length === 0) return null
      return <LastShipped snapshot={snapshot} count={item.count} />
    case 'shipped-today': {
      const shipped = snapshot?.totals.shipped_24h ?? 0
      if (shipped === 0) return null
      return `the agents finished ${shipped} ${shipped === 1 ? 'thing' : 'things'} in the last 24 hours`
    }
    case 'latest-post': {
      const post = posts.find(({ source }) => source !== 'bullpen')
      if (!post) return null
      return <>latest post: <Link to={postPath(post.slug)} className="text-link">{post.title.trim().toLowerCase()}</Link></>
    }
  }
}

/** "right now" on the homepage. Edit src/config/now.ts to change it. */
export default function NowList() {
  const { data } = useBullpenSnapshot()
  const { posts } = usePosts()
  const live: LiveData = { snapshot: data?.snapshot ?? null, posts }

  return (
    <section aria-labelledby="now" className="mt-10 max-w-prose">
      <h2 id="now" className="mb-3 font-display text-2xl text-heading md:text-3xl">what i’m building right now</h2>
      <ul className="space-y-2 text-lg">
        {nowItems.map((item, i) => {
          const line = renderItem(item, live)
          return line && <li key={i}>{line}</li>
        })}
      </ul>
    </section>
  )
}
