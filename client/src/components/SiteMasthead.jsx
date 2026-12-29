import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'

// The reading room exposes the same account destination as Companion.
function SiteMasthead({ showAccount = false }) {
  const { user } = useAuth()
  return (
    <header className={`masthead${showAccount ? ' masthead--account' : ''}`}>
      <div className="wordmark">cursive</div>
      {showAccount && (
        <Link className="masthead__account" to={user ? '/profile' : '/login'}>
          {user ? 'Profile' : 'Sign in'}
        </Link>
      )}
    </header>
  )
}

export default SiteMasthead
