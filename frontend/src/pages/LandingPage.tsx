import { useState } from 'react'
import { BrandLogo } from '../components/common/BrandLogo'
import { MoonIcon, SunIcon } from '../components/common/Icons'
import './LandingPage.css'

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'signup') => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

const FEATURES = [
  {
    index: '01',
    title: 'Dashboard',
    description:
      'Central overview of students, courses, active batches, attendance trends, and fee status at a glance.',
  },
  {
    index: '02',
    title: 'Student Management',
    description:
      'Maintain complete student profiles, course enrollments, batch assignments, contact details, and CSV exports.',
  },
  {
    index: '03',
    title: 'Course Management',
    description:
      'Structure courses with linked subjects, durations, fees, syllabi, and assigned lead trainers.',
  },
  {
    index: '04',
    title: 'Batch Management',
    description:
      'Schedule batches with start and end dates, weekly timetables, trainer assignments, and seat capacity limits.',
  },
  {
    index: '05',
    title: 'Trainer Management',
    description:
      'Track trainer profiles, skills, availability, and their assigned courses and active batches.',
  },
  {
    index: '06',
    title: 'Attendance',
    description:
      'Record daily attendance per batch and student with duplicate prevention for each date.',
  },
  {
    index: '07',
    title: 'Fees & Payments',
    description:
      'Log tuition payments, discounts, payment modes, receipts, and track paid, partial, pending, or overdue balances.',
  },
  {
    index: '08',
    title: 'Admissions & Enquiries',
    description:
      'Capture prospective student enquiries, update follow-up statuses, and convert leads into enrolled students.',
  },
  {
    index: '09',
    title: 'Reports',
    description:
      'Generate date-range summaries covering registrations, course enrollments, attendance rates, and fee collections.',
  },
  {
    index: '10',
    title: 'User Management',
    description:
      'Add staff, trainers, and students inside your organization, assign roles, and activate or deactivate accounts.',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Create your organization',
    summary:
      'Sign up with your institute name and administrator account to provision an isolated workspace.',
  },
  {
    step: '02',
    title: 'Invite your team',
    summary:
      'Add staff, trainers, and students from the Admin dashboard with role-appropriate access.',
  },
  {
    step: '03',
    title: 'Set up courses & batches',
    summary:
      'Configure subjects, courses, trainers, class schedules, and batch capacities.',
  },
  {
    step: '04',
    title: 'Manage daily operations',
    summary:
      'Enroll students, mark attendance, record fee payments, grade exams, and review reports.',
  },
]

const BENEFITS = [
  {
    title: 'Save administrative time',
    description:
      'Keep student profiles, schedules, attendance, and payment records in one connected system instead of scattered spreadsheets.',
  },
  {
    title: 'Improve organization',
    description:
      'Link every student to the right course and batch, with structured records for trainers, exams, and certificates.',
  },
  {
    title: 'Reduce manual errors',
    description:
      'Server-side validation prevents duplicate enrollments, duplicate attendance entries, and invalid cross-course assignments.',
  },
  {
    title: 'Protect institute data',
    description:
      'Every API request checks authentication, role permissions, and organization ownership on the server before returning data.',
  },
]

const ROLES = [
  {
    role: 'Institute Admin',
    access: 'Full organization administration: manage users, roles, courses, batches, students, fees, and reports.',
  },
  {
    role: 'Staff',
    access: 'Day-to-day operations: handle enquiries, student enrollments, attendance, payments, and schedules.',
  },
  {
    role: 'Trainer',
    access: 'Academic delivery: view assigned batches and courses, record attendance, and manage exam results.',
  },
  {
    role: 'Student',
    access: 'Personal access: view own enrollment profile, attendance records, fee history, and issued certificates.',
  },
]

const FAQS = [
  {
    q: 'How are organizations kept separate from each other?',
    a: 'Every user account belongs to a single organization stored in MongoDB. All API endpoints derive the organization ID from the verified server-side session token—never from client input—so users from one organization cannot view or modify another organization’s records.',
  },
  {
    q: 'How do administrators add staff or trainers?',
    a: 'After signing in as an Institute Admin, open Team & Alerts in the sidebar and click Add User. You can enter the user’s name, email, initial password, and role, as well as edit, deactivate, or remove users within your organization.',
  },
  {
    q: 'Can a Member create or manage Admin accounts?',
    a: 'No. Administrative endpoints such as creating, updating, deactivating, or deleting users are protected by server-side role checks and return 403 Forbidden for non-Admin accounts.',
  },
  {
    q: 'How are passwords stored and protected?',
    a: 'Passwords are never stored in plaintext. Each password is hashed with a unique random salt using Node.js scrypt before being saved in MongoDB, and password hashes are excluded from API responses.',
  },
  {
    q: 'Does the platform support both light and dark themes?',
    a: 'Yes. You can toggle between light and dark themes at any time from the navigation bar on both the landing page and inside the dashboard.',
  },
]

