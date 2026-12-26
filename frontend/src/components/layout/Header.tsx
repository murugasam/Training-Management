import { Button } from '../common/Button'
import { RefreshIcon } from '../common/Icons'

interface HeaderProps {
  onRefresh: () => void
  loading: boolean
  isOnline: boolean
  pendingCount: number
  onSync: () => void
  onBackToLanding?: () => void
  userName?: string
  isDemo?: boolean
  onLogout?: () => void
}

export function Header({
  onRefresh,
  loading,
  isOnline,
  pendingCount,
  onSync,
  onBackToLanding,
  userName,
  isDemo,
  onLogout,
}: HeaderProps) {
  return (
    <header className="hero-panel">
      <div>
        <p className="eyebrow">
          Training Management System
          {userName ? ` · ${isDemo ? 'Demo Mode' : userName}` : ''}
        </p>
        <h1>Manage Subjects, Courses, Batches &amp; Students</h1>
      </div>
      <div className="header-actions">
        {onBackToLanding && (
          <Button variant="ghost" onClick={onBackToLanding}>
            ← Overview
          </Button>
        )}
        <span
          className={`network-badge ${isOnline ? 'online' : 'offline'}`}
          title={isOnline ? 'Connected to server' : 'Working offline — changes saved locally'}
        >
          <span className="status-dot" />
          {isOnline ? 'Online' : 'Offline Mode'}
          {pendingCount > 0 ? ` · ${pendingCount} pending` : ''}
        </span>
        {isOnline && pendingCount > 0 && (
          <Button variant="ghost" onClick={onSync}>
            Sync Now
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshIcon />
          {loading ? 'Loading…' : 'Refresh'}
        </Button>
        {onLogout && (
          <Button variant="ghost" onClick={onLogout}>
            Sign Out
          </Button>
        )}
      </div>
    </header>
  )
}
