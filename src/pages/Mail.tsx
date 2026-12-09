import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import TerminalPrompt from '../components/TerminalPrompt'
import { useGoBack, useTerminalNav } from '../hooks/useTerminalNav'
import { usePromptRows } from '../hooks/usePromptRows'
import { paths } from '../config/paths'
import { sendMailNote } from '../services/mail'
import { loadTurnstile, turnstileSiteKey } from '../lib/turnstile'

/** Mirrors the server limits in functions/api/mail/_note.ts; the server is the source of truth. */
const BODY_MAX = 2000
const NAME_MAX = 80
const REPLY_TO_MAX = 200

const inputClass =
  'w-full bg-surface text-content border border-border px-2 py-1 focus:outline-none focus:border-content-secondary'

/** Cloudflare Turnstile widget; reports the current token (null when expired or failed). */
function HumanCheck({ siteKey, onToken }: { siteKey: string; onToken: (token: string | null) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let widgetId: string | null = null
    let cancelled = false
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !container.current) return
        widgetId = turnstile.render(container.current, {
          sitekey: siteKey,
          theme: 'auto',
          callback: (token) => onToken(token),
          'expired-callback': () => onToken(null),
          'error-callback': () => onToken(null),
        })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      onToken(null)
      if (widgetId !== null) window.turnstile?.remove(widgetId)
    }
  }, [siteKey, onToken])

  return (
    <div>
      <div ref={container} />
      {failed && <p className="text-xs text-error">the human check didn't load; reload the page to try again.</p>}
    </div>
  )
}

/** /mail: visitors leave Kevin a private note (mail room, plan in docs/mail-room.md). */
function Mail() {
  const goBack = useGoBack(paths.home)
  const siteKey = turnstileSiteKey()
  const openedAt = useRef(Date.now())

  const [body, setBody] = useState('')
  const [name, setName] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const [website, setWebsite] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [widgetKey, setWidgetKey] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<string | null>(null)

  const dirty = receipt === null && (body !== '' || name !== '' || replyTo !== '')

  useTerminalNav({
    filters: ['mail'],
    activeFilter: 'mail',
    onFilterChange: () => {},
    itemCount: 0,
    onActivate: () => {},
    // Don't let esc throw away a half-written note.
    onBack: dirty ? undefined : goBack,
  })

  const promptRows = usePromptRows()
  const bodyLength = [...body].length
  const canSend = Boolean(siteKey) && body.trim() !== '' && bodyLength <= BODY_MAX && token !== null && !sending

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSend || token === null) return
    setSending(true)
    setError(null)
    try {
      const { receipt: code } = await sendMailNote({
        body,
        name: name.trim() || undefined,
        reply_to: replyTo.trim() || undefined,
        website,
        elapsed_ms: Date.now() - openedAt.current,
        turnstile_token: token,
      })
      setReceipt(code)
    } catch (err) {
      setError(err instanceof Error ? err.message.toLowerCase() : 'failed to send note; please try again')
      // Turnstile tokens are single-use: get a fresh one for the next try.
      setWidgetKey((k) => k + 1)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="font-mono pb-12">
      <SiteHeader />

      <main className="px-2 md:px-0 space-y-6 text-sm">
        <section className="space-y-2 text-content-secondary leading-relaxed">
          <p>the mail room. write kevin a private note, drop it in the slot, and leon (the bullpen agent) carries it to his desk.</p>
          <p className="text-content-muted">notes are private and never shown on the site. kevin reads everything; he can't reply to everything.</p>
        </section>

        {receipt !== null ? (
          <section aria-label="receipt" className="border border-border px-4 py-4 space-y-2">
            <p className="text-content">dropped in the mail room · leon will carry it to kevin's desk.</p>
            <p className="text-content-muted">
              receipt <span className="text-content">{receipt.toLowerCase()}</span>
            </p>
            <p>
              <Link to={paths.home} className="text-content hover:text-content-secondary transition-colors">
                ← back to the index
              </Link>
            </p>
          </section>
        ) : !siteKey ? (
          <p className="border border-dashed border-border px-4 py-8 text-center text-content-muted">
            the mail room is not open yet. check back soon.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <label className="block space-y-1">
              <span className="text-content">note</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={8}
                required
                className={`${inputClass} resize-y`}
              />
              <span className={`block text-xs text-right ${bodyLength > BODY_MAX ? 'text-error' : 'text-content-muted'}`}>
                {bodyLength}/{BODY_MAX}
              </span>
            </label>
            <label className="block space-y-1">
              <span className="text-content">
                name <span className="text-content-muted">(optional)</span>
              </span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="name" className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-content">
                reply-to <span className="text-content-muted">(optional: email or handle, only if you'd like a reply)</span>
              </span>
              <input value={replyTo} onChange={(e) => setReplyTo(e.target.value)} maxLength={REPLY_TO_MAX} className={inputClass} />
            </label>
            {/* Honeypot: hidden from people, bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                website
                <input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            <HumanCheck key={widgetKey} siteKey={siteKey} onToken={setToken} />

            {error && <p role="alert" className="text-error">{error}</p>}

            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={!canSend}
                className="border border-border px-3 py-1 text-content hover:bg-surface-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {sending ? 'sending…' : 'drop it in the slot'}
              </button>
            </div>

            <p className="text-xs text-content-muted leading-relaxed">
              plain text only, up to {BODY_MAX} characters and 3 links. delivered notes are deleted after 180 days unless
              kevin keeps them. your ip address is never stored, only a salted hash for spam limits, cleared after 30 days.
            </p>
          </form>
        )}

        <div className="border-t border-border pt-3 space-y-2">
          <p className="hidden md:block text-xs text-content-muted">esc back</p>
          <TerminalPrompt rows={promptRows} />
        </div>
      </main>
    </div>
  )
}

export default Mail
