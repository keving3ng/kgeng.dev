/** Server-side Cloudflare Turnstile check (https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). */
import { logger } from '../_shared'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** True only when Cloudflare confirms the token; any error counts as a failed check. */
export async function verifyTurnstile(secret: string, token: string, ip: string | null): Promise<boolean> {
  const form = new FormData()
  form.append('secret', secret)
  form.append('response', token)
  if (ip) form.append('remoteip', ip)
  try {
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body: form })
    if (!res.ok) {
      logger.warn('Turnstile siteverify failed', { status: res.status })
      return false
    }
    const data = (await res.json()) as { success?: unknown }
    return data.success === true
  } catch (err) {
    logger.warn('Turnstile siteverify error', { error: err instanceof Error ? err.message : 'unknown' })
    return false
  }
}
