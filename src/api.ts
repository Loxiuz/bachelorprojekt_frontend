export const API_BASE = 'http://localhost:8080'

const CSRF_COOKIE_NAME = 'csrfToken'
const CSRF_HEADER_NAME = 'X-CSRF-Token'

function readCookie(name: string): string | null {
  const match = new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie)
  return match ? decodeURIComponent(match[1]) : null
}

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Fetch wrapper that always sends the JWT/CSRF cookies and attaches the
 * CSRF header (read from the readable csrf-token cookie) on unsafe methods.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)

  if (UNSAFE_METHODS.has(method)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME)
    if (csrfToken) headers.set(CSRF_HEADER_NAME, csrfToken)
  }

  return fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  })
}

export async function acknowledgeAlarm(alarmId: string): Promise<void> {
  const res = await apiFetch(`/alarms/${alarmId}/acknowledge`, { method: 'POST' })
  if (!res.ok) throw new Error(`Failed to acknowledge alarm: ${res.status}`)
}
