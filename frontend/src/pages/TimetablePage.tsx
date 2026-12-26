import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { type Batch, type Course, type ScheduleItem, type Trainer } from '../types'

interface TimetablePageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function TimetablePage({ showToast }: TimetablePageProps) {
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [form, setForm] = useState({
    title: '',
    course: '',
    batch: '',
    trainer: '',
    dateKey: new Date().toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '12:00',
    room: 'Room 101',
  })

  const load = async () => {
    try {
      const [s, c, b, t] = await Promise.all([
        api.schedules.list(),
        api.courses.list(),
        api.batches.list(),
        api.trainers.list(),
      ])
      setItems(s)
      setCourses(c)
      setBatches(b)
      setTrainers(t)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load timetable', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.course || !form.batch) return
    try {
      await api.schedules.create(form)
      showToast('Class scheduled')
      setForm({ ...form, title: '' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Scheduling conflict or error', 'error')
    }
  }

  return (
    <ManagementPanel title="Timetable & Class Scheduling" description="Schedule classes and automatically detect trainer or batch conflicts.">
      <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
        <Input id="sch-title" label="Session topic" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. React Hooks Workshop" />
        <Select id="sch-course" label="Course" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} options={courses.map((c) => ({ value: c._id, label: c.name }))} placeholder="Select course…" />
        <Select id="sch-batch" label="Batch" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} options={batches.map((b) => ({ value: b._id, label: b.name }))} placeholder="Select batch…" />
        <Select id="sch-trainer" label="Trainer" value={form.trainer} onChange={(e) => setForm({ ...form, trainer: e.target.value })} options={trainers.map((t) => ({ value: t._id, label: t.name }))} placeholder="Optional trainer…" />
        <Input id="sch-date" label="Date" type="date" value={form.dateKey} onChange={(e) => setForm({ ...form, dateKey: e.target.value })} />
        <Input id="sch-start" label="Start" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
        <Input id="sch-end" label="End" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
        <Button type="submit" disabled={!form.title || !form.course || !form.batch}>Schedule Class</Button>
      </form>

      {items.length === 0 ? (
        <div className="empty-state">No classes scheduled yet.</div>
      ) : (
        <div className="record-list">
          {items.map((item) => (
            <article className="record-row" key={item._id}>
              <div className="record-info">
                <h3>{item.title} <span className="badge">{item.status}</span></h3>
                <p>
                  {item.dateKey} · {item.startTime}–{item.endTime} · {item.room || 'Room 101'}
                  {typeof item.batch === 'object' ? ` · ${item.batch.name}` : ''}
                </p>
              </div>
              {item.status === 'Upcoming' && (
                <Button
                  variant="secondary"
                  onClick={() => void api.schedules.updateStatus(item._id, 'Completed').then(load)}
                >
                  Mark Completed
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
