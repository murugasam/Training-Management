import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Select } from '../components/common/Select'
import { Input } from '../components/common/Input'
import { Button } from '../components/common/Button'
import { type Course, type PaymentRecord, type Student } from '../types'

interface FeesPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function FeesPage({ showToast }: FeesPageProps) {
  const [students, setStudents] = useState<Student[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [form, setForm] = useState({
    student: '',
    course: '',
    totalFee: '20000',
    discount: '0',
    amountPaid: '10000',
    paymentMethod: 'UPI',
  })

  const load = async () => {
    try {
      const [s, c, p] = await Promise.all([
        api.students.list(),
        api.courses.list(),
        api.payments.list(),
      ])
      setStudents(s)
      setCourses(c)
      setPayments(p)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load payments', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.student || !form.course) return
    try {
      await api.payments.create({
        student: form.student,
        course: form.course,
        totalFee: Number(form.totalFee),
        discount: Number(form.discount),
        amountPaid: Number(form.amountPaid),
        paymentMethod: form.paymentMethod,
      })
      showToast('Payment receipt generated')
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment', 'error')
    }
  }

  return (
    <ManagementPanel title="Fees & Payment Management" description="Record installments, discounts, payment methods, and generate receipts.">
      <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
        <Select
          id="pay-student"
          label="Student"
          value={form.student}
          onChange={(e) => setForm({ ...form, student: e.target.value })}
          options={students.map((s) => ({ value: s._id, label: s.name }))}
          placeholder="Select student…"
        />
        <Select
          id="pay-course"
          label="Course"
          value={form.course}
          onChange={(e) => setForm({ ...form, course: e.target.value })}
          options={courses.map((c) => ({ value: c._id, label: c.name }))}
          placeholder="Select course…"
        />
        <Input id="pay-total" label="Total Fee (₹)" type="number" value={form.totalFee} onChange={(e) => setForm({ ...form, totalFee: e.target.value })} />
        <Input id="pay-disc" label="Discount (₹)" type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
        <Input id="pay-paid" label="Amount Paid (₹)" type="number" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} />
        <Select
          id="pay-method"
          label="Method"
          value={form.paymentMethod}
          onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
          options={['UPI', 'Cash', 'Bank Transfer', 'Cheque', 'Online Portal'].map((m) => ({ value: m, label: m }))}
        />
        <Button type="submit" disabled={!form.student || !form.course}>Record Payment</Button>
      </form>

      {payments.length === 0 ? (
        <div className="empty-state">No payment transactions recorded yet.</div>
      ) : (
        <div className="record-list">
          {payments.map((p) => (
            <article className="record-row" key={p._id}>
              <div className="record-info">
                <h3>{p.receiptNo} — {typeof p.student === 'object' ? p.student.name : 'Student'}</h3>
                <p>
                  Paid ₹{p.amountPaid.toLocaleString('en-IN')} / ₹{Math.max(0, p.totalFee - p.discount).toLocaleString('en-IN')} · {p.paymentMethod}
                </p>
              </div>
              <span className="badge">{p.status}</span>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
