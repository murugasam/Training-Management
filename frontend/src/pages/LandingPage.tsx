import './LandingPage.css'

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'signup') => void
}

const STEPS = [
  {
    index: '01',
    title: 'Register your institute',
    summary: 'Create an isolated organization workspace with an Institute Admin account.',
  },
  {
    index: '02',
    title: 'Configure curriculum & batches',
    summary: 'Define subjects, courses, trainers, class timetables, and active student batches.',
  },
  {
    index: '03',
    title: 'Track daily operations',
    summary: 'Record attendance, manage enquiries, collect fees, grade exams, and issue certificates.',
  },
  {
    index: '04',
    title: 'Enforce strict isolation',
    summary: 'Every API query and role check is verified server-side per organization.',
  },
]

const BENEFITS = [
  {
    title: 'Multi-tenant isolation',
    description:
      'Every institute has its own private data space. Cross-tenant IDs return 404 Not Found.',
  },
  {
    title: 'Role-based access control',
    description:
      'Dedicated permissions for Super Admin, Institute Admin, Staff, Trainers, and Students.',
  },
  {
    title: 'Complete institute suite',
    description:
      'Connected modules for attendance, fee receipts, enquiries, timetables, exams, and analytics.',
  },
]

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  return (
    <div className="lp-shell">
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#overview" className="lp-brand">
            <span className="lp-brand-mark" aria-hidden="true" />
            Training Management System
          </a>
          <nav className="lp-nav-links" aria-label="Primary">
            <a href="#how-it-works">How it works</a>
            <a href="#benefits">Benefits</a>
            <button
              type="button"
              className="lp-btn lp-btn-secondary lp-btn-sm"
              onClick={() => onOpenAuth('login')}
            >
              Log In
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-primary lp-btn-sm"
              onClick={() => onOpenAuth('signup')}
            >
              Sign Up
            </button>
          </nav>
        </div>
      </header>

      <main id="overview">
        <section className="lp-hero">
          <div className="lp-container">
            <p className="lp-kicker">Training Institute SaaS Platform</p>
            <h1>Run your training institute in one secure, multi-tenant workspace.</h1>
            <p className="lp-lead">
              Manage students, courses, batches, trainers, attendance, fees, timetables, exams,
              and certificates with strict organization-level data separation.
            </p>
            <div className="lp-actions">
              <button
                type="button"
                className="lp-btn lp-btn-primary"
                onClick={() => onOpenAuth('signup')}
              >
                Sign Up
              </button>
              <button
                type="button"
                className="lp-btn lp-btn-secondary"
                onClick={() => onOpenAuth('login')}
              >
                Log In
              </button>
            </div>
          </div>
        </section>

        <section className="lp-section" id="how-it-works">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Workflow</p>
              <h2>How it works</h2>
            </div>
            <div className="lp-modules-grid">
              {STEPS.map((step) => (
                <article key={step.index} className="lp-card">
                  <span className="lp-card-index">{step.index}</span>
                  <h3>{step.title}</h3>
                  <p>{step.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-section-muted" id="benefits">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Security &amp; Operations</p>
              <h2>Built for real training institutes</h2>
            </div>
            <div className="lp-capabilities-grid">
              {BENEFITS.map((item) => (
                <article key={item.title} className="lp-cap-item">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <span>Training Management System</span>
          <span className="lp-footer-meta">Multi-Tenant · RBAC · React · Express · MongoDB</span>
        </div>
      </footer>
    </div>
  )
}
