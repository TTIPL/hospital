import { useEffect, useState } from 'react'
import { CalendarDays, Plus, Stethoscope } from 'lucide-react'
import { getDashboard } from './api.js'

export default function DashboardPage({ query, userName, userRole, onAddAppointment, onError }) {
  const [dashboard, setDashboard] = useState({ totalAppointmentsToday: 0, appointmentsByDoctor: [] })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    getDashboard()
      .then((overview) => {
        if (active) setDashboard(overview)
      })
      .catch(() => { if (active) onError() })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [onError])

  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const doctorRows = (dashboard.appointmentsByDoctor || []).filter((doctor) =>
    `${doctor.doctor} ${doctor.specialty}`.toLowerCase().includes(query))

  return <>
    <section className="welcome-row">
      <div>
        <div className="eyebrow"><span className="eyebrow-dot" />{todayLabel}</div>
        <h1>{userRole === 'Doctor' ? 'Your appointments today' : `${greeting}, ${userName || 'there'}`}</h1>
        <p>{userRole === 'Doctor' ? 'Your appointment count for today.' : 'Today’s appointment totals across your doctors.'}</p>
      </div>
      {userRole !== 'Doctor' && <button className="button button-primary" onClick={onAddAppointment}><Plus size={17} /> New appointment</button>}
    </section>

    <section className="dashboard-overview" aria-label="Today's appointment overview">
      <article className="panel today-count-card">
        <div className="today-count-icon"><CalendarDays size={20} /></div>
        <div className="today-count-copy">
          <span>{userRole === 'Doctor' ? 'Your appointments today' : 'Total appointments today'}</span>
          <strong aria-live="polite">{loading ? '—' : dashboard.totalAppointmentsToday.toLocaleString()}</strong>
          <small>Cancelled appointments excluded</small>
        </div>
      </article>

      <article className="panel doctor-count-panel">
        <div className="panel-heading">
          <div><h2>{userRole === 'Doctor' ? 'Your daily count' : 'Appointments by doctor'}</h2><p>Appointment count for today</p></div>
          <Stethoscope size={18} className="doctor-count-heading-icon" />
        </div>
        {loading
          ? <div className="dashboard-empty-state">Loading today’s appointments...</div>
          : doctorRows.length > 0
            ? <div className="doctor-appointment-list">
              {doctorRows.map((doctor) => <div className="doctor-appointment-row" key={doctor.id}>
                <div className="doctor-appointment-info">
                  <strong>{doctor.doctor}</strong>
                  {doctor.specialty && <span>{doctor.specialty}</span>}
                </div>
                <span className="doctor-appointment-count">{doctor.count}</span>
              </div>)}
            </div>
            : <div className="dashboard-empty-state">{query ? 'No doctors match your search.' : 'No doctors are available yet.'}</div>}
      </article>
    </section>
  </>
}
