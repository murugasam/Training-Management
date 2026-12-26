import { useEffect, useState } from 'react'
import { api } from '../api'
import { type DashboardSummary, type TabKey } from '../types'

interface DashboardPageProps {
  onNavigate: (tab: TabKey) => void
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function DashboardPage({ onNavigate, showToast }: DashboardPageProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const data = await api.dashboard.summary()
      setSummary(data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (loading && !summary) {
    return <div className="empty-state loading-state">Loading dashboard metrics…</div>
  }

  const m = summary?.metrics || {
    totalStudents: 0,
    activeStudents: 0,
    totalCourses: 0,
    activeBatches: 0,
    totalTrainers: 0,
    todayAttendance: { marked: 0, present: 0, percentage: 0 },
    pendingFees: 0,
    monthlyRevenue: 0,
  }

  const cards = [
    { label: 'Total Students', value: m.totalStudents, tab: 'students' as TabKey },
    { label: 'Active Students', value: m.activeStudents, tab: 'students' as TabKey },
    { label: 'Total Courses', value: m.totalCourses, tab: 'courses' as TabKey },
    { label: 'Active Batches', value: m.activeBatches, tab: 'batches' as TabKey },
    { label: 'Total Trainers', value: m.totalTrainers, tab: 'trainers' as TabKey },
    { label: "Today's Attendance", value: `${m.todayAttendance.percentage}%`, tab: 'attendance' as TabKey },
    { label: 'Pending Fees', value: `₹${m.pendingFees.toLocaleString('en-IN')}`, tab: 'payments' as TabKey },
    { label: 'Monthly Revenue', value: `₹${m.monthlyRevenue.toLocaleString('en-IN')}`, tab: 'payments' as TabKey },
  ]

  const maxRev = Math.max(1, ...(summary?.revenueChart || []).map((r) => r.amount))

  return (
    <div className="dashboard-stack">
      <div className="quick-actions-bar">
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('students')}>
          + Register Student
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('attendance')}>
          Mark Attendance
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onNavigate('payments')}>
          Record Payment
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onNavigate('enquiries')}>
          New Enquiry
        </button>
      </div>

      <div className="kpi-grid">
        {cards.map((c) => (
          <button
            type="button"
            key={c.label}
            className="stat-card kpi-btn"
            onClick={() => onNavigate(c.tab)}
          >
            <span>{c.label}</span>
            <strong>{c.value}</strong>
          </button>
        ))}
      </div>

      <div className="dashboard-two-col">
        <section className="panel-card">
          <h3>Revenue Trend (Recent Months)</h3>
          {!summary?.revenueChart.length ? (
            <p className="muted-text">No payment transactions recorded yet.</p>
          ) : (
            <div className="bar-chart">
              {summary.revenueChart.map((r) => (
                <div key={r.month} className="bar-row">
                  <span className="bar-label">{r.month}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${Math.round((r.amount / maxRev) * 100)}%` }}
                    />
                  </div>
                  <span className="bar-val">₹{r.amount.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card">
          <h3>Today&apos;s Attendance Breakdown</h3>
          <div className="breakdown-grid">
            {Object.entries(summary?.attendanceBreakdown || {}).map(([k, v]) => (
              <div key={k} className="breakdown-pill">
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="dashboard-two-col">
        <section className="panel-card">
          <h3>Recent Student Registrations</h3>
          {!summary?.recentStudents.length ? (
            <p className="muted-text">No students registered yet.</p>
          ) : (
            <ul className="compact-list">
              {summary.recentStudents.map((s) => (
                <li key={s._id}>
                  <strong>{s.name}</strong>
                  <span>
                    {s.course && typeof s.course === 'object' ? s.course.name : 'Course'} ·{' '}
                    {s.status || 'Active'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel-card">
          <h3>Upcoming &amp; Active Batches</h3>
          {!summary?.upcomingBatches.length ? (
            <p className="muted-text">No upcoming batches scheduled.</p>
          ) : (
            <ul className="compact-list">
              {summary.upcomingBatches.map((b) => (
                <li key={b._id}>
                  <strong>{b.name}</strong>
                  <span>
                    {b.course && typeof b.course === 'object' ? b.course.name : 'Course'} ·{' '}
                    {b.status || 'Active'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
