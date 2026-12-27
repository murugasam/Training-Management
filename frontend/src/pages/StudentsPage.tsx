import { useState, useMemo } from 'react'
import { useCourses } from '../hooks/useCourses'
import { useBatches } from '../hooks/useBatches'
import { useStudents } from '../hooks/useStudents'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { Modal } from '../components/common/Modal'
import { PlusIcon, TrashIcon } from '../components/common/Icons'
import {
  type Student,
  type Batch,
  type Course,
  type DeleteTarget,
  type AttendanceRecord,
  type PaymentRecord,
} from '../types'

interface StudentsPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
  setDeleteTarget: (target: DeleteTarget | null) => void
}

function safeFormatDate(val?: string | null): string {
  if (!val) return 'Not set'
  const date = new Date(val)
  if (Number.isNaN(date.getTime())) return 'Not set'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function StudentsPage({ showToast, setDeleteTarget }: StudentsPageProps) {
  const [studentForm, setStudentForm] = useState({
    name: '',
    email: '',
    phone: '',
    courseId: '',
    batchId: '',
    status: 'Active',
    notes: '',
  })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [profile, setProfile] = useState<{
    student: Student
    attendance: AttendanceRecord[]
    payments: PaymentRecord[]
  } | null>(null)

  const { items: courses } = useCourses()
  const { items: batches } = useBatches()
  const { items: students, loading, saving, createItem, loadData } = useStudents(
    showToast,
    (message) => showToast(message, 'error')
  )

  const safeCourses = Array.isArray(courses) ? courses : []
  const safeBatches = Array.isArray(batches) ? batches : []
  const safeStudents = Array.isArray(students) ? students : []

  const getCourseFromBatch = (b: Batch): Course | null =>
    b && b.course && typeof b.course === 'object' ? b.course : null

  const getCourseFromStudent = (s: Student): Course | null =>
    s && s.course && typeof s.course === 'object' ? s.course : null

  const getBatchFromStudent = (s: Student): Batch | null =>
    s && s.batch && typeof s.batch === 'object' ? s.batch : null

  const batchesForCourse = useMemo(
    () =>
      safeBatches.filter((b) => {
        const c = getCourseFromBatch(b)
        return c ? c._id === studentForm.courseId : b.course === studentForm.courseId
      }),
    [safeBatches, studentForm.courseId]
  )

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return safeStudents.filter((s) => {
      if (statusFilter && (s.status || 'Active') !== statusFilter) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.studentId || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
      )
    })
  }, [safeStudents, search, statusFilter])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { name, email, phone, courseId, batchId, status, notes } = studentForm
    if (!name.trim() || !courseId || !batchId) return

    const selectedBatch = safeBatches.find((b) => b._id === batchId)
    if (selectedBatch) {
      const bCourse = getCourseFromBatch(selectedBatch)
      const bCourseId = bCourse ? bCourse._id : (selectedBatch.course as string)
      if (bCourseId !== courseId) {
        showToast('Selected batch does not belong to chosen course.', 'error')
        return
      }
    }

    await createItem({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      course: courseId,
      batch: batchId,
      status,
      notes: notes.trim(),
    })
    setStudentForm({
      name: '',
      email: '',
      phone: '',
      courseId: '',
      batchId: '',
      status: 'Active',
      notes: '',
    })
  }

  const handleOpenProfile = async (studentId: string) => {
    try {
      const detail = await api.students.detail(studentId)
      setProfile(detail)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load profile', 'error')
    }
  }

  const handleStatusChange = async (student: Student, nextStatus: string) => {
    try {
      await api.students.update(student._id, { status: nextStatus })
      showToast(`Updated ${student.name} to ${nextStatus}`)
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error')
    }
  }

  return (
    <ManagementPanel
      title="Student Management"
      description="Enroll, search, filter, and manage student profiles, attendance, and fee status."
    >
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        <Input
          id="student-name"
          label="Student name"
          value={studentForm.name}
          onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
          placeholder="e.g. Arun Kumar"
          autoComplete="off"
        />
        <Input
          id="student-email"
          label="Email"
          type="email"
          value={studentForm.email}
          onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
          placeholder="student@example.com"
        />
        <Input
          id="student-phone"
          label="Phone"
          value={studentForm.phone}
          onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
          placeholder="+91 98765 43210"
        />
        <Select
          id="student-course"
          label="Course"
          value={studentForm.courseId}
          onChange={(e) =>
            setStudentForm({ ...studentForm, courseId: e.target.value, batchId: '' })
          }
          options={safeCourses.map((c) => ({ value: c._id, label: c.name }))}
          placeholder="Select course…"
        />
        <Select
          id="student-batch"
          label="Batch"
          value={studentForm.batchId}
          onChange={(e) => setStudentForm({ ...studentForm, batchId: e.target.value })}
          options={batchesForCourse.map((b) => ({
            value: b._id,
            label: `${b.name} (${safeFormatDate(b.starttime)} → ${safeFormatDate(b.endtime)})`,
          }))}
          placeholder={
            studentForm.courseId && batchesForCourse.length === 0
              ? 'No batches for this course'
              : 'Select batch…'
          }
          disabled={!studentForm.courseId || batchesForCourse.length === 0}
        />
        <Button
          type="submit"
          disabled={
            saving === 'create' ||
            !studentForm.name.trim() ||
            !studentForm.courseId ||
            !studentForm.batchId
          }
        >
          <PlusIcon />
          {saving === 'create' ? 'Enrolling…' : 'Enroll Student'}
        </Button>
      </form>

      <div className="toolbar-row">
        <input
          className="toolbar-input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, ID, email, or phone…"
        />
        <select
          className="toolbar-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="Completed">Completed</option>
          <option value="Dropped">Dropped</option>
        </select>
        <button
          type="button"
          className="btn-export"
          onClick={() => {
            api.students.exportCsv().catch((err) => {
              showToast(err instanceof Error ? err.message : 'Failed to export CSV', 'error')
            })
          }}
        >
          Export CSV
        </button>
      </div>

      {loading ? (
        <div className="empty-state loading-state">Loading students…</div>
      ) : filteredStudents.length === 0 ? (
        <div className="empty-state">
          {safeStudents.length === 0
            ? 'No students yet. Enroll your first student above.'
            : 'No students match your search or filter.'}
        </div>
      ) : (
        <div className="record-list">
          {filteredStudents.map((s) => {
            const c = getCourseFromStudent(s)
            const b = getBatchFromStudent(s)
            return (
              <article className="record-row" key={s._id}>
                <div className="record-info">
                  <h3>
                    {s.name}{' '}
                    {s.studentId && <span className="pill-id">{s.studentId}</span>}
                  </h3>
                  <p>
                    {c ? c.name : 'Course unknown'} · {b ? b.name : 'Batch unknown'}
                    {s.email ? ` · ${s.email}` : ''}
                    {s.phone ? ` · ${s.phone}` : ''}
                  </p>
                </div>
                <div className="record-actions">
                  <select
                    aria-label={`Status for ${s.name}`}
                    className="status-select"
                    value={s.status || 'Active'}
                    onChange={(e) => void handleStatusChange(s, e.target.value)}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Completed">Completed</option>
                    <option value="Dropped">Dropped</option>
                  </select>
                  <Button variant="ghost" onClick={() => void handleOpenProfile(s._id)}>
                    Profile
                  </Button>
                  <Button
                    variant="danger"
                    className="icon-button"
                    onClick={() =>
                      setDeleteTarget({ type: 'student', id: s._id, label: s.name })
                    }
                    disabled={saving === `del-${s._id}`}
                  >
                    <TrashIcon />
                    <span>Delete</span>
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={!!profile}
        onClose={() => setProfile(null)}
        title={profile ? `${profile.student.name} — Profile` : 'Student Profile'}
      >
        {profile && (
          <div className="profile-modal">
            <p><strong>ID:</strong> {profile.student.studentId || profile.student._id}</p>
            <p><strong>Status:</strong> {profile.student.status || 'Active'}</p>
            <p><strong>Email:</strong> {profile.student.email || 'Not provided'}</p>
            <p><strong>Phone:</strong> {profile.student.phone || 'Not provided'}</p>
            <p><strong>Attendance Records:</strong> {profile.attendance.length}</p>
            <p><strong>Payment Records:</strong> {profile.payments.length}</p>
          </div>
        )}
      </Modal>
    </ManagementPanel>
  )
}