export function LandingPage({ onOpenAuth, theme, onToggleTheme }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null)

  const closeMenuAndJump = () => setMenuOpen(false)

  return (
    <div className="lp-shell" data-theme={theme}>
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#overview" className="lp-brand">
            <BrandLogo size={28} />
            <span>OneDesk</span>
          </a>

          <button
            type="button"
            className="lp-mobile-toggle"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            ☰
          </button>

          <nav className={`lp-nav-links ${menuOpen ? 'open' : ''}`} aria-label="Primary">
            <a href="#about" onClick={closeMenuAndJump}>About</a>
            <a href="#features" onClick={closeMenuAndJump}>Features</a>
            <a href="#how-it-works" onClick={closeMenuAndJump}>How It Works</a>
            <a href="#organizations" onClick={closeMenuAndJump}>Organizations</a>
            <a href="#faq" onClick={closeMenuAndJump}>FAQ</a>
            <button
              type="button"
              className="lp-theme-btn"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-secondary lp-btn-sm"
              onClick={() => {
                setMenuOpen(false)
                onOpenAuth('login')
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-primary lp-btn-sm"
              onClick={() => {
                setMenuOpen(false)
                onOpenAuth('signup')
              }}
            >
              Get Started
            </button>
          </nav>
        </div>
      </header>

      <main id="overview">
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div>
              <p className="lp-kicker">Multi-Tenant Training Institute SaaS</p>
              <h1>Manage your training institute in one secure workspace.</h1>
              <p className="lp-lead">
                Coordinate students, courses, batches, trainers, attendance, fees, admissions,
                exams, reports, and organization users with strict server-side data isolation.
              </p>
              <div className="lp-actions">
                <button
                  type="button"
                  className="lp-btn lp-btn-primary"
                  onClick={() => onOpenAuth('signup')}
                >
                  Get Started
                </button>
                <button
                  type="button"
                  className="lp-btn lp-btn-secondary"
                  onClick={() => onOpenAuth('login')}
                >
                  Sign In
                </button>
              </div>
            </div>

            <div className="lp-snapshot" aria-label="Platform architecture summary">
              <div className="lp-snapshot-head">
                <span className="lp-snapshot-title">Workspace Architecture</span>
                <span className="lp-status is-online">
                  <span className="lp-status-dot" />
                  Isolated
                </span>
              </div>
              <dl className="lp-snapshot-grid">
                <div className="lp-metric">
                  <dt>Access Model</dt>
                  <dd>RBAC</dd>
                </div>
                <div className="lp-metric">
                  <dt>Core Modules</dt>
                  <dd>10+</dd>
                </div>
                <div className="lp-metric">
                  <dt>Data Scope</dt>
                  <dd>Per Org</dd>
                </div>
                <div className="lp-metric">
                  <dt>Auth Storage</dt>
                  <dd>Hashed</dd>
                </div>
              </dl>
              <p className="lp-snapshot-note">
                Every request derives organization and user identity from a verified server session.
              </p>
            </div>
          </div>
        </section>

        {/* About the Platform */}
        <section className="lp-section" id="about">
          <div className="lp-container">
            <div className="lp-about-grid">
              <div>
                <p className="lp-kicker">About the Platform</p>
                <h2>Built for daily training institute operations</h2>
                <p className="lp-body">
                  Training institutes juggle enquiries, batch schedules, student records, trainer
                  allocations, daily attendance, and fee tracking every day. This platform brings
                  those workflows together into a single browser-based workspace backed by Node.js,
                  Express, and MongoDB.
                </p>
                <p className="lp-body">
                  Each institute registers its own organization and manages its own users, courses,
                  batches, and records without exposing data to any other organization.
                </p>
              </div>
              <div className="lp-about-list">
                <div className="lp-about-item">
                  <strong>Unified Operations</strong>
                  <span>From initial enquiry to enrollment, attendance, fee receipts, and completion reports.</span>
                </div>
                <div className="lp-about-item">
                  <strong>Separate Collections</strong>
                  <span>Scalable MongoDB schemas with explicit organization and owner references.</span>
                </div>
                <div className="lp-about-item">
                  <strong>Responsive &amp; Accessible</strong>
                  <span>Designed for desktop, tablet, and mobile screens in both light and dark modes.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="lp-section lp-section-muted" id="features">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Platform Modules</p>
              <h2>Everything needed to run your institute</h2>
              <p>
                Ten connected modules built around clean data relationships and role-based access.
              </p>
            </div>
            <div className="lp-features-grid">
              {FEATURES.map((feat) => (
                <article key={feat.index} className="lp-card">
                  <span className="lp-card-index">{feat.index}</span>
                  <h3>{feat.title}</h3>
                  <p>{feat.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="lp-section" id="how-it-works">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Workflow</p>
              <h2>How it works</h2>
              <p>
                Go from creating your organization to running daily classes in four straightforward steps.
              </p>
            </div>
            <div className="lp-steps-grid">
              {STEPS.map((item) => (
                <article key={item.step} className="lp-step-card">
                  <span className="lp-step-num">{item.step}</span>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Organization Management */}
        <section className="lp-section lp-section-muted" id="organizations">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Organization Management</p>
              <h2>Multi-user access with role-level administration</h2>
              <p>
                Institute Admins add and manage users inside their own organization while keeping
                administrative controls restricted from non-Admin members.
              </p>
            </div>
            <div className="lp-roles-grid">
              {ROLES.map((r) => (
                <article key={r.role} className="lp-cap-item">
                  <h3>{r.role}</h3>
                  <p>{r.access}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="lp-section" id="benefits">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">Benefits</p>
              <h2>Designed to reduce friction and manual work</h2>
            </div>
            <div className="lp-benefits-grid">
              {BENEFITS.map((item) => (
                <article key={item.title} className="lp-benefit-card">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="lp-section lp-section-muted" id="faq">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="lp-kicker">FAQ</p>
              <h2>Frequently asked questions</h2>
              <p>Common questions about accounts, organizations, user roles, and data security.</p>
            </div>
            <div className="lp-faq-list">
              {FAQS.map((item, idx) => {
                const expanded = openFaq === idx
                return (
                  <div key={item.q} className={`lp-faq-item ${expanded ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="lp-faq-question"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaq(expanded ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <span className="lp-faq-icon" aria-hidden="true">
                        {expanded ? '−' : '+'}
                      </span>
                    </button>
                    {expanded && <div className="lp-faq-answer">{item.a}</div>}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="lp-cta">
          <div className="lp-container lp-cta-inner">
            <h2>Ready to organize your training institute?</h2>
            <p>
              Create your organization workspace or sign in to access your existing account.
            </p>
            <div className="lp-actions lp-cta-actions">
              <button
                type="button"
                className="lp-btn lp-btn-primary"
                onClick={() => onOpenAuth('signup')}
              >
                Create an Account
              </button>
              <button
                type="button"
                className="lp-btn lp-btn-secondary"
                onClick={() => onOpenAuth('login')}
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-grid">
          <div>
            <div className="lp-footer-brand">
              <BrandLogo size={24} />
              Cohortly
            </div>
            <p className="lp-footer-desc">
              Multi-tenant management platform for training institutes, built with React, Express,
              and MongoDB.
            </p>
          </div>
          <div>
            <h4>Navigation</h4>
            <ul className="lp-footer-links">
              <li><a href="#about">About</a></li>
              <li><a href="#features">Features</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#organizations">Organizations</a></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h4>Contact (Placeholder)</h4>
            <ul className="lp-footer-links">
              <li>Email: murugasam2004@gmail.com</li>
              <li>Phone: +91 00000 00000</li>
              <li>Location: Replace with institute address</li>
            </ul>
          </div>
          <div>
            <h4>Legal</h4>
            <ul className="lp-footer-links">
              <li>
                <button type="button" className="lp-footer-btn" onClick={() => setPolicyModal('privacy')}>
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" className="lp-footer-btn" onClick={() => setPolicyModal('terms')}>
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="lp-container lp-footer-bottom">
          <span>© {new Date().getFullYear()} Cohortly</span>
          <span className="lp-footer-meta">Multi-Tenant · Role-Based Access · Secure Sessions</span>
        </div>
      </footer>

      {policyModal && (
        <div className="lp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPolicyModal(null)}>
          <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{policyModal === 'privacy' ? 'Privacy Policy (Placeholder)' : 'Terms of Service (Placeholder)'}</h3>
            <p>
              {policyModal === 'privacy'
                ? 'Organization and user data are stored per tenant with hashed passwords and server-side access checks. Replace this placeholder text with your published privacy policy before production launch.'
                : 'Use of this workspace is governed by your organization’s internal policies. Replace this placeholder text with your official terms of service before production launch.'}
            </p>
            <button type="button" className="lp-btn lp-btn-primary lp-btn-sm" onClick={() => setPolicyModal(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
