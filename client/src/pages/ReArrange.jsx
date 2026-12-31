import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MotionConfig, motion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import quixote from '../assets/site/quixote.jpg'
import AuthorAvatar from '../components/AuthorAvatar.jsx'
import GameHero from '../components/GameHero.jsx'
import InkFilter from '../components/InkFilter.jsx'
import { article5 } from '../data/articles.js'
import { MOVABLE, loadMoves, saveMoves } from '../data/moveProgress.js'
import { formatClock, useReadingClock } from '../lib/useReadingClock.js'
import './Reading.css'
import './ReArrange.css'
import BrandLink from '../components/BrandLink.jsx'
import { useFiling, usePlainNext } from '../lib/companion.js'
import { prepareReadingReceipt } from '../data/prepareReadingReceipt.js'

const iconProps = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
// the game switch for article 5: the pilcrow marker, and the book the moments come from
const PilcrowIcon = () => (<svg {...iconProps}><path d="M13 4.5v15M17 4.5v15M13 4.5H9.5a3.5 3.5 0 000 7H13" /></svg>)
const BookIcon = () => (<svg {...iconProps}><path d="M12 6.5C10 5 7 4.8 4 5.2v12.6c3-.4 6 0 8 1.7 2-1.7 5-2.1 8-1.7V5.2c-3-.4-6-.2-8 1.3z" /><path d="M12 6.5v13" /></svg>)

const SWAP_SECONDS = 0.18
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const nowMs = (since) => Math.round(performance.now() - since)

