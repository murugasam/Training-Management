import { useEffect, useState } from 'react'
import './App.css'
import { useToast } from './hooks/useToast'
import { useAuth } from './hooks/useAuth'
import { api } from './api'
import { ToastContainer } from './components/common/Toast'
import { Modal } from './components/common/Modal'
import { Button } from './components/common/Button'
import { ErrorBoundary } from './components/common/ErrorBoundary'
import { BrandLogo } from './components/common/BrandLogo'
import { LogOutIcon, TrashIcon, SunIcon, MoonIcon } from './components/common/Icons'
import { LandingPage } from './pages/LandingPage'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { StudentsPage } from './pages/StudentsPage'
import { CoursesPage } from './pages/CoursesPage'
import { BatchesPage } from './pages/BatchesPage'
import { SubjectsPage } from './pages/SubjectsPage'
import { TrainersPage } from './pages/TrainersPage'
import { AttendancePage } from './pages/AttendancePage'
import { FeesPage } from './pages/FeesPage'
import { EnquiriesPage } from './pages/EnquiriesPage'
import { TimetablePage } from './pages/TimetablePage'
import { ExamsPage } from './pages/ExamsPage'
import { CertificatesPage } from './pages/CertificatesPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { type TabKey, type DeleteTarget, type UserRole } from './types'

