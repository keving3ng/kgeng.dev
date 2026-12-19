interface ApiRequestInit {
  method?: string
  token?: string
  json?: unknown
  form?: FormData
}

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

export async function apiJson<T>(
  path: string,
  fallback: string,
  init?: ApiRequestInit,
): Promise<T> {
  const response = await apiFetch(path, fallback, init)
  return response.json()
}
