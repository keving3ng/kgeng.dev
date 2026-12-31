import type { SyncPostsResult } from '../types/post'

export default function SyncSkippedNotice({ result }: { result: SyncPostsResult }) {
  const { clashes, skipped } = result
  if (clashes.length === 0 && skipped.length === 0) return null

  return (
    <div
      role="alert"
      className="mb-4 space-y-3 break-words rounded-xl border border-border bg-surface-secondary/50 px-4 py-2.5 text-sm text-content"
    >
      {clashes.map(({ slug, pages }) => (
        <div key={slug} className="space-y-1">
          <p className="text-error">not synced: {pages.length} posts use the slug “{slug}”</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {pages.map(({ notionPageId, title }) => (
              <li key={notionPageId ?? 'stored'}>
                {notionPageId ? (
                  <a
                    href={`https://www.notion.so/${notionPageId.replace(/-/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                  >
                    {title.toLowerCase()}
                  </a>
                ) : (
                  title.toLowerCase()
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {clashes.length > 0 && (
        <p className="text-content-secondary">
          give each page its own slug in notion, then sync again. if a page is gone from notion, delete its post below.
        </p>
      )}
      {skipped.map((slug) => (
        <p key={slug} className="text-error">not synced: the slug “{slug}” belongs to a bullpen post</p>
      ))}
    </div>
  )
}
