import { useEffect, useState } from 'react'
import { apiFetch } from './api.ts'

export interface EventResponse {
    id: string
    where: string
    when: string
    scenario: string
}

async function fetchEvents(): Promise<EventResponse[]> {
    const res = await apiFetch('/events/all')
    if (!res.ok) throw new Error(`Failed to fetch events: ${res.status}`)
    return res.json()
}

export function Events() {
    const [events, setEvents] = useState<EventResponse[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    async function load() {
        setError(null)
        try {
            setEvents(await fetchEvents())
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load events')
        }
    }

    useEffect(() => {
        void load()
    }, [])

    const sorted = events ? [...events].sort((a, b) => b.when.localeCompare(a.when)) : null

    return (
        <section id="events">
            <header className="alarms-header">
                <h1>Events</h1>
                <div className="header-actions">
                    <button onClick={() => void load()}>Refresh</button>
                </div>
            </header>

            {error && <p className="error">{error}</p>}
            {!error && !sorted && <p>Loading events...</p>}
            {!error && sorted?.length === 0 && <p className="empty">No events found.</p>}
            {!error && sorted && sorted.length > 0 && (
                <table className="alarms-table">
                    <thead>
                        <tr>
                            <th>Where</th>
                            <th>When</th>
                            <th>Scenario</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sorted.map((event) => (
                            <tr key={event.id}>
                                <td>{event.where}</td>
                                <td>{new Date(event.when).toLocaleString()}</td>
                                <td>{event.scenario}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    )
}
