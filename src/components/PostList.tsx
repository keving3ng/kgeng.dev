import { Link } from 'react-router-dom'
import { formatShortDate } from '../config/indexRows'
import { postPath } from '../config/paths'
import type { Post } from '../types/post'

interface PostListProps {
  posts: Post[]
  loading: boolean
  error: string | null
}

export default function PostList({ posts, loading, error }: PostListProps) {
  if (loading) return <p>loading posts…</p>
  if (error && posts.length === 0) return <p className="text-error">{error.toLowerCase()}</p>
  if (posts.length === 0) return <p>no posts yet.</p>

  return (
    <ul className="max-w-lg">
      {posts.map(({ id, slug, title, date }) => (
        <li key={id} className="flex items-baseline justify-between gap-4 py-2">
          <Link to={postPath(slug)} className="text-link break-words">{title.trim().toLowerCase()}</Link>
          <span className="whitespace-nowrap">{formatShortDate(date)}</span>
        </li>
      ))}
    </ul>
  )
}
