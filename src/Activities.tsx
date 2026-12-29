import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch, acknowledgeAlarm } from './api.ts'

export interface ActivityListItemResponse {
    id: string
    category: string
    when: string
    deviceId: string | null
    deviceName: string | null
    address: string | null
    event: string | null
    acknowledged: boolean
}

type ActivityTab = 'all' | 'events' | 'alarms' | 'openings'

const TABS: { value: ActivityTab; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'events', label: 'Events' },
    { value: 'alarms', label: 'Alarms' },
    { value: 'openings', label: 'Openings' },
]

function isActivityTab(value: string): value is ActivityTab {
    return TABS.some((t) => t.value === value)
}

export const ACTIVITIES_PAGE_SIZE = 20

export async function fetchActivities(
    tab: ActivityTab,
    q: string,
    page = 0,
    size = ACTIVITIES_PAGE_SIZE,
): Promise<ActivityListItemResponse[]> {
    const res = await apiFetch(
        `/activities?tab=${tab}&q=${encodeURIComponent(q)}&page=${page}&size=${size}`,
    )
    if (!res.ok) throw new Error(`Failed to fetch activities: ${res.status}`)
    return res.json()
}

export function Activities() {
    const [searchParams, setSearchParams] = useSearchParams()
    const tabParam = searchParams.get('tab') ?? 'all'
    const tab: ActivityTab = isActivityTab(tabParam) ? tabParam : 'all'
    const q = searchParams.get('q') ?? ''
    const pageParam = Number.parseInt(searchParams.get('page') ?? '0', 10)
    const page = Number.isNaN(pageParam) || pageParam < 0 ? 0 : pageParam

    const [searchInput, setSearchInput] = useState(q)
    const [activities, setActivities] = useState<ActivityListItemResponse[] | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [acknowledging, setAcknowledging] = useState<string | null>(null)

    // Keep the textbox in sync when the URL changes from outside (e.g. back/forward)
    useEffect(() => {
        setSearchInput(q)
    }, [q])

    // Debounce the search input before pushing it into the URL
    useEffect(() => {
        const timeout = setTimeout(() => {
            if (searchInput === q) return
            setSearchParams((prev) => {
                const next = new URLSearchParams(prev)
                next.set('q', searchInput)
                next.delete('page')
                return next
            })
        }, 300)
        return () => clearTimeout(timeout)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchInput])

    async function load() {
        setError(null)
        try {
            setActivities(await fetchActivities(tab, q, page, ACTIVITIES_PAGE_SIZE))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load activities')
        }
    }

    useEffect(() => {
        void load()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, q, page])

    function selectTab(value: ActivityTab) {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            next.set('tab', value)
            next.delete('page')
            return next
        })
    }

    function goToPage(nextPage: number) {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            if (nextPage <= 0) next.delete('page')
            else next.set('page', String(nextPage))
            return next
        })
    }

    async function handleAcknowledge(activityId: string) {
        setAcknowledging(activityId)
        try {
            await acknowledgeAlarm(activityId)
            await load()
        } catch (err) {
            alert(err instanceof Error ? err.message : 'Failed to acknowledge alarm')
        } finally {
            setAcknowledging(null)
        }
    }

    const sorted = activities ? [...activities].sort((a, b) => b.when.localeCompare(a.when)) : null

    return (
        <section id="activities">
            <header className="alarms-header">
                <h1>Activities</h1>
                <div className="header-actions">
                    <input
                        type="text"
                        className="search-input"
                        placeholder="Search..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                    <button onClick={() => void load()}>Refresh</button>
                </div>
            </header>

            <div className="activities-tabs">
                {TABS.map((t) => (
                    <button
                        key={t.value}
                        className={tab === t.value ? 'active' : ''}
                        onClick={() => selectTab(t.value)}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {error && <p className="error">{error}</p>}
            {!error && !sorted && <p>Loading activities...</p>}
            {!error && sorted?.length === 0 && <p className="empty">No activities found.</p>}
            {!error && sorted && sorted.length > 0 && (
                <table className="alarms-table">
                    <thead>
                        <tr>
                            <th>Category</th>
                            <th>When</th>
                            <th>Device Name</th>
                            <th>Device ID</th>
                            <th>Address</th>
                            <th>Event</th>
                            <th>Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {sorted.map((item) => {
                            const isAlarm = item.category === 'ALARM'
                            return (
                                <tr key={item.id} className={item.acknowledged ? 'acknowledged' : 'unacknowledged'}>
                                    <td>
                                        <span className={`category-${item.category}`} />
                                        {item.category}
                                    </td>
                                    <td>{new Date(item.when).toLocaleString()}</td>
                                    <td>{item.deviceName ?? '—'}</td>
                                    <td className="device-id">{item.deviceId ?? '—'}</td>
                                    <td>{item.address ?? '—'}</td>
                                    <td>{item.event ?? '—'}</td>
                                    <td>
                                        <span className={`badge ${item.acknowledged ? 'badge-ack' : 'badge-unack'}`}>
                                            {item.acknowledged ? 'Acknowledged' : 'Active'}
                                        </span>
                                    </td>
                                    <td>
                                        {isAlarm && !item.acknowledged && (
                                            <button
                                                className="ack-btn"
                                                onClick={() => void handleAcknowledge(item.id)}
                                                disabled={acknowledging === item.id}
                                            >
                                                {acknowledging === item.id ? 'Acknowledging...' : 'Acknowledge'}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}

            {!error && sorted && (page > 0 || sorted.length === ACTIVITIES_PAGE_SIZE) && (
                <div className="pagination">
                    <button onClick={() => goToPage(page - 1)} disabled={page === 0}>
                        Previous
                    </button>
                    <span>Page {page + 1}</span>
                    <button onClick={() => goToPage(page + 1)} disabled={sorted.length < ACTIVITIES_PAGE_SIZE}>
                        Next
                    </button>
                </div>
            )}
        </section>
    )
}
