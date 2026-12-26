import { useCallback, useEffect, useState } from 'react'
import { api, clearClientCaches, setAuthToken } from '../api'
import { type AuthUser } from '../types'

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    api.auth
      .me()
      .then((res) => {
        if (active) setUser(res.user)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [])

  const signUp = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      organizationName?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        clearClientCaches()
        const res = await api.auth.signup({ name, email, password, organizationName })
        setAuthToken(res.token)
        setUser(res.user)
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Sign up failed' }
      }
    },
    []
  )

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        clearClientCaches()
        const res = await api.auth.login({ email, password })
        setAuthToken(res.token)
        setUser(res.user)
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Invalid email or password' }
      }
    },
    []
  )

  const logout = useCallback(async () => {
    try {
      await api.auth.logout()
    } catch {
      // Ignore network errors on logout
    } finally {
      clearClientCaches()
      setUser(null)
    }
  }, [])

  return {
    user,
    checking,
    isAuthenticated: !!user,
    signUp,
    login,
    logout,
  }
}
