import { loadReadingProgress } from '../data/readingProgress.js'
import { loadCallProgress } from '../data/callProgress.js'
import { loadHoldProgress } from '../data/holdProgress.js'
import { loadHighlights } from '../data/highlightProgress.js'
import { loadMoves } from '../data/moveProgress.js'
import { loadCups } from '../data/cupProgress.js'
import { loadFiles } from '../data/fileProgress.js'

// A shared receipt carries the feat, never the answers: only the article and one count leave this browser. The server words it.
export function featValue(n) {
  try {
    if (n === 1) return Object.values(loadReadingProgress(1).answers).filter((text) => typeof text === 'string' && text.trim()).length
    if (n === 2) return Object.keys(loadCallProgress().answers).length
    if (n === 3) return Object.keys(loadHoldProgress().holds).length
    if (n === 4) return loadHighlights().marked.length
    if (n === 5) return Object.keys(loadMoves().opened).length
    if (n === 6) return loadCups().cups.filter((cup) => cup !== null).length
    if (n === 7) return Object.values(loadFiles().notes).filter((note) => note.trim()).length
  } catch { /* unreadable progress: nothing to share */ }
  return 0
}

// makes the link, then opens the phone's share sheet (or copies the link where there is none). Returns what happened, for the
// line under the button: 'shared', 'copied', 'empty' (nothing done in the game yet) or 'failed'.
export async function shareReceiptLink(n, title) {
  const value = Math.min(99, featValue(n))
  if (value < 1) return 'empty'
  try {
    const response = await fetch('/api/shares', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ article: n, value }) })
    if (!response.ok) return 'failed'
    const { share } = await response.json()
    const url = new URL(`/s/${share.code}`, window.location.origin).href
    const text = `I read “${title}” on Cursive: ${share.feat}. Read it yourself and see what you would ask.`
    if (navigator.share) {
      try { await navigator.share({ title: 'My Cursive receipt', text, url }); return 'shared' } catch (error) { if (error?.name === 'AbortError') return 'cancelled' }
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'copied'
  } catch { return 'failed' }
}

export const SHARE_NOTE = {
  shared: 'Sent. Your friend sees what you did, not what you wrote.',
  copied: 'Link copied. Your friend sees what you did, not what you wrote.',
  empty: 'Play the game in this article first; there is nothing to share yet.',
  failed: 'Could not make a link. Please try again.',
  cancelled: '',
}
