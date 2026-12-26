import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Select } from '../components/common/Select'
import { Input } from '../components/common/Input'
import { Button } from '../components/common/Button'
import { type Certificate, type Course, type Student } from '../types'

interface CertificatesPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function CertificatesPage({ showToast }: CertificatesPageProps) {
  const [certs, setCerts] = useState<Certificate[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [studentId, setStudentId] = useState('')
  const [courseId, setCourseId] = useState('')
  const [verifyCode, setVerifyCode] = useState('')
  const [verifyResult, setVerifyResult] = useState<string>('')

  const load = async () => {
    try {
      const [ce, s, co] = await Promise.all([api.certificates.list(), api.students.list(), api.courses.list()])
      setCerts(ce)
      setStudents(s)
      setCourses(co)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load certificates', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!studentId || !courseId) return
    try {
      await api.certificates.issue({ student: studentId, course: courseId })
      showToast('Certificate issued!')
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue certificate', 'error')
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!verifyCode.trim()) return
    try {
      const res = await api.certificates.verify(verifyCode.trim())
      setVerifyResult(res.valid ? `Valid: ${res.studentName} — ${res.courseName} (${res.instituteName})` : 'Invalid certificate.')
    } catch {
      setVerifyResult('Certificate not found.')
    }
  }

  return (
    <ManagementPanel title="Certificates & Verification" description="Issue verifiable course completion certificates and print PDFs.">
      <form className="form-grid" onSubmit={(e) => void handleIssue(e)}>
        <Select id="cert-stu" label="Student" value={studentId} onChange={(e) => setStudentId(e.target.value)} options={students.map((s) => ({ value: s._id, label: s.name }))} placeholder="Select student…" />
        <Select id="cert-crs" label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={courses.map((c) => ({ value: c._id, label: c.name }))} placeholder="Select course…" />
        <Button type="submit" disabled={!studentId || !courseId}>Issue Certificate</Button>
      </form>

      <form className="toolbar-row" onSubmit={(e) => void handleVerify(e)}>
        <Input id="cert-verify" label="Verify Certificate No." value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} placeholder="CERT-XXXXXXXX" />
        <Button type="submit" variant="secondary">Verify</Button>
        {verifyResult && <span className="muted-text">{verifyResult}</span>}
      </form>

      {certs.length === 0 ? (
        <div className="empty-state">No certificates issued yet.</div>
      ) : (
        <div className="record-list">
          {certs.map((c) => (
            <article className="record-row" key={c._id}>
              <div className="record-info">
                <h3>{c.certificateNo}</h3>
                <p>
                  {typeof c.student === 'object' ? c.student.name : 'Student'} —{' '}
                  {typeof c.course === 'object' ? c.course.name : 'Course'}
                </p>
              </div>
              <Button variant="ghost" onClick={() => window.print()}>Print / PDF</Button>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
