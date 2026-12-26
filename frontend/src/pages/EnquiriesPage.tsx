import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { type Batch, type Course, type Enquiry } from '../types'

interface EnquiriesPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function EnquiriesPage({ showToast }: EnquiriesPageProps) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [form, setForm] = useState({ name: '', email: '', phone: '', interestedCourse: '', source: 'Website', notes: '' })

  const load = async () => {
    try {
      const [e, c, b] = await Promise.all([api.enquiries.list(), api.courses.list(), api.batches.list()])
      setEnquiries(e)
      setCourses(c)
      setBatches(b)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load enquiries', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.phone.trim()) return
    try {
      await api.enquiries.create(form)
      showToast('Enquiry recorded')
      setForm({ name: '', email: '', phone: '', interestedCourse: '', source: 'Website', notes: '' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record enquiry', 'error')
    }
  }

  const handleConvert = async (enq: Enquiry) => {
    const courseId =
      enq.interestedCourse && typeof enq.interestedCourse === 'object'
        ? enq.interestedCourse._id
        : courses[0]?._id
    const batch = batches.find((b) => {
      const cId = b.course && typeof b.course === 'object' ? b.course._id : b.course
      return cId === courseId
    })
    if (!courseId || !batch) {
      showToast('Create a course and matching batch first to convert this enquiry.', 'error')
      return
    }
    try {
      await api.enquiries.convert(enq._id, { course: courseId, batch: batch._id })
      showToast(`${enq.name} converted to Student!`)
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Conversion failed', 'error')
    }
  }

  return (
    <ManagementPanel title="Enquiry & Admission Management" description="Track leads, follow-ups, and convert enquiries into student registrations.">
      <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
        <Input id="enq-name" label="Lead name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
        <Input id="enq-phone" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" />
        <Input id="enq-email" label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="lead@example.com" />
        <Select
          id="enq-course"
          label="Interested Course"
          value={form.interestedCourse}
          onChange={(e) => setForm({ ...form, interestedCourse: e.target.value })}
          options={courses.map((c) => ({ value: c._id, label: c.name }))}
          placeholder="Select course…"
        />
        <Button type="submit" disabled={!form.name.trim() || !form.phone.trim()}>Add Enquiry</Button>
      </form>

      {enquiries.length === 0 ? (
        <div className="empty-state">No enquiries recorded yet.</div>
      ) : (
        <div className="record-list">
          {enquiries.map((enq) => (
            <article className="record-row" key={enq._id}>
              <div className="record-info">
                <h3>{enq.name} <span className="badge">{enq.status}</span></h3>
                <p>{enq.phone} · {enq.source} {enq.email ? `· ${enq.email}` : ''}</p>
              </div>
              <div className="record-actions">
                {enq.status !== 'Converted' && (
                  <Button variant="secondary" onClick={() => void handleConvert(enq)}>
                    Convert to Student
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
