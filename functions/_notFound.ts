export function notFound(shell: Response): Response {
  const headers = new Headers(shell.headers)
  headers.set('Cache-Control', 'no-store')
  return new Response(shell.body, { status: 404, statusText: 'Not Found', headers })
}
