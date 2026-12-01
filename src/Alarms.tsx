import { useEffect, useState } from 'react'
import { apiFetch } from './api.ts'
import { logout, type UserPermissions } from './auth.ts'

export interface AlarmResponse {
    id: string
    deviceId: string
    deviceEventId: string
    createdAt: string
    ruleType: string
    acknowledged: boolean
}

async function fetchAlarms(): Promise<AlarmResponse[]> {
    const res = await apiFetch('/alarms/all')
    if (!res.ok) throw new Error(`Failed to fetch alarms: ${res.status}`)
    return res.json()
}

async function acknowledgeAlarm(alarmId: string): Promise<void> {
    const res = await apiFetch(`/alarms/${alarmId}/acknowledge`, {
        method: 'POST',
    })
    if (!res.ok) throw new Error(`Failed to acknowledge alarm: ${res.status}`)
}

export function Alarms({ user, onLogout }: Readonly<{ user: UserPermissions; onLogout: () => void }>) {
    const [alarms, setAlarms] = useState<AlarmResponse[] | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [acknowledging, setAcknowledging] = useState<string | null>(null)
    const [loggingOut, setLoggingOut] = useState(false)

    async function load() {
        setError(null)
        try {
            setAlarms(await fetchAlarms())
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load alarms')
        }
    }

    useEffect(() => {
        void load()
    }, [])

    async function handleAcknowledge(alarmId: string) {
        setAcknowledging(alarmId)
        try {
            await acknowledgeAlarm(alarmId)
            await load()
        } catch (err) {
            alert(err instanceof Error ? err.message : 'Failed to acknowledge alarm')
        } finally {
            setAcknowledging(null)
        }
    }

    async function handleLogout() {
        setLoggingOut(true)
        try {
            await logout()
        } finally {
            onLogout()
        }
    }

    const sorted = alarms ? [...alarms].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : null

    return (
        <section id="alarms">
            <header className="alarms-header">
                <h1>Alarms</h1>
                <div className="header-actions">
                    <span className="current-user">
                        {user.username} ({user.role})
                    </span>
                    <button onClick={() => void load()}>Refresh</button>
                    <button onClick={() => void handleLogout()} disabled={loggingOut}>
                        Log out
                    </button>
                </div>
            </header>

            {error && <p className="error">{error}</p>}
            {!error && !sorted && <p>Loading alarms...</p>}
            {!error && sorted?.length === 0 && <p className="empty">No alarms found.</p>}
            {!error && sorted && sorted.length > 0 && (
                <table className="alarms-table">
                    <thead>
                        <tr>
                            <th>Rule Type</th>
                            <th>Device ID</th>
                            <th>Created At</th>
                            <th>Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {sorted.map((alarm) => (
                            <tr key={alarm.id} className={alarm.acknowledged ? 'acknowledged' : 'unacknowledged'}>
                                <td>{alarm.ruleType}</td>
                                <td className="device-id">{alarm.deviceId}</td>
                                <td>{new Date(alarm.createdAt).toLocaleString()}</td>
                                <td>
                                    <span className={`badge ${alarm.acknowledged ? 'badge-ack' : 'badge-unack'}`}>
                                        {alarm.acknowledged ? 'Acknowledged' : 'Active'}
                                    </span>
                                </td>
                                <td>
                                    {!alarm.acknowledged && (
                                        <button
                                            className="ack-btn"
                                            onClick={() => void handleAcknowledge(alarm.id)}
                                            disabled={acknowledging === alarm.id}
                                        >
                                            {acknowledging === alarm.id ? 'Acknowledging...' : 'Acknowledge'}
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    )
}
