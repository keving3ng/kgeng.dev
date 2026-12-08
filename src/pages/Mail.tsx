import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'
import { sendMailNote } from '../services/mail'
import { loadTurnstile, turnstileSiteKey } from '../lib/turnstile'

/** Mirrors the server limits in functions/api/mail/_note.ts; the server is the source of truth. */
const BODY_MAX = 2000
const NAME_MAX = 80
const REPLY_TO_MAX = 200

const inputClass =
  'mt-1 w-full rounded-2xl border-2 border-content-secondary bg-surface px-4 py-3 text-lg text-content focus:border-content focus:outline-none'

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
      {failed && <p className="text-sm text-error">the human check didn't load; reload the page to try again.</p>}
    </div>
  )
}

/** /mail: visitors leave Kevin a private note (mail room, plan in docs/mail-room.md). */
function Mail() {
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
    <>
      <PageHeader title="mail room">
        write me a private note and drop it in the slot. leon, the agent who runs the bullpen, brings it to my desk. notes never
        appear on the site. i read everything, but i can’t reply to everything.
      </PageHeader>

      <div className="max-w-prose text-lg">
        {receipt !== null ? (
          <section aria-label="receipt" className="space-y-4">
            <p>got it. leon will bring it to my desk.</p>
            <p>your receipt is <strong>{receipt.toLowerCase()}</strong></p>
            <p><Link to={paths.home} className="button">back home</Link></p>
          </section>
        ) : !siteKey ? (
          <p>the mail room is not open yet.</p>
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
              <span className={`block text-sm text-right ${bodyLength > BODY_MAX ? 'text-error' : 'text-content-secondary'}`}>
                {bodyLength}/{BODY_MAX}
              </span>
            </label>
            <label className="block space-y-1">
              <span className="text-content">
                name <span className="text-content-secondary">(optional)</span>
              </span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="name" className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-content">
                reply-to <span className="text-content-secondary">(optional: email or handle, only if you'd like a reply)</span>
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

            <button type="submit" disabled={!canSend} className="button disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? 'sending…' : 'drop it in the slot'}
            </button>

            <p className="text-sm text-content-secondary leading-relaxed">
              plain text only, up to {BODY_MAX} characters and 3 links. delivered notes are deleted after 180 days unless
              i keep them. your ip address is never stored, only a salted hash for spam limits, cleared after 30 days.
            </p>
          </form>
        )}
      </div>
    </>
  )
}

export default Mail
