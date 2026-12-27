import { useState, type FormEvent } from 'react'
import { BrandLogo } from '../components/common/BrandLogo'
import './AuthPage.css'

interface AuthPageProps {
  initialMode: 'login' | 'signup'
  onBack: () => void
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>
  onSignUp: (
    name: string,
    email: string,
    password: string,
    organizationName?: string
  ) => Promise<{ ok: boolean; error?: string }>
  onSuccess: () => void
}

export function AuthPage({
  initialMode,
  onBack,
  onLogin,
  onSignUp,
  onSuccess,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode)
  const [name, setName] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
      setSubmitting(true)
      const res = await onSignUp(name, email, password, organizationName)
      setSubmitting(false)
      if (!res.ok) {
        setError(res.error || 'Could not create account.')
        return
      }
      onSuccess()
      return
    }

    setSubmitting(true)
    const res = await onLogin(email, password)
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error || 'Invalid email or password.')
      return
    }
    onSuccess()
  }

  return (
    <div className="auth-shell">
      <div className="auth-brand-panel">
        <button type="button" className="auth-back" onClick={onBack}>
          ← Back to Overview
        </button>
        <div className="auth-brand-copy">
          <div className="auth-brand-title">
            <BrandLogo size={28} />
            Cohortly
          </div>
          <h1>Multi-tenant training institute platform.</h1>
          <p>
            Every institute gets an isolated workspace enforced on the server with role-based
            access control for Admins, Staff, Trainers, and Students.
          </p>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login')
                setError('')
              }}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => {
                setMode('signup')
                setError('')
              }}
            >
              Sign Up
            </button>
          </div>

          <h2>{mode === 'login' ? 'Welcome back' : 'Register your institute'}</h2>
          <p className="auth-subtitle">
            {mode === 'login'
              ? 'Sign in with your verified account credentials.'
              : 'Create an isolated organization workspace and admin account.'}
          </p>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="auth-form">
            {mode === 'signup' && (
              <>
                <label className="auth-field">
                  <span>Institute / Organization Name</span>
                  <input
                    type="text"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="e.g. Horizon Tech Institute"
                    required
                  />
                </label>
                <label className="auth-field">
                  <span>Admin Full Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    required
                  />
                </label>
              </>
            )}

            <label className="auth-field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                required
              />
            </label>

            {mode === 'signup' && (
              <label className="auth-field">
                <span>Confirm Password</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                />
              </label>
            )}

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Log In'
                  : 'Create Institute Account'}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? (
              <>
                New institute?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup')
                    setError('')
                  }}
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setError('')
                  }}
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
