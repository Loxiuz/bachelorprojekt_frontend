import { apiFetch } from './api.ts'

export interface UserPermissions {
  role: string
  username: string
  permissions: string[]
  tenantId: string
}

export async function login(username: string, password: string): Promise<void> {
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!res.ok) throw new Error(res.status === 401 ? 'Invalid username or password' : `Login failed: ${res.status}`)
}

export async function logout(): Promise<void> {
  await apiFetch('/auth/logout', { method: 'POST' })
}

export async function fetchCurrentUser(): Promise<UserPermissions | null> {
  const res = await apiFetch('/auth/me/permissions')
  if (res.status === 401 || res.status === 403) return null
  if (!res.ok) throw new Error(`Failed to fetch current user: ${res.status}`)
  return res.json()
}
