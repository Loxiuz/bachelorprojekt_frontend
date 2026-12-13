import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchActivities, type ActivityListItemResponse } from './Activities.tsx'

type DeviceStatusLevel = 'ok' | 'warning' | 'critical'

interface DeviceStatus {
    deviceId: string
    deviceName: string | null
    status: DeviceStatusLevel
    activeAlarmsCount: number
}

// Derived client-side from recent activities until a dedicated device status endpoint exists.
function deriveDeviceStatuses(activities: ActivityListItemResponse[]): DeviceStatus[] {
    const byDevice = new Map<string, DeviceStatus>()

    for (const item of activities) {
        if (!item.deviceId) continue
        const existing = byDevice.get(item.deviceId)

        const isAlarm = item.category === 'ALARM'
        if (!isAlarm) continue

        let status: DeviceStatusLevel = existing?.status ?? 'ok'
        if (!item.acknowledged && isAlarm) status = 'critical'
        else if (!item.acknowledged && status !== 'critical') status = 'warning'

        byDevice.set(item.deviceId, {
            deviceId: item.deviceId,
            deviceName: item.deviceName ?? existing?.deviceName ?? null,
            status,
            activeAlarmsCount: (existing?.activeAlarmsCount ?? 0) + (!item.acknowledged ? 1 : 0),
        })
    }

    return [...byDevice.values()]
}

const REFRESH_INTERVAL_MS = 5_000

export function Dashboard() {
    const [activities, setActivities] = useState<ActivityListItemResponse[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    async function load() {
        setError(null)
        try {
            setActivities(await fetchActivities('all', ''))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load dashboard')
        }
    }

    useEffect(() => {
        void load()

        const id = setInterval(() => void load(), REFRESH_INTERVAL_MS)
        return () => clearInterval(id)
    }, [])

    const devices = activities ? deriveDeviceStatuses(activities) : null
    const activeAlarms = activities?.filter((a) => a.category === 'ALARM' && !a.acknowledged).length ?? 0
    const recent = activities ? [...activities].sort((a, b) => b.when.localeCompare(a.when)).slice(0, 8) : null

    return (
        <section id="dashboard">
            <header className="alarms-header">
                <h1>Dashboard</h1>
                <div className="header-actions">
                    <button onClick={() => void load()}>Refresh</button>
                </div>
            </header>

            {error && <p className="error">{error}</p>}
            {!error && !activities && <p>Loading dashboard...</p>}

            {!error && activities && (
                <>
                    <div className="stats-row">
                        <div className="stat-tile">
                            <span className="stat-value">{devices?.length ?? 0}</span>
                            <span className="stat-label">Devices</span>
                        </div>
                        <div className="stat-tile">
                            <span className="stat-value stat-critical">{activeAlarms}</span>
                            <span className="stat-label">Active alarms</span>
                        </div>
                    </div>

                    {devices?.length === 0 && <p className="empty">No device activity yet.</p>}
                    {devices && devices.length > 0 && (
                        <div className="device-grid">
                            {devices.map((device) => (
                                <div className="device-card" key={device.deviceId}>
                                    <div className="device-card-header">
                                        <span className={`status-dot status-${device.status}`} />
                                        <span className="device-name">{device.deviceName ?? device.deviceId}</span>
                                    </div>
                                    <div className="device-id">{device.deviceId}</div>
                                    <div className="device-card-footer">
                                        {device.activeAlarmsCount > 0 && (
                                            <span className="badge badge-unack">{device.activeAlarmsCount} unacked</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <section>
                        <header className="alarms-header">
                            <h2>Recent activity</h2>
                            <Link to="/activities">View all activities →</Link>
                        </header>
                        {recent?.length === 0 && <p className="empty">No recent activity.</p>}
                        {recent && recent.length > 0 && (
                            <table className="alarms-table">
                                <thead>
                                    <tr>
                                        <th>Category</th>
                                        <th>When</th>
                                        <th>Device Name</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recent.map((item) => (
                                        <tr key={item.id} className={item.acknowledged ? 'acknowledged' : 'unacknowledged'}>
                                            <td>{item.category}</td>
                                            <td>{new Date(item.when).toLocaleString()}</td>
                                            <td>{item.deviceName ?? '—'}</td>
                                            <td>
                                                <span className={`badge ${item.acknowledged ? 'badge-ack' : 'badge-unack'}`}>
                                                    {item.acknowledged ? 'Acknowledged' : 'Active'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </section>
                </>
            )}
        </section>
    )
}
