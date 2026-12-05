import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { article1, article2, article3, article4, article5, article6, article7 } from '../data/articles.js'
import BrandLink from '../components/BrandLink.jsx'
import './Receipt.css'

const ARTICLES = { 1: article1, 2: article2, 3: article3, 4: article4, 5: article5, 6: article6, 7: article7 }

// What a friend sees when a reader shares a receipt: the article and what she did in it, never what she wrote; then the way in
// to read and play the same piece ("the Poster": the loop's last click becomes a stranger's first surface).
function SharedReceipt() {
  const { code } = useParams()
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let live = true
    fetch(`/api/shares/${encodeURIComponent(code)}`)
      .then(async (r) => { const body = await r.json().catch(() => ({})); if (live) setState(r.ok ? { share: body.share } : { error: body.message || 'This link is not known.' }) })
      .catch(() => { if (live) setState({ error: 'Could not open this link. Please try again.' }) })
    return () => { live = false }
  }, [code])
  useEffect(() => { document.title = 'A Cursive receipt' }, [])

  const article = state.share ? ARTICLES[state.share.article] : null
  return (
    <main className="receipt-page shared-page">
      <header className="receipt__bar"><BrandLink /></header>
      <article className="shared">
        {state.loading && !state.share && !state.error && <p className="shared__note" role="status">Opening the receipt…</p>}
        {state.error && <><p className="shared__eyebrow">A Cursive receipt</p><h1 className="shared__title">{state.error}</h1><Link className="shared__cta" to="/">Go to Cursive <span aria-hidden="true">→</span></Link></>}
        {article && (
          <>
            <p className="shared__eyebrow">A reader shared their Cursive receipt</p>
            <p className="shared__kicker">Article {String(article.number).padStart(2, '0')} · {article.mechanic}</p>
            <h1 className="shared__title">{article.headline}</h1>
            <p className="shared__feat"><span>They filed it with</span><strong>{state.share.feat}</strong></p>
            <p className="shared__note">What they wrote stays with them. Read the piece yourself and see what you would ask.</p>
            <Link className="shared__cta" to={`/article/${article.number}`}>Read it yourself <span aria-hidden="true">→</span></Link>
          </>
        )}
      </article>
    </main>
  )
}

export default SharedReceipt
