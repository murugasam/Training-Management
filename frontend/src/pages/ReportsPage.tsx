import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Button } from '../components/common/Button'

interface ReportsPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function ReportsPage({ showToast }: ReportsPageProps) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [data, setData] = useState<{
    studentRegistrations: number
    enrollmentsByCourse: Array<{ course: string; students: number }>
    attendanceRate: number
    totalAttendanceRecords: number
    totalCollected: number
    totalOutstanding: number
    activeTrainers: number
  } | null>(null)

  const load = async () => {
    try {
      setData(await api.reports.overview(from || undefined, to || undefined))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load reports', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  return (
    <ManagementPanel title="Reports & Analytics" description="Real-time institute reports with date-range filtering and print/CSV export.">
      <div className="toolbar-row">
        <Input id="rep-from" label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input id="rep-to" label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button onClick={() => void load()}>Apply Filter</Button>
        <Button variant="secondary" onClick={() => window.print()}>Print / Save PDF</Button>
      </div>

      {data && (
        <div className="kpi-grid">
          <div className="stat-card"><span>Registrations</span><strong>{data.studentRegistrations}</strong></div>
          <div className="stat-card"><span>Attendance Rate</span><strong>{data.attendanceRate}%</strong></div>
          <div className="stat-card"><span>Fee Collected</span><strong>₹{data.totalCollected.toLocaleString('en-IN')}</strong></div>
          <div className="stat-card"><span>Outstanding Fees</span><strong>₹{data.totalOutstanding.toLocaleString('en-IN')}</strong></div>
        </div>
      )}

      {data && data.enrollmentsByCourse.length > 0 && (
        <div className="panel-card">
          <h3>Course Enrollment Breakdown</h3>
          <ul className="compact-list">
            {data.enrollmentsByCourse.map((row) => (
              <li key={row.course}>
                <strong>{row.course}</strong>
                <span>{row.students} student(s)</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ManagementPanel>
  )
}
