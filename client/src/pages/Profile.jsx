import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import SiteMasthead from '../components/SiteMasthead.jsx'
import { articleStatus } from '../data/articleStatus.js'
import { article1, article2, article3, article4, article5, article6, article7 } from '../data/articles.js'
import { receiptStatus } from '../lib/overture.js'
import '../styles/site.css'
import './Profile.css'

const articles = [article1, article2, article3, article4, article5, article6, article7]
const labels = { ns: 'Not started', ip: 'In progress', done: 'Completed' }

export default function Profile() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { document.title = 'Cursive – Your profile'; window.scrollTo(0, 0) }, [])
  // Never render account information after logout. Avoid redirecting an exiting animated page.
  useEffect(() => {
    if (!user && pathname === '/profile') navigate('/login', { replace: true, state: { from: '/profile' } })
  }, [user, pathname, navigate])
  if (!user) return null

  const entries = articles.map((article, index) => {
    const number = index + 1
    return { number, title: article.title.join(' '), status: articleStatus(number).status, receipt: receiptStatus(number) }
  })
  const completed = entries.filter((entry) => entry.status === 'done').length
  const inProgress = entries.filter((entry) => entry.status === 'ip').length
  const stored = entries.filter((entry) => entry.receipt === 'stored').length

  const signOut = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setError('Could not sign out. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="cs cs-profile">
      <div className="screen">
        <SiteMasthead />
        <main className="profile-page">
          <Link className="back" to="/reading-room"><span aria-hidden="true">←</span><span>Reading Room</span></Link>
          <p className="kicker">Your reading, kept together.</p>
          <h1>Your profile</h1>
          <section className="profile-account" aria-labelledby="profile-account-heading">
            <h2 id="profile-account-heading">Account</h2>
            <dl className="profile-details">
              <div><dt>Name</dt><dd>{user.name}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
            </dl>
          </section>
          <section className="profile-reading" aria-labelledby="profile-reading-heading">
            <h2 id="profile-reading-heading">Your reading</h2>
            <dl className="profile-metrics">
              <div><dt>Completed</dt><dd>{completed} / {entries.length}</dd></div>
              <div><dt>In progress</dt><dd>{inProgress}</dd></div>
              <div><dt>Not started</dt><dd>{entries.length - completed - inProgress}</dd></div>
            </dl>
            <ul className="profile-list">
              {entries.map(({ number, title, status }) => (
                <li key={number}>
                  <Link to={number === 1 ? '/read' : `/read/${number}`}>
                    <span className="profile-title"><span className="profile-number">{String(number).padStart(2, '0')}</span>{title}</span>
                    <span className="profile-status"><span className={`dot dot-${status}`} aria-hidden="true" />{labels[status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="profile-receipts" aria-labelledby="profile-receipts-heading">
            <h2 id="profile-receipts-heading">Your receipts</h2>
            <p className="profile-description">{stored} of {entries.length} stored.</p>
            {entries.every((entry) => entry.receipt === 'empty') ? (
              <p className="profile-description">Your receipts will appear here as you read and file.</p>
            ) : (
              <ul className="profile-list">
                {entries.filter((entry) => entry.receipt !== 'empty').map(({ number, title, receipt }) => (
                  <li key={number}>
                    <Link to={number === 1 ? '/receipt' : `/receipt/${number}`}>
                      <span className="profile-title"><span className="profile-number">{String(number).padStart(2, '0')}</span>{title}</span>
                      <span className="profile-status">{receipt === 'stored' ? 'Stored' : 'Ready'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <button type="button" className="profile-signout" disabled={busy} onClick={signOut}>{busy ? 'Signing out…' : 'Sign out'}</button>
          {error && <p role="alert" className="profile-error">{error}</p>}
        </main>
      </div>
    </div>
  )
}
