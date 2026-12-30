import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { markSignInInviteSeen } from '../lib/onboarding.js'
import { logCompanion } from '../lib/companion.js'

// Native modal provides focus containment and Escape dismissal. Only shown after Article One.
export default function ArticleSignInPrompt({ onDismiss }) {
  const dialog = useRef(null)
  const asked = useRef(false)
  const navigate = useNavigate()
  useEffect(() => {
    const el = dialog.current
    if (!el.open) el.showModal()
    if (!asked.current) {
      asked.current = true
      markSignInInviteSeen()
      logCompanion('signin', { action: 'asked', articleId: 1 })
    }
    return () => { if (el.open) el.close() }
  }, [])

  const continueReading = () => {
    dialog.current?.close()
    logCompanion('signin', { action: 'declined', articleId: 1 })
    onDismiss()
    requestAnimationFrame(() => document.querySelector('.article__begin')?.focus({ preventScroll: true }))
  }

  const signIn = () => {
    dialog.current?.close()
    onDismiss()
    navigate('/login', { state: { from: '/article/2', fromArticleOnePrompt: true } })
  }

  return (
    <dialog ref={dialog} className="article-signin" aria-labelledby="article-signin-title" aria-describedby="article-signin-intro article-signin-reason" onCancel={(event) => { event.preventDefault(); continueReading() }}>
      <button type="button" className="article-signin__close" aria-label="Close sign-in invitation" onClick={continueReading}>X</button>
      <p className="article-signin__eyebrow">Welcome to Cursive</p>
      <h2 id="article-signin-title">A little more room for thought.</h2>
      <p id="article-signin-intro">You've experienced inline gamification: reading a story and playing inside it. For questions or to request a demo, please reach out to <a href="mailto:cursive@cursivenews.com">cursive@cursivenews.com</a>.</p>
      <p id="article-signin-reason">Create an account or sign in to keep your receipt analyses and reading progress across devices. You can also continue reading without an account.</p>
      <div className="article-signin__actions">
        <button type="button" className="article-signin__primary" onClick={signIn}>Sign in / create account</button>
        <button type="button" className="article-signin__guest" onClick={continueReading}>Continue as guest</button>
      </div>
    </dialog>
  )
}
