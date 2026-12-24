import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from './api.ts'
import { fetchActivities, type ActivityListItemResponse } from './Activities.tsx'

interface DoorDeviceStatus {
    readAt: string
    batteryLevel: number
    isOnline: boolean
    locked: boolean
    doorOpen: boolean
}

interface EntryPhoneDeviceStatus {
    readAt: string
    batteryLevel: number
    isOnline: boolean
    signalStrength: number
    status: string
}

interface DeviceStatusEntry<T> {
    deviceId: string
    deviceStatus: T
}

interface DoorStatusResponse {
    doorId: string
    digitalDoorStatus: DeviceStatusEntry<DoorDeviceStatus>
    entryPhoneStatus: DeviceStatusEntry<EntryPhoneDeviceStatus> | null
}

async function fetchDoorStatuses(): Promise<DoorStatusResponse[]> {
    const res = await apiFetch('/statuses/all/current')
    if (!res.ok) throw new Error(`Failed to fetch device statuses: ${res.status}`)
    return res.json()
}

const REFRESH_INTERVAL_MS = 5_000

function StatusRow({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="status-row">
            <span className="status-label">{label}</span>
            <span className="status-value">{children}</span>
        </div>
    )
}

function OnlineBadge({ isOnline }: { isOnline: boolean }) {
    return <span className={`badge ${isOnline ? 'badge-ack' : 'badge-unack'}`}>{isOnline ? 'Online' : 'Offline'}</span>
}

function BatteryLevel({ level }: { level: number }) {
    const className = level <= 20 ? 'battery-critical' : level <= 50 ? 'battery-warning' : 'battery-ok'
    return <span className={className}>{level}%</span>
}

function DoorStatusDetails({ status }: { status: DoorDeviceStatus }) {
    return (
        <>
            <StatusRow label="Online">
                <OnlineBadge isOnline={status.isOnline} />
            </StatusRow>
            <StatusRow label="Locked">{status.locked ? 'Locked' : 'Unlocked'}</StatusRow>
            <StatusRow label="Door">{status.doorOpen ? 'Open' : 'Closed'}</StatusRow>
            <StatusRow label="Battery">
                <BatteryLevel level={status.batteryLevel} />
            </StatusRow>
            <StatusRow label="Last update">{new Date(status.readAt).toLocaleString()}</StatusRow>
        </>
    )
}

function EntryPhoneStatusDetails({ status }: { status: EntryPhoneDeviceStatus }) {
    return (
        <>
            <StatusRow label="Online">
                <OnlineBadge isOnline={status.isOnline} />
            </StatusRow>
            <StatusRow label="Status">{status.status}</StatusRow>
            <StatusRow label="Signal">{status.signalStrength}%</StatusRow>
            <StatusRow label="Battery">
                <BatteryLevel level={status.batteryLevel} />
            </StatusRow>
            <StatusRow label="Last update">{new Date(status.readAt).toLocaleString()}</StatusRow>
        </>
    )
}

export function Dashboard() {
    const [activities, setActivities] = useState<ActivityListItemResponse[] | null>(null)
    const [doorStatuses, setDoorStatuses] = useState<DoorStatusResponse[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    async function load() {
        setError(null)
        try {
            const [activitiesResult, doorStatusesResult] = await Promise.all([
                fetchActivities('all', ''),
                fetchDoorStatuses(),
            ])
            setActivities(activitiesResult)
            setDoorStatuses(doorStatusesResult)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load dashboard')
        }
    }

    useEffect(() => {
        void load()

        const id = setInterval(() => void load(), REFRESH_INTERVAL_MS)
        return () => clearInterval(id)
    }, [])

    const activeAlarms = activities?.filter((a) => a.category === 'ALARM' && !a.acknowledged).length ?? 0
    const recent = activities ? [...activities].sort((a, b) => b.when.localeCompare(a.when)).slice(0, 8) : null
    const loaded = activities && doorStatuses

    return (
        <section id="dashboard">
            <header className="alarms-header">
                <h1>Dashboard</h1>
                <div className="header-actions">
                    <button onClick={() => void load()}>Refresh</button>
                </div>
            </header>

            {error && <p className="error">{error}</p>}
            {!error && !loaded && <p>Loading dashboard...</p>}

            {!error && loaded && (
                <>
                    <div className="stats-row">
                        <div className="stat-tile">
                            <span className="stat-value stat-critical">{activeAlarms}</span>
                            <span className="stat-label">Active alarms</span>
                        </div>
                    </div>

                    {doorStatuses?.length === 0 && <p className="empty">No device status yet.</p>}
                    {doorStatuses && doorStatuses.length > 0 && (
                        <div className="device-grid">
                            {doorStatuses.map((door) => (
                                <div className="device-card" key={door.doorId}>
                                    <div className="device-card-header">
                                        <span className="device-name">Door {door.doorId}</span>
                                    </div>
                                    <div className="device-panels">
                                        <div className="device-panel">
                                            <div className="device-card-header">
                                                <span className="device-name">Digital door</span>
                                            </div>
                                            <div className="device-id">{door.digitalDoorStatus.deviceId}</div>
                                            <div className="device-card-footer">
                                                <DoorStatusDetails status={door.digitalDoorStatus.deviceStatus} />
                                            </div>
                                        </div>
                                        {door.entryPhoneStatus && (
                                            <div className="device-panel">
                                                <div className="device-card-header">
                                                    <span className="device-name">Entry phone</span>
                                                </div>
                                                <div className="device-id">{door.entryPhoneStatus.deviceId}</div>
                                                <div className="device-card-footer">
                                                    <EntryPhoneStatusDetails status={door.entryPhoneStatus.deviceStatus} />
                                                </div>
                                            </div>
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
