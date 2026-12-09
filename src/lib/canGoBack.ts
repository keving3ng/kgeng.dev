/**
 * True when this visit has an earlier page on the site to go back to.
 * React Router numbers each history entry (`idx`) and keeps the number when a page replaces itself,
 * so a visit that starts on /cv (which redirects) still counts as the first page.
 */
export function canGoBack(): boolean {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null || !('idx' in state)) return false
  return typeof state.idx === 'number' && state.idx > 0
}
