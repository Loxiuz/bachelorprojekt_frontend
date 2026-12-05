import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { fetchCurrentUser, type UserPermissions } from './auth.ts'
import { Login } from './Login.tsx'
import { Alarms } from './Alarms.tsx'
import { Events } from './Events.tsx'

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

    return (
        <BrowserRouter>
            <nav className="main-nav">
                <Link to="/">Alarms</Link>
                <Link to="/events">Events</Link>
            </nav>
            <Routes>
                <Route path="/" element={<Alarms user={user} onLogout={() => void refresh()} />} />
                <Route path="/events" element={<Events />} />
            </Routes>
        </BrowserRouter>
    )
}
