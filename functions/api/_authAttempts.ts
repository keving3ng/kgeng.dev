import { logger } from './_shared'
import { API_CONFIG } from './config'

const IPV6_GROUPS = 8
const IPV6_PREFIX_GROUPS = 4
const HEX = 16
const MS_PER_SECOND = 1000
const SITE_KEY = 'admin:site'

const CLAIM_SQL = `INSERT INTO auth_attempts (key, count, window_start) VALUES (?1, 1, ?2)
  ON CONFLICT (key) DO UPDATE SET
    count = CASE WHEN window_start <= ?3 THEN 1 ELSE count + 1 END,
    window_start = CASE WHEN window_start <= ?3 THEN ?2 ELSE window_start END
  RETURNING count, window_start`

const REFUND_SQL = 'UPDATE auth_attempts SET count = count - 1 WHERE key = ?1 AND window_start = ?2 AND count > 0'

const PRUNE_SQL = 'DELETE FROM auth_attempts WHERE window_start <= ?1'

interface Slot {
  key: string
  count: number
  windowStart: number
}

export type AuthAttempt =
  | { allowed: true; succeeded: () => Promise<void>; failed: () => Promise<void> }
  | { allowed: false; siteWide: boolean; retryAfterSeconds: number }

export function addressGroup(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.toLowerCase().split('::')
  const leading = head ? head.split(':') : []
  const trailing = tail ? tail.split(':') : []
  const zeros = Array<string>(Math.max(0, IPV6_GROUPS - leading.length - trailing.length)).fill('0')
  const groups = tail === undefined ? leading : [...leading, ...zeros, ...trailing]
  return groups
    .slice(0, IPV6_PREFIX_GROUPS)
    .map((group) => parseInt(group, HEX).toString(HEX))
    .join(':')
}

function windowMs(): number {
  return API_CONFIG.AUTH_FAILURES.WINDOW_SECONDS * MS_PER_SECOND
}

async function claimSlot(db: D1Database, key: string, now: number): Promise<Slot> {
  const row = await db
    .prepare(CLAIM_SQL)
    .bind(key, now, now - windowMs())
    .first<{ count: number; window_start: number }>()
  if (!row) throw new Error('attempt counter returned no row')
  return { key, count: row.count, windowStart: row.window_start }
}

async function refundSlots(db: D1Database, slots: Slot[]): Promise<void> {
  try {
    await db.batch(slots.map((slot) => db.prepare(REFUND_SQL).bind(slot.key, slot.windowStart)))
  } catch (err) {
    logger.warn('attempt counter refund failed', { error: err instanceof Error ? err.message : 'unknown' })
  }
}

async function pruneExpired(db: D1Database): Promise<void> {
  try {
    await db.prepare(PRUNE_SQL).bind(Date.now() - windowMs()).run()
  } catch (err) {
    logger.warn('attempt counter cleanup failed', { error: err instanceof Error ? err.message : 'unknown' })
  }
}

function refused(slot: Slot, now: number): AuthAttempt {
  return {
    allowed: false,
    siteWide: slot.key === SITE_KEY,
    retryAfterSeconds: Math.max(1, Math.ceil((slot.windowStart + windowMs() - now) / MS_PER_SECOND)),
  }
}

export async function claimAuthAttempt(db: D1Database, request: Request): Promise<AuthAttempt> {
  const { MAX_FAILURES, MAX_SITE_FAILURES } = API_CONFIG.AUTH_FAILURES
  const now = Date.now()
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'

  const address = await claimSlot(db, `admin:address:${addressGroup(ip)}`, now)
  if (address.count > MAX_FAILURES) {
    await refundSlots(db, [address])
    return refused(address, now)
  }

  const site = await claimSlot(db, SITE_KEY, now)
  if (site.count > MAX_SITE_FAILURES) {
    await refundSlots(db, [address, site])
    return refused(site, now)
  }

  return {
    allowed: true,
    succeeded: () => refundSlots(db, [address, site]),
    failed: () => pruneExpired(db),
  }
}
