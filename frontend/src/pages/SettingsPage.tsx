import { useEffect, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { type AuthUser, type NotificationItem } from '../types'

interface SettingsPageProps {
  user: AuthUser
  showToast: (message: string, kind?: 'success' | 'error') => void
}

export function SettingsPage({ user, showToast }: SettingsPageProps) {
  const [users, setUsers] = useState<Array<{ _id: string; name: string; email: string; role: string; status: string }>>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'staff' })

  const load = async () => {
    try {
      const notifs = await api.notifications.list()
      setNotifications(notifs)
      if (user.role === 'institute_admin' || user.role === 'super_admin') {
        setUsers(await api.auth.users())
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load settings', 'error')
    }
  }

  useEffect(() => { void load() }, [])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.auth.createUser(newUser)
      showToast('Team member created')
      setNewUser({ name: '', email: '', password: '', role: 'staff' })
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create user', 'error')
    }
  }

  return (
    <div className="dashboard-stack">
      {(user.role === 'institute_admin' || user.role === 'super_admin') && (
        <ManagementPanel title="Institute Team & Roles" description="Add Staff, Trainers, or Student accounts inside your isolated organization.">
          <form className="form-grid" onSubmit={(e) => void handleCreateUser(e)}>
            <Input id="usr-name" label="Name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} placeholder="Full name" />
            <Input id="usr-email" label="Email" type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="member@institute.edu" />
            <Input id="usr-pass" label="Temporary Password" type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Min 6 chars" />
            <Select
              id="usr-role"
              label="Role"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              options={[
                { value: 'institute_admin', label: 'Institute Admin' },
                { value: 'staff', label: 'Staff' },
                { value: 'trainer', label: 'Trainer' },
                { value: 'student', label: 'Student' },
              ]}
            />
            <Button type="submit" disabled={!newUser.name || !newUser.email || newUser.password.length < 6}>
              Add Team Account
            </Button>
          </form>

          <div className="record-list">
            {users.map((u) => (
              <article className="record-row" key={u._id}>
                <div className="record-info">
                  <h3>{u.name} <span className="badge">{u.role}</span></h3>
                  <p>{u.email}</p>
                </div>
              </article>
            ))}
          </div>
        </ManagementPanel>
      )}

      <ManagementPanel title="Notifications" description="Recent institute activity alerts and announcements.">
        {notifications.length === 0 ? (
          <div className="empty-state">No notifications yet.</div>
        ) : (
          <div className="record-list">
            {notifications.map((n) => (
              <article className="record-row" key={n._id}>
                <div className="record-info">
                  <h3>{n.title} <span className="badge">{n.category}</span></h3>
                  <p>{n.message}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </ManagementPanel>
    </div>
  )
}
