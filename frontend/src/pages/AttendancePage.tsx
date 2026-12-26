import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Select } from '../components/common/Select'
import { Input } from '../components/common/Input'
import { Button } from '../components/common/Button'
import { type AttendanceRecord, type Batch, type Student } from '../types'

interface AttendancePageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function AttendancePage({ showToast }: AttendancePageProps) {
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [batchId, setBatchId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [dateKey, setDateKey] = useState(() => new Date().toISOString().slice(0, 10))
  const [status, setStatus] = useState('Present')

  const load = async () => {
    try {
      const [b, s, a] = await Promise.all([
        api.batches.list(),
        api.students.list(),
        api.attendance.list(),
      ])
      setBatches(b)
      setStudents(s)
      setRecords(a)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const batchStudents = students.filter((s) => {
    const b = s.batch && typeof s.batch === 'object' ? s.batch._id : s.batch
    return !batchId || b === batchId
  })

  const handleMark = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!batchId || !studentId || !dateKey) return
    try {
      await api.attendance.mark({ batch: batchId, student: studentId, dateKey, status })
      showToast('Attendance recorded')
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to mark attendance', 'error')
    }
  }

  return (
    <ManagementPanel title="Attendance Management" description="Mark daily batch-wise attendance with duplicate prevention.">
      <form className="form-grid" onSubmit={(e) => void handleMark(e)}>
        <Select
          id="att-batch"
          label="Batch"
          value={batchId}
          onChange={(e) => { setBatchId(e.target.value); setStudentId('') }}
          options={batches.map((b) => ({ value: b._id, label: b.name }))}
          placeholder="Select batch…"
        />
        <Select
          id="att-student"
          label="Student"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          options={batchStudents.map((s) => ({ value: s._id, label: s.name }))}
          placeholder="Select student…"
        />
        <Input id="att-date" label="Date" type="date" value={dateKey} onChange={(e) => setDateKey(e.target.value)} />
        <Select
          id="att-status"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={['Present', 'Absent', 'Late', 'Leave'].map((v) => ({ value: v, label: v }))}
        />
        <Button type="submit" disabled={!batchId || !studentId}>Mark Attendance</Button>
      </form>

      {records.length === 0 ? (
        <div className="empty-state">No attendance records yet.</div>
      ) : (
        <div className="record-list">
          {records.map((r) => (
            <article className="record-row" key={r._id}>
              <div className="record-info">
                <h3>{typeof r.student === 'object' ? r.student.name : 'Student'}</h3>
                <p>{typeof r.batch === 'object' ? r.batch.name : 'Batch'} · {r.dateKey}</p>
              </div>
              <span className="badge">{r.status}</span>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
