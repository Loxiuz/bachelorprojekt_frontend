import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { fetchCurrentUser, logout, type UserPermissions } from './auth.ts'
import { Login } from './Login.tsx'
import { Activities } from './Activities.tsx'
import { Dashboard } from './Dashboard.tsx'

export function App() {
    const [user, setUser] = useState<UserPermissions | null | 'loading'>('loading')
    const [loggingOut, setLoggingOut] = useState(false)

    async function refresh() {
        setUser('loading')
        setUser(await fetchCurrentUser())
    }

    useEffect(() => {
        void refresh()
    }, [])

    async function handleLogout() {
        setLoggingOut(true)
        try {
            await logout()
        } finally {
            setLoggingOut(false)
            void refresh()
        }
    }

    if (user === 'loading') return <p>Loading...</p>
    if (!user) return <Login onSuccess={() => void refresh()} />

    return (
        <BrowserRouter>
            <nav className="main-nav">
                <Link to="/">Dashboard</Link>
                <Link to="/activities">Activities</Link>
                <div className="nav-user">
                    <span className="current-user">
                        {user.username} ({user.role})
                    </span>
                    <button onClick={() => void handleLogout()} disabled={loggingOut}>
                        Log out
                    </button>
                </div>
            </nav>
            <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/activities" element={<Activities />} />
            </Routes>
        </BrowserRouter>
    )
}
