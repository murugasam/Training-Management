import { useEffect, useState } from 'react'
import { api } from '../api'

export function useNetworkStatus(onSyncComplete?: (syncedCount: number) => void) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [pendingCount, setPendingCount] = useState<number>(() => api.getPendingCount())

  useEffect(() => {
    const refreshPending = () => setPendingCount(api.getPendingCount())

    const handleOnline = async () => {
      setIsOnline(true)
      const synced = await api.syncPending()
      refreshPending()
      if (synced > 0) {
        onSyncComplete?.(synced)
      }
    }

    const handleOffline = () => {
      setIsOnline(false)
      refreshPending()
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('tms-queue-updated', refreshPending)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('tms-queue-updated', refreshPending)
    }
  }, [onSyncComplete])

  const syncNow = async () => {
    const synced = await api.syncPending()
    setPendingCount(api.getPendingCount())
    if (synced > 0) {
      onSyncComplete?.(synced)
    }
    return synced
  }

  return { isOnline, pendingCount, syncNow }
}
