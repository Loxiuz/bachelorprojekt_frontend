import { useEffect, useState } from 'react'
import { fetchCurrentUser, type UserPermissions } from './auth.ts'
import { Login } from './Login.tsx'
import { Alarms } from './Alarms.tsx'

export function App() {
    const [user, setUser] = useState<UserPermissions | null | 'loading'>('loading')

    async function refresh() {
        setUser('loading')
        setUser(await fetchCurrentUser())
    }

    useEffect(() => {
        void refresh()
    }, [])

    if (user === 'loading') return <p>Loading...</p>
    if (!user) return <Login onSuccess={() => void refresh()} />
    return <Alarms user={user} onLogout={() => void refresh()} />
}
