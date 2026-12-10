export type SyncBody = { ok: true; notionPageId: string | undefined } | { ok: false; message: string }

/** An empty body means "sync every post". Anything else must be JSON that names at most one page. */
export function parseSyncBody(text: string): SyncBody {
  if (text.trim() === '') return { ok: true, notionPageId: undefined }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, message: 'body must be valid json' }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, message: 'body must be a json object' }
  }

  const { notionPageId } = raw as { notionPageId?: unknown }
  if (notionPageId === undefined) return { ok: true, notionPageId: undefined }
  if (typeof notionPageId !== 'string') return { ok: false, message: 'notionPageId must be a string' }
  return { ok: true, notionPageId: notionPageId.trim() || undefined }
}
