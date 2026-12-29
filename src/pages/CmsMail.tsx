import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'
import { useTripAdmin } from '../hooks/useTripAdmin'
import {
  deleteInboxNote,
  getInboxNotes,
  updateInboxNote,
  type InboxNote,
  type InboxUpdate,
} from '../services/mail'

type FilterTab = 'inbox' | 'starred' | 'spam' | 'archived'

const STATUS_LABELS: Record<InboxNote['status'], string> = {
  received: 'waiting for leon',
  picked_up: 'held back by leon',
  delivered: 'delivered',
  read: 'read',
  archived: 'archived',
}

function isSpam(note: InboxNote): boolean {
  return note.label === 'spam' || note.label === 'abusive'
}

function matches(note: InboxNote, tab: FilterTab): boolean {
  if (tab === 'archived') return note.status === 'archived'
  if (tab === 'starred') return note.starred
  if (note.status === 'archived') return false
  return tab === 'spam' ? isSpam(note) : !isSpam(note)
}

function isUnread(note: InboxNote): boolean {
  return note.read_at === null
}

export default function CmsMail() {
  const { token, isAuthenticated, lock } = useTripAdmin()
  const [notes, setNotes] = useState<InboxNote[]>([])
  const [olderOmitted, setOlderOmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterTab>('inbox')
  const [openId, setOpenId] = useState<string | null>(null)

  const loadNotes = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const list = await getInboxNotes(token)
      setNotes(list.notes)
      setOlderOmitted(list.older_omitted)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to load notes')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (isAuthenticated && token) void loadNotes()
  }, [isAuthenticated, token, loadNotes])

  const applyUpdate = async (note: InboxNote, update: InboxUpdate) => {
    if (!token) return
    setError(null)
    try {
      const updated = await updateInboxNote(token, note.id, update)
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to update note')
    }
  }

  const handleOpen = (note: InboxNote) => {
    if (openId === note.id) {
      setOpenId(null)
      return
    }
    setOpenId(note.id)
    if (isUnread(note)) void applyUpdate(note, { read: true })
  }

  const handleDelete = async (note: InboxNote) => {
    if (!token) return
    if (!window.confirm(`delete note ${note.receipt_code} for good?`)) return
    setError(null)
    try {
      await deleteInboxNote(token, note.id)
      setNotes((prev) => prev.filter((n) => n.id !== note.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to delete note')
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70dvh] flex items-center justify-center px-4 pb-24">
        <div className="w-full max-w-xs space-y-3 text-center">
          <p className="text-sm text-content-secondary">cms session is locked.</p>
          <Link
            to={paths.cms}
            className="inline-block rounded-full border border-border bg-surface-secondary px-4 py-1.5 text-sm text-content hover:border-content-muted transition-colors"
          >
            unlock cms
          </Link>
        </div>
      </div>
    )
  }

  const counts = {
    inbox: notes.filter((n) => matches(n, 'inbox')).length,
    starred: notes.filter((n) => matches(n, 'starred')).length,
    spam: notes.filter((n) => matches(n, 'spam')).length,
    archived: notes.filter((n) => matches(n, 'archived')).length,
  }
  const unreadCount = notes.filter((n) => matches(n, 'inbox') && isUnread(n)).length
  const shown = notes.filter((n) => matches(n, filter))

  return (
    <div>
      <PageHeader
        title="mail room"
        back={{ label: 'cms', to: paths.cms }}
        actions={<>
          <button
            type="button"
            onClick={() => {
              void loadNotes()
            }}
            disabled={loading}
            className="rounded-full border border-border px-3 py-1.5 text-sm text-content-secondary hover:text-content disabled:opacity-50"
          >
            {loading ? 'loading…' : 'refresh'}
          </button>
          <button
            type="button"
            onClick={lock}
            className="rounded-full border border-border px-3 py-1.5 text-sm text-content-muted hover:text-content"
          >
            lock
          </button>
        </>}
      >
        notes visitors left at /mail. {unreadCount} unread. delivered notes are deleted after 180 days unless starred.
      </PageHeader>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-border bg-surface-secondary/50 px-4 py-2.5 text-sm text-error"
        >
          {error}
        </div>
      )}

      {olderOmitted && (
        <p className="mb-4 text-sm text-content-secondary">
          older notes are not shown. this list and its counts cover only the newest notes and every starred one.
        </p>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
        {(['inbox', 'starred', 'spam', 'archived'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full border px-3 py-1 transition-colors ${
              filter === key
                ? 'border-content bg-content text-surface font-medium'
                : 'border-border bg-surface-secondary/40 text-content-secondary hover:text-content'
            }`}
          >
            {`${key} (${counts[key]})`}
          </button>
        ))}
      </div>

      {loading && notes.length === 0 ? (
        <p className="py-12 text-sm text-content-muted">loading notes…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface-secondary/30 p-8 text-center">
          <p className="text-sm text-content-secondary">no notes here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((note) => {
            const open = openId === note.id
            return (
              <li key={note.id} className="rounded-2xl border border-border bg-surface-secondary/35 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpen(note)}
                    aria-expanded={open}
                    className="min-w-0 flex-1 space-y-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className={isUnread(note) ? 'font-medium text-content' : 'text-content-secondary'}>
                        {note.name ?? 'anonymous'}
                      </span>
                      {isUnread(note) && (
                        <span className="rounded-full border border-content px-2 py-0.5 text-sm text-content">new</span>
                      )}
                      {note.starred && <span className="text-sm text-content">★</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-content-muted">
                      <span>{note.receipt_code.toLowerCase()}</span>
                      <span>{note.created_at.slice(0, 16).replace('T', ' ')} utc</span>
                      <span>{STATUS_LABELS[note.status]}</span>
                      {note.label && note.label !== 'ok' && <span className="text-error">leon: {note.label}</span>}
                    </div>
                    {!open && <p className="truncate text-sm text-content-secondary">{note.body}</p>}
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5 text-sm">
                    <button
                      type="button"
                      onClick={() => {
                        void applyUpdate(note, { starred: !note.starred })
                      }}
                      className="rounded-lg border border-border bg-surface px-2 py-1 text-content-secondary hover:text-content"
                    >
                      {note.starred ? 'unstar' : 'star'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void applyUpdate(note, { archived: note.status !== 'archived' })
                      }}
                      className="rounded-lg border border-border bg-surface px-2 py-1 text-content-secondary hover:text-content"
                    >
                      {note.status === 'archived' ? 'unarchive' : 'archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleDelete(note)
                      }}
                      className="rounded-lg border border-border bg-surface px-2 py-1 text-error hover:bg-surface-secondary"
                    >
                      del
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-3 space-y-2 border-t border-border pt-3">
                    <p className="whitespace-pre-wrap break-words text-sm text-content">{note.body}</p>
                    {note.reply_to && (
                      <p className="text-sm text-content-muted">
                        reply-to (as typed, not checked): <span className="select-all text-content-secondary">{note.reply_to}</span>
                      </p>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
