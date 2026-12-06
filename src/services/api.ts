interface ApiRequestInit {
  method?: string
  /** Admin/CMS passcode, sent as a Bearer token. */
  token?: string
  /** JSON request body. */
  json?: unknown
  /** Multipart request body (file uploads). */
  form?: FormData
}

/**
 * Call `/api{path}`. On a non-2xx response, throws the server's `{ error }`
 * message when it sends one, otherwise `fallback`.
 */
export async function apiFetch(
  path: string,
  fallback: string,
  init: ApiRequestInit = {},
): Promise<Response> {
  const headers: Record<string, string> = {}
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  if (init.json !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`/api${path}`, {
    method: init.method,
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.form,
  })
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(data?.error || fallback)
  }
  return response
}

/** `apiFetch` and parse the JSON body. */
export async function apiJson<T>(
  path: string,
  fallback: string,
  init?: ApiRequestInit,
): Promise<T> {
  const response = await apiFetch(path, fallback, init)
  return response.json()
}
