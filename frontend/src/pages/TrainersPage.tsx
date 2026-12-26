import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Button } from '../components/common/Button'
import { type Trainer } from '../types'

interface TrainersPageProps {
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function TrainersPage({ showToast }: TrainersPageProps) {
  const [items, setItems] = useState<Trainer[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', email: '', phone: '', skills: '', availability: 'Full-Time' })

  const load = async () => {
    setLoading(true)
    try {
      setItems(await api.trainers.list())
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load trainers', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    try {
      await api.trainers.create(form)
      showToast('Trainer added')
      setForm({ name: '', email: '', phone: '', skills: '', availability: 'Full-Time' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add trainer', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.trainers.remove(id)
      showToast('Trainer removed')
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove trainer', 'error')
    }
  }

  return (
    <ManagementPanel title="Trainer Management" description="Manage instructor profiles, skills, availability, and batch assignments.">
      <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
        <Input id="tr-name" label="Trainer name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Meera Nair" />
        <Input id="tr-email" label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="meera@institute.edu" />
        <Input id="tr-phone" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 00000" />
        <Input id="tr-skills" label="Skills (comma separated)" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, Node.js, MongoDB" />
        <Button type="submit" disabled={!form.name.trim()}>Add Trainer</Button>
      </form>

      {loading ? (
        <div className="empty-state">Loading trainers…</div>
      ) : items.length === 0 ? (
        <div className="empty-state">No trainers added yet.</div>
      ) : (
        <div className="record-list">
          {items.map((t) => (
            <article className="record-row" key={t._id}>
              <div className="record-info">
                <h3>{t.name} <span className="badge">{t.availability || 'Full-Time'}</span></h3>
                <p>
                  {(t.skills || []).join(', ') || 'No skills listed'}
                  {t.email ? ` · ${t.email}` : ''}
                  {t.assignedBatches?.length ? ` · ${t.assignedBatches.length} batch(es)` : ''}
                </p>
              </div>
              <Button variant="danger" onClick={() => void handleDelete(t._id)}>Delete</Button>
            </article>
          ))}
        </div>
      )}
    </ManagementPanel>
  )
}
