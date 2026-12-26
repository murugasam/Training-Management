import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { type Batch, type Course, type Exam, type Student } from '../types'

interface ExamsPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function ExamsPage({ showToast }: ExamsPageProps) {
  const [exams, setExams] = useState<Exam[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [form, setForm] = useState({ title: '', course: '', batch: '', examDate: new Date().toISOString().slice(0, 10), maxMarks: '100' })
  const [markForm, setMarkForm] = useState({ examId: '', student: '', marks: '' })

  const load = async () => {
    try {
      const [e, c, b, s] = await Promise.all([api.exams.list(), api.courses.list(), api.batches.list(), api.students.list()])
      setExams(e)
      setCourses(c)
      setBatches(b)
      setStudents(s)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load exams', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.course || !form.batch) return
    try {
      await api.exams.create({ ...form, maxMarks: Number(form.maxMarks) || 100 })
      showToast('Exam created')
      setForm({ ...form, title: '' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create exam', 'error')
    }
  }

  const handleRecordMark = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!markForm.examId || !markForm.student) return
    try {
      await api.exams.recordResult(markForm.examId, { student: markForm.student, marks: Number(markForm.marks) })
      showToast('Marks & grade saved')
      setMarkForm({ ...markForm, marks: '' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save marks', 'error')
    }
  }

  return (
    <ManagementPanel title="Examinations & Performance" description="Create exams, record student marks, and calculate grades automatically.">
      <form className="form-grid" onSubmit={(e) => void handleCreate(e)}>
        <Input id="ex-title" label="Exam title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Module 1 Assessment" />
        <Select id="ex-course" label="Course" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} options={courses.map((c) => ({ value: c._id, label: c.name }))} placeholder="Select course…" />
        <Select id="ex-batch" label="Batch" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} options={batches.map((b) => ({ value: b._id, label: b.name }))} placeholder="Select batch…" />
        <Input id="ex-date" label="Exam date" type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
        <Input id="ex-max" label="Max marks" type="number" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
        <Button type="submit" disabled={!form.title || !form.course || !form.batch}>Create Exam</Button>
      </form>

      {exams.length > 0 && (
        <form className="form-grid" onSubmit={(e) => void handleRecordMark(e)}>
          <Select id="mk-exam" label="Select Exam" value={markForm.examId} onChange={(e) => setMarkForm({ ...markForm, examId: e.target.value })} options={exams.map((ex) => ({ value: ex._id, label: ex.title }))} placeholder="Choose exam…" />
          <Select id="mk-student" label="Student" value={markForm.student} onChange={(e) => setMarkForm({ ...markForm, student: e.target.value })} options={students.map((s) => ({ value: s._id, label: s.name }))} placeholder="Choose student…" />
          <Input id="mk-val" label="Marks" type="number" value={markForm.marks} onChange={(e) => setMarkForm({ ...markForm, marks: e.target.value })} placeholder="e.g. 88" />
          <Button type="submit" disabled={!markForm.examId || !markForm.student || !markForm.marks}>Record Marks</Button>
        </form>
      )}

      {exams.length === 0 ? (
        <div className="empty-state">No examinations created yet.</div>
      ) : (
        <div className="record-list">
          {exams.map((ex) => (
            <article className="record-row" key={ex._id}>
              <div className="record-info">
                <h3>{ex.title} <span className="badge">Max: {ex.maxMarks}</span></h3>
                <p>
                  {typeof ex.course === 'object' ? ex.course.name : 'Course'} · {ex.results.length} graded
                  {ex.results.length > 0 ? ` (${ex.results.map((r) => `${typeof r.student === 'object' ? r.student.name : 'Student'}: ${r.marks} [${r.grade}]`).join(', ')})` : ''}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