const NAV_ITEMS: Array<{ key: TabKey; label: string; roles: UserRole[] }> = [
  { key: 'dashboard', label: 'Dashboard', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'students', label: 'Students', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'courses', label: 'Courses', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'batches', label: 'Batches', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'subjects', label: 'Subjects', roles: ['super_admin', 'institute_admin', 'staff'] },
  { key: 'trainers', label: 'Trainers', roles: ['super_admin', 'institute_admin', 'staff'] },
  { key: 'attendance', label: 'Attendance', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'payments', label: 'Fees & Payments', roles: ['super_admin', 'institute_admin', 'staff', 'student'] },
  { key: 'enquiries', label: 'Enquiries', roles: ['super_admin', 'institute_admin', 'staff'] },
  { key: 'schedules', label: 'Timetable', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'exams', label: 'Exams', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
  { key: 'certificates', label: 'Certificates', roles: ['super_admin', 'institute_admin', 'staff', 'student'] },
  { key: 'reports', label: 'Reports', roles: ['super_admin', 'institute_admin', 'staff'] },
  { key: 'settings', label: 'Team & Alerts', roles: ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'] },
]

function parseHashRoute(): { view: 'landing' | 'auth' | 'app'; tab: TabKey } {
  const hash = (typeof window !== 'undefined' ? window.location.hash : '').replace(/^#/, '')
  if (hash === 'login' || hash === 'signup') return { view: 'auth', tab: 'dashboard' }
  if (hash.startsWith('dashboard')) {
    const [, sub] = hash.split('/')
    const valid = NAV_ITEMS.some((i) => i.key === sub) ? (sub as TabKey) : 'dashboard'
    return { view: 'app', tab: valid }
  }
  return { view: 'landing', tab: 'dashboard' }
}

function App() {
  const { user, checking, isAuthenticated, login, signUp, logout } = useAuth()
  const { toasts, showToast } = useToast()

  const initial = parseHashRoute()
  const [view, setView] = useState<'landing' | 'auth' | 'app'>(initial.view)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [activeTab, setActiveTab] = useState<TabKey>(initial.tab)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('tms_theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('tms_theme', theme)
    } catch {
      // Ignore storage errors
    }
  }, [theme])

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute()
      setView(next.view)
      setActiveTab(next.tab)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigateTab = (tab: TabKey) => {
    setActiveTab(tab)
    setSidebarOpen(false)
    window.location.hash = `dashboard/${tab}`
    setView('app')
  }

  const openAuth = (mode: 'login' | 'signup') => {
    setAuthMode(mode)
    window.location.hash = mode
    setView('auth')
  }

  const handleLogout = async () => {
    await logout()
    setSidebarOpen(false)
    setActiveTab('dashboard')
    setAuthMode('login')
    window.location.hash = 'login'
    setView('auth')
    showToast('Signed out safely')
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    try {
      switch (deleteTarget.type) {
        case 'subject':
          await api.subjects.remove(deleteTarget.id)
          break
        case 'course':
          await api.courses.remove(deleteTarget.id)
          break
        case 'batch':
          await api.batches.remove(deleteTarget.id)
          break
        case 'student':
          await api.students.remove(deleteTarget.id)
          break
        case 'trainer':
          await api.trainers.remove(deleteTarget.id)
          break
      }
      showToast(`Deleted "${deleteTarget.label}"`)
      window.location.reload()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete item', 'error')
    } finally {
      setDeleteTarget(null)
    }
  }

  if (checking) {
    return <div className="empty-state loading-state">Loading workspace…</div>
  }

  if (view === 'auth' || (view === 'app' && !isAuthenticated)) {
    return (
      <>
        <AuthPage
          initialMode={authMode}
          onBack={() => {
            window.location.hash = ''
            setView('landing')
          }}
          onLogin={login}
          onSignUp={signUp}
          onSuccess={() => navigateTab('dashboard')}
        />
        <ToastContainer toasts={toasts} />
      </>
    )
  }

  if (view === 'landing' || !user) {
    return (
      <>
        <LandingPage
          onOpenAuth={openAuth}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        />
        <ToastContainer toasts={toasts} />
      </>
    )
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => user.role === 'super_admin' || item.roles.includes(user.role)
  )
  const currentLabel = NAV_ITEMS.find((i) => i.key === activeTab)?.label || 'Dashboard'

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={navigateTab} showToast={showToast} />
      case 'students':
        return <StudentsPage showToast={showToast} setDeleteTarget={setDeleteTarget} />
      case 'courses':
        return <CoursesPage showToast={showToast} setDeleteTarget={setDeleteTarget} />
      case 'batches':
        return <BatchesPage showToast={showToast} setDeleteTarget={setDeleteTarget} />
      case 'subjects':
        return <SubjectsPage showToast={showToast} setDeleteTarget={setDeleteTarget} />
      case 'trainers':
        return <TrainersPage showToast={showToast} />
      case 'attendance':
        return <AttendancePage showToast={showToast} />
      case 'payments':
        return <FeesPage showToast={showToast} />
      case 'enquiries':
        return <EnquiriesPage showToast={showToast} />
      case 'schedules':
        return <TimetablePage showToast={showToast} />
      case 'exams':
        return <ExamsPage showToast={showToast} />
      case 'certificates':
        return <CertificatesPage showToast={showToast} />
      case 'reports':
        return <ReportsPage showToast={showToast} />
      case 'settings':
        return <SettingsPage user={user} showToast={showToast} />
      default:
        return <DashboardPage onNavigate={navigateTab} showToast={showToast} />
    }
  }

  return (
    <div className="saas-shell">
      <aside className={`saas-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <BrandLogo size={26} />
          <div>
            <strong>{user.organizationName}</strong>
            <small>{user.role.replace('_', ' ')}</small>
          </div>
        </div>
        <nav className="sidebar-nav" aria-label="Main modules">
          {visibleNav.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`sidebar-link ${activeTab === item.key ? 'active' : ''}`}
              onClick={() => navigateTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button
            type="button"
            className="sidebar-signout-btn"
            onClick={() => void handleLogout()}
          >
            <LogOutIcon />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="saas-main">
        <header className="saas-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle sidebar"
            >
              ☰
            </button>
            <div className="breadcrumb">
              <span>{user.organizationName}</span>
              <span>/</span>
              <strong>{currentLabel}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
              <span className="topbar-label">{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <span className="user-chip">{user.name}</span>
            <button
              type="button"
              className="signout-button"
              onClick={() => void handleLogout()}
            >
              <LogOutIcon />
              <span className="topbar-label">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="saas-content">
          <ErrorBoundary key={activeTab}>{renderActivePage()}</ErrorBoundary>
        </main>
      </div>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Delete"
      >
        <p className="mb-4">
          Are you sure you want to delete <strong>{deleteTarget?.label}</strong>?
        </p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void handleDeleteConfirm()}>
            <TrashIcon />
            Delete
          </Button>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} />
    </div>
  )
}

export default App
