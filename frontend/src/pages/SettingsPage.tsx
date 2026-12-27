import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { ManagementPanel } from '../components/layout/ManagementPanel'
import { Input } from '../components/common/Input'
import { Select } from '../components/common/Select'
import { Button } from '../components/common/Button'
import { Modal } from '../components/common/Modal'
import { EditIcon, PlusIcon, TrashIcon } from '../components/common/Icons'
import { type AuthUser, type NotificationItem, type OrganizationUser } from '../types'

interface SettingsPageProps {
  user: AuthUser
  showToast: (message: string, kind?: 'success' | 'error') => void
}

const ROLE_OPTIONS = [
  { value: 'institute_admin', label: 'Admin (Institute Admin)' },
  { value: 'staff', label: 'Member (Staff)' },
  { value: 'trainer', label: 'Member (Trainer)' },
  { value: 'student', label: 'Member (Student)' },
]

function formatRoleLabel(role: string): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin'
    case 'institute_admin':
      return 'Admin'
    case 'staff':
      return 'Staff'
    case 'trainer':
      return 'Trainer'
    case 'student':
      return 'Student'
    default:
      return role
  }
}

export function SettingsPage({ user, showToast }: SettingsPageProps) {
  const isAdmin = user.role === 'institute_admin' || user.role === 'super_admin'

  const [users, setUsers] = useState<OrganizationUser[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)

  // Search & filters
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Add User modal
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'staff' })
  const [addError, setAddError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Edit User modal
  const [editTarget, setEditTarget] = useState<OrganizationUser | null>(null)
  const [editForm, setEditForm] = useState({ name: '', email: '', role: 'staff', status: 'active', password: '' })
  const [editError, setEditError] = useState('')

  // Delete confirm modal
  const [removeTarget, setRemoveTarget] = useState<OrganizationUser | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const notifs = await api.notifications.list()
      setNotifications(notifs)
      if (isAdmin) {
        setUsers(await api.auth.users())
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load settings', 'error')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, showToast])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const total = users.length
    const active = users.filter((u) => u.status === 'active').length
    const inactive = total - active
    return { total, active, inactive }
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false
      if (statusFilter && u.status !== statusFilter) return false
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [users, search, roleFilter, statusFilter])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setAddError('')
    if (!newUser.name.trim()) {
      setAddError('Full name is required.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newUser.email.trim())) {
      setAddError('Please enter a valid email address.')
      return
    }
    if (newUser.password.length < 6) {
      setAddError('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      await api.auth.createUser({
        name: newUser.name.trim(),
        email: newUser.email.trim().toLowerCase(),
        password: newUser.password,
        role: newUser.role,
      })
      showToast('User added to your organization')
      setNewUser({ name: '', email: '', password: '', role: 'staff' })
      setAddModalOpen(false)
      await load()
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  const openEditModal = (target: OrganizationUser) => {
    setEditTarget(target)
    setEditForm({
      name: target.name,
      email: target.email,
      role: target.role,
      status: target.status,
      password: '',
    })
    setEditError('')
  }

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    setEditError('')
    if (!editForm.name.trim()) {
      setEditError('Name cannot be empty.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      setEditError('Please enter a valid email address.')
      return
    }
    if (editForm.password && editForm.password.length < 6) {
      setEditError('New password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      await api.auth.updateUser(editTarget._id, {
        name: editForm.name.trim(),
        email: editForm.email.trim().toLowerCase(),
        role: editForm.role,
        status: editForm.status,
        ...(editForm.password ? { password: editForm.password } : {}),
      })
      showToast(`Updated "${editForm.name.trim()}"`)
      setEditTarget(null)
      await load()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update user')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleStatus = async (target: OrganizationUser) => {
    const nextStatus = target.status === 'active' ? 'inactive' : 'active'
    try {
      await api.auth.updateUserStatus(target._id, nextStatus)
      showToast(`${target.name} is now ${nextStatus}`)
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error')
    }
  }

  const handleRemoveUser = async () => {
    if (!removeTarget) return
    try {
      await api.auth.deleteUser(removeTarget._id)
      showToast(`Removed "${removeTarget.name}" from organization`)
      setRemoveTarget(null)
      await load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove user', 'error')
    }
  }

  return (
    <div className="dashboard-stack">
      {isAdmin && (
        <ManagementPanel
          title="Organization User Management"
          description={`Manage users and roles for ${user.organizationName}. All accounts are isolated to your organization.`}
        >
          <div className="user-stats-grid">
            <div className="stat-card" style={{ '--accent': '#1e3a8a' } as React.CSSProperties}>
              <span>Total Users</span>
              <strong>{stats.total}</strong>
            </div>
            <div className="stat-card" style={{ '--accent': '#0d9488' } as React.CSSProperties}>
              <span>Active Users</span>
              <strong>{stats.active}</strong>
            </div>
            <div className="stat-card" style={{ '--accent': '#dc2626' } as React.CSSProperties}>
              <span>Inactive Users</span>
              <strong>{stats.inactive}</strong>
            </div>
          </div>

          <div className="org-toolbar">
            <div className="org-filters">
              <input
                type="search"
                placeholder="Search by name or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search organization users"
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
              >
                <option value="">All Roles</option>
                <option value="institute_admin">Admin</option>
                <option value="staff">Staff</option>
                <option value="trainer">Trainer</option>
                <option value="student">Student</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <Button
              type="button"
              onClick={() => {
                setAddError('')
                setAddModalOpen(true)
              }}
            >
              <PlusIcon />
              Add User
            </Button>
          </div>

          {loading ? (
            <div className="empty-state loading-state">Loading organization users…</div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state">No users match your search or filter.</div>
          ) : (
            <div className="table-wrap">
              <table className="org-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isSelf = u._id === user.id || u.id === user.id
                    return (
                      <tr key={u._id}>
                        <td>
                          <strong>{u.name}</strong>
                          {isSelf && <span className="pill-id" style={{ marginLeft: 8 }}>You</span>}
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <span className="role-badge">{formatRoleLabel(u.role)}</span>
                        </td>
                        <td>
                          <span className={`status-badge ${u.status}`}>{u.status}</span>
                        </td>
                        <td>
                          {u.createdAt
                            ? new Date(u.createdAt).toLocaleDateString()
                            : '—'}
                        </td>
                        <td>
                          <div className="action-btn-group">
                            <button
                              type="button"
                              className="btn-table"
                              onClick={() => openEditModal(u)}
                              title="Edit user"
                            >
                              <EditIcon />
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-table"
                              disabled={isSelf}
                              onClick={() => void handleToggleStatus(u)}
                              title={isSelf ? 'You cannot deactivate yourself' : u.status === 'active' ? 'Deactivate user' : 'Activate user'}
                            >
                              {u.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn-table danger"
                              disabled={isSelf}
                              onClick={() => setRemoveTarget(u)}
                              title={isSelf ? 'You cannot delete yourself' : 'Remove user'}
                            >
                              <TrashIcon />
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ManagementPanel>
      )}

      <ManagementPanel
        title="Your Account"
        description="Signed-in profile and organization details."
      >
        <div className="breakdown-grid">
          <div className="breakdown-pill">
            <span>Name</span>
            <strong>{user.name}</strong>
          </div>
          <div className="breakdown-pill">
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
          <div className="breakdown-pill">
            <span>Organization</span>
            <strong>{user.organizationName}</strong>
          </div>
          <div className="breakdown-pill">
            <span>Role</span>
            <strong>{formatRoleLabel(user.role)}</strong>
          </div>
        </div>
      </ManagementPanel>

      <ManagementPanel
        title="Notifications"
        description="Recent institute activity alerts and announcements."
      >
        {notifications.length === 0 ? (
          <div className="empty-state">No notifications yet.</div>
        ) : (
          <div className="record-list">
            {notifications.map((n) => (
              <article className="record-row" key={n._id}>
                <div className="record-info">
                  <h3>
                    {n.title} <span className="badge">{n.category}</span>
                  </h3>
                  <p>{n.message}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </ManagementPanel>

      {/* Add User Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Organization User"
      >
        <form onSubmit={(e) => void handleCreateUser(e)} style={{ display: 'grid', gap: 14, marginTop: 14 }}>
          {addError && <div className="error-text" role="alert">{addError}</div>}
          <Input
            id="add-usr-name"
            label="Full Name"
            value={newUser.name}
            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            placeholder="e.g. Staff Member 1"
          />
          <Input
            id="add-usr-email"
            label="Email Address"
            type="email"
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            placeholder="staff@institute.edu"
          />
          <Input
            id="add-usr-pass"
            label="Password"
            type="password"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            placeholder="Minimum 6 characters"
          />
          <Select
            id="add-usr-role"
            label="Role"
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            options={ROLE_OPTIONS}
          />
          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        title="Edit Organization User"
      >
        <form onSubmit={(e) => void handleUpdateUser(e)} style={{ display: 'grid', gap: 14, marginTop: 14 }}>
          {editError && <div className="error-text" role="alert">{editError}</div>}
          <Input
            id="edit-usr-name"
            label="Full Name"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <Input
            id="edit-usr-email"
            label="Email Address"
            type="email"
            value={editForm.email}
            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
          />
          <Select
            id="edit-usr-role"
            label="Role"
            value={editForm.role}
            onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
            options={ROLE_OPTIONS}
          />
          <Select
            id="edit-usr-status"
            label="Account Status"
            value={editForm.status}
            onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
          <Input
            id="edit-usr-pass"
            label="Reset Password (optional)"
            type="password"
            value={editForm.password}
            onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
            placeholder="Leave blank to keep current password"
          />
          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Remove User Confirm Modal */}
      <Modal
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        title="Remove User"
      >
        <p className="mb-4">
          Are you sure you want to remove <strong>{removeTarget?.name}</strong> ({removeTarget?.email}) from{' '}
          <strong>{user.organizationName}</strong>?
        </p>
        <div className="modal-actions">
          <Button type="button" variant="ghost" onClick={() => setRemoveTarget(null)}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={() => void handleRemoveUser()}>
            <TrashIcon />
            Remove User
          </Button>
        </div>
      </Modal>
    </div>
  )
}