function ReArrange({ article = article5 }) {
  const navigate = useNavigate()
  const location = useLocation()
  const clock = formatClock(useReadingClock())
  const [game, setGame] = useState(() => location.state?.game ?? false)
  const [state, setState] = useState(loadMoves)
  const [held, setHeld] = useState(null) // the title she has picked up: { title, from, over, mode: 'tap' | 'key' }
  const [swapped, setSwapped] = useState([]) // only the two changed titles get brief visual feedback
  const [announce, setAnnounce] = useState('')
  const stateRef = useRef(state)
  const heldRef = useRef(null)
  const events = useRef(state.events)
  const seq = useRef(state.events.length)
  const openedAt = useRef(0)
  const session = useRef(`s${Date.now().toString(36)}`)
  const focusTitle = useRef(null)

  const moments = article.moments
  const indexOf = (id) => moments.findIndex((m) => m.id === id)
  const titleOf = (m) => (m.movable ? state.placement[m.id] : m.title)
  const shown = (m) => !!state.opened[m.id] || (m.movable && state.revealed)

  useEffect(() => { openedAt.current = performance.now() }, [])
  useEffect(() => { stateRef.current = state }, [state])
  useEffect(() => { heldRef.current = held }, [held])

  const update = (patch) => {
    const next = { ...stateRef.current, ...patch, events: events.current }
    stateRef.current = next
    setState(next)
    saveMoves(next)
  }
  // rows are never edited or removed
  const log = (type, extra = {}) => {
    events.current = [...events.current, { sessionId: session.current, articleId: 5, type, ...extra, ms: nowMs(openedAt.current), seq: seq.current++ }]
  }

  // one record the first time each marker is tapped
  const openMarker = (id) => {
    if (stateRef.current.opened[id]) return
    log('tap', { momentId: id })
    update({ opened: { ...stateRef.current.opened, [id]: true } })
  }

  const hold = (next) => { heldRef.current = next; setHeld(next) }

  // tap a ¶ title to pick it up, then tap the paragraph it belongs to. The article stays as it is, and she scrolls as usual.
  // From the keyboard, the arrow keys choose the paragraph.
  const pick = (id, mode) => {
    setSwapped([])
    const title = stateRef.current.placement[id]
    const over = mode === 'key' ? MOVABLE.find((m) => m !== id) : null
    hold({ title, from: id, over, mode })
    setAnnounce(mode === 'key'
      ? `${title} picked up. Use the arrow keys to choose a paragraph, Space to drop, Escape to put it back.`
      : `${title} picked up. Tap the paragraph it belongs to, or cancel.`)
  }

  // placing it on another ¶ paragraph swaps the two titles; anything else puts the title back
  const drop = (over) => {
    const current = heldRef.current
    if (!current) return
    const { from, title } = current
    const { placement, opened } = stateRef.current
    focusTitle.current = over && over !== from ? over : from
    if (over && over !== from) {
      const next = { ...placement, [from]: placement[over], [over]: placement[from] }
      log('move', { title: placement[from], from, to: over, placement: next })
      // only the two that changed places are shown; the rest stay as she left them
      update({ placement: next, opened: { ...opened, [from]: true, [over]: true } })
      setAnnounce(`${next[over]} is now at moment ${indexOf(over) + 1}, and ${next[from]} is now at moment ${indexOf(from) + 1}.`)
      setSwapped([from, over])
    } else {
      setAnnounce(`${title} put back.`)
    }
    hold(null)
  }
  const dropRef = useRef(drop)
  useEffect(() => { dropRef.current = drop })

  // while a title is held: Escape puts it back; from the keyboard, the arrows choose and Space or Enter places it
  useEffect(() => {
    if (!held?.mode) return undefined
    const onKey = (event) => {
      const current = heldRef.current
      if (!current) return
      if (event.key === 'Escape') { event.preventDefault(); dropRef.current(null); return }
      if (current.mode !== 'key' || event.target.closest?.('.rearr__hint')) return
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); dropRef.current(current.over); return }
      const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0
      if (!step) return
      event.preventDefault()
      const others = MOVABLE.filter((m) => m !== current.from)
      const over = others[(others.indexOf(current.over) + step + others.length) % others.length]
      hold({ ...current, over })
      document.getElementById(`moment-${over}`)?.scrollIntoView({ block: 'nearest' })
      setAnnounce(`Moment ${indexOf(over) + 1}.`)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [held?.mode])

  // turning the game off puts a held title back
  useEffect(() => { if (!game) hold(null) }, [game])

  // after placing or putting back, keep focus on the title, without moving the page
  useEffect(() => {
    if (held || !focusTitle.current) return
    const id = focusTitle.current
    focusTitle.current = null
    requestAnimationFrame(() => document.getElementById(`title-${id}`)?.focus({ preventScroll: true }))
  }, [held, state.placement, state.opened])

  const file = useCallback((from = 'overture') => {
    if (!stateRef.current.filed) {
      log('file', { from })
      update({ filed: true })
    }
    prepareReadingReceipt(5).catch(() => { /* the receipt page shows errors and offers retry */ }); navigate('/receipt/5')
  }, [navigate])
  const plainNext = usePlainNext(5)
  useFiling(5, file, setGame)

  const markerLabel = (m, n) => `Title of moment ${n}, ${shown(m) ? `shown: ${titleOf(m)}` : 'hidden'}`

  // a plain function, not a component: it must not remount on every render, or focus would be lost
  // target: this paragraph can take the held title, so its own marker or title is only shown, not pressed (the whole paragraph is)
  const renderMarker = (m, n, target) => (
    <div className={`rearr__marker-row${shown(m) ? ' is-revealed' : ''}`} key={`marker-${m.id}`}>
      {!shown(m) ? (
        target ? <span className="rearr__marker rearr__marker--static is-movable" aria-hidden="true"><span>¶</span></span> : (
          <motion.button type="button" className={`rearr__marker${m.movable ? ' is-movable' : ''}`} aria-label={markerLabel(m, n)} onClick={(event) => { if (event.detail === 0) focusTitle.current = m.id; openMarker(m.id) }} whileTap={{ scale: 0.96 }}>
            <span aria-hidden="true">{m.movable ? '¶' : ''}</span>
          </motion.button>
        )
      ) : m.movable ? (target ? <span className="rearr__title is-movable">¶ {titleOf(m)}</span> : (
        <motion.button
          key={titleOf(m)}
          initial={swapped.includes(m.id) && !reducedMotion() ? { opacity: 0.55 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: SWAP_SECONDS, ease: 'easeOut' }}
          whileTap={{ scale: 0.96 }}
          type="button"
          id={`title-${m.id}`}
          className={`rearr__title is-movable${state.filed ? ' is-locked' : ''}${held?.from === m.id ? ' is-held' : ''}`}
          aria-label={`${titleOf(m)}, title of moment ${n}. ${held?.from === m.id ? 'Press to put it back.' : 'Press to pick it up.'}`}
          disabled={state.filed}
          onClick={(event) => { if (held?.from === m.id) drop(null); else pick(m.id, event.detail === 0 ? 'key' : 'tap') }}
        >{state.filed ? '' : '¶ '}{titleOf(m)}</motion.button>
      )) : <span id={`title-${m.id}`} tabIndex={-1} className="rearr__title">{titleOf(m)}</span>}
    </div>
  )

  return (
    <MotionConfig reducedMotion="user">
    <main className={`read read--banking read--rearrange${game ? ' read--game' : ''}`}>
      <InkFilter />
      <header className="read__bar">
        <BrandLink className="read__brand" />
        <span className="read__time" role="timer" aria-label={`Time on this article: ${clock}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" /><path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="read__time-text">{clock}</span>
        </span>
      </header>

      <GameHero headline={<div className="read__head">
          <h1 className="read__title">{article.readingTitle.map((line) => <span key={line}>{line} </span>)}</h1>
          {article.subtitle && <p className="read__subtitle">{article.subtitle}</p>}
        </div>} article={article} image={quixote} game={game} setGame={setGame} KnobIcon={PilcrowIcon} EndIcon={BookIcon} />

      <article className="read__body">
        <div className="read__author">
          <AuthorAvatar name={article.author} />
          <span className="read__author-name">{article.author}</span>
          <span id="game-info-slot" className="game-info-slot" />
        </div>
        <p className="rearr__standfirst">{article.standfirst}</p>
        <span className="visually-hidden" role="status" aria-live="polite">{announce}</span>

        {moments.map((m, i) => {
          const target = !!held && m.movable && m.id !== held.from
          const tappable = target && held.mode === 'tap'
          return (
            <section
              key={m.id}
              id={`moment-${m.id}`}
              className={`rearr__moment${target ? ' is-drop' : ''}${held?.over === m.id ? ' is-over' : ''}`}
              role={tappable ? 'button' : undefined}
              tabIndex={tappable ? 0 : undefined}
              aria-label={tappable ? `Place ${held.title} on moment ${i + 1}` : undefined}
              onClick={tappable ? () => drop(m.id) : undefined}
              onKeyDown={tappable ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); drop(m.id) } } : undefined}
            >
              {game && renderMarker(m, i + 1, target)}
              <p>{m.text}</p>
            </section>
          )
        })}

        {/* drawn on the body itself: the page's transition wrapper has a filter, which would make 'fixed' follow the page, not the screen */}
        {game && held && createPortal(
          <div className="rearr__hint" role="status">
            <span>Tap the paragraph <b>{held.title}</b> belongs to.</span>
            <button type="button" onClick={() => drop(null)}>Cancel</button>
          </div>, document.body)}

        <div className="read__actions">
          {!game && <motion.button type="button" className="read__next" onClick={() => navigate(plainNext)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>Next article</motion.button>}
        </div>
      </article>
    </main>
    </MotionConfig>
  )
}

export default ReArrange
