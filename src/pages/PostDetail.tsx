import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import MarkdownRenderer from '../components/MarkdownRenderer'
import NotionRenderer from '../components/NotionRenderer'
import PageHeader from '../components/PageHeader'
import { formatShortDate } from '../config/indexRows'
import { paths, postPath } from '../config/paths'
import { usePost } from '../hooks/usePosts'
import { readingMinutes } from '../lib/readingTime'
import type { PostWithContent } from '../types/post'

const COPIED_MESSAGE_MS = 2000

function CopyLinkButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${postPath(slug)}`)
    } catch (err) {
      console.error('could not copy the post link', err)
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), COPIED_MESSAGE_MS)
  }
  return <button type="button" onClick={copy} className="text-link">{copied ? 'copied' : 'copy link'}</button>
}

function PostBody({ post }: { post: PostWithContent }) {
  if (post.blocks.length > 0) return <NotionRenderer blocks={post.blocks} />
  if (post.markdown) return <MarkdownRenderer markdown={post.markdown} />
  return <p>nothing written here yet.</p>
}

export default function PostDetail() {
  const { slug } = useParams<{ slug: string }>()
  const { post, loading, error } = usePost(slug ?? null)
  const byLeon = post?.source === 'bullpen'
  const back = byLeon ? { label: 'bullpen', to: paths.bullpen } : { label: 'writing', to: paths.writing }

  if (error) return <PageHeader plain title="that post didn’t load" back={back}>{error.toLowerCase()}</PageHeader>
  if (!post) return <PageHeader plain title={loading ? 'loading…' : 'no such post'} back={back} />

  return (
    <article>
      <PageHeader plain title={post.title.trim().toLowerCase()} back={back}>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-base">
          {post.date && <span>{formatShortDate(post.date)}</span>}
          <span>{readingMinutes(post)} min read</span>
          {byLeon && <span>by leon, <Link to={paths.bullpen} className="text-link">an ai agent</Link></span>}
          {post.tags.map((tag) => <span key={tag}>#{tag.toLowerCase()}</span>)}
          <CopyLinkButton slug={post.slug} />
        </p>
      </PageHeader>
      <div className="max-w-prose text-lg"><PostBody post={post} /></div>
    </article>
  )
}
