import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'

// The reading room exposes the same account destination as Companion.
function SiteMasthead({ showAccount = false }) {
  const { user } = useAuth()
  return (
    <header className={`masthead${showAccount ? ' masthead--account' : ''}`}>
      <div className="wordmark">cursive</div>
      {showAccount && (user ? (
          <Link className="masthead__account masthead__account--icon" to="/profile" aria-label="Profile" title="Profile">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5" /></svg>
          </Link>
        ) : (
          <Link className="masthead__account" to="/login">Sign in</Link>
        ))}
    </header>
  )
}

export default SiteMasthead
