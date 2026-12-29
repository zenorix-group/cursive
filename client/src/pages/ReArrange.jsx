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
import ReceiptButton from '../components/ReceiptButton.jsx'

const iconProps = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
// the game switch for article 5: the pilcrow marker, and the book the moments come from
const PilcrowIcon = () => (<svg {...iconProps}><path d="M13 4.5v15M17 4.5v15M13 4.5H9.5a3.5 3.5 0 000 7H13" /></svg>)
const BookIcon = () => (<svg {...iconProps}><path d="M12 6.5C10 5 7 4.8 4 5.2v12.6c3-.4 6 0 8 1.7 2-1.7 5-2.1 8-1.7V5.2c-3-.4-6-.2-8 1.3z" /><path d="M12 6.5v13" /></svg>)

const PICKUP_MS = 200
const MOVE_SLOP = 10
const SWAP_SECONDS = 0.18
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const nowMs = (since) => Math.round(performance.now() - since)

// the first sentence, for the one-line fold
const firstSentence = (text) => text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text

function ReArrange({ article = article5 }) {
  const navigate = useNavigate()
  const location = useLocation()
  const clock = formatClock(useReadingClock())
  const [game, setGame] = useState(() => location.state?.game ?? false)
  const [state, setState] = useState(loadMoves)
  const [drag, setDrag] = useState(null) // { title, from, over, x, y, mode: 'pointer' | 'key' }
  const [folded, setFolded] = useState(false)
  const [swapped, setSwapped] = useState([]) // only the two changed titles get brief visual feedback
  const [announce, setAnnounce] = useState('')
  const stateRef = useRef(state)
  const dragRef = useRef(null)
  const press = useRef(null)
  const events = useRef(state.events)
  const seq = useRef(state.events.length)
  const openedAt = useRef(0)
  const session = useRef(`s${Date.now().toString(36)}`)
  const focusTitle = useRef(null)
  const foldRef = useRef(null)
  const mainRef = useRef(null)

  const moments = article.moments
  const indexOf = (id) => moments.findIndex((m) => m.id === id)
  const titleOf = (m) => (m.movable ? state.placement[m.id] : m.title)
  const shown = (m) => !!state.opened[m.id] || (m.movable && state.revealed)

  useEffect(() => { openedAt.current = performance.now() }, [])
  useEffect(() => { stateRef.current = state }, [state])
  useEffect(() => { dragRef.current = drag }, [drag])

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

  const scrollTo = (id, instant = false) => requestAnimationFrame(() => {
    document.getElementById(`moment-${id}`)?.scrollIntoView({ block: 'start', behavior: instant || reducedMotion() ? 'instant' : 'smooth' })
  })

  const endDrag = () => {
    dragRef.current = null
    setDrag(null)
    press.current = null
  }

  // dropping on another ¶ moment swaps the two titles; dropping anywhere else puts the title back
  const drop = (over) => {
    const current = dragRef.current
    if (!current) return
    const { from } = current
    const { placement } = stateRef.current
    if (over && over !== from) {
      const next = { ...placement, [from]: placement[over], [over]: placement[from] }
      log('move', { title: placement[from], from, to: over, placement: next })
      update({ placement: next, revealed: true })
      setAnnounce(`${next[over]} is now at moment ${indexOf(over) + 1}, and ${next[from]} is now at moment ${indexOf(from) + 1}.`)
      focusTitle.current = over
      endDrag()
      // Return once to the destination. Only the two swapped titles fade in;
      // no shared-layout flight, timed fold delay or additional scroll animation.
      setSwapped([from, over])
      setFolded(false)
      scrollTo(over, true)
    } else {
      endDrag()
      setFolded(false)
      focusTitle.current = from
      scrollTo(from)
    }
  }
  const dropRef = useRef(drop)
  useEffect(() => { dropRef.current = drop })

  // the nearest outlined line, so the finger does not have to land exactly on it: within a thumb's width of a line counts
  const targetAt = (y, from) => {
    let best = null
    let bestGap = Infinity
    for (const el of document.querySelectorAll('[data-drop]')) {
      const id = el.getAttribute('data-drop')
      if (id === from || !MOVABLE.includes(id)) continue
      const box = el.getBoundingClientRect()
      const gap = y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0
      if (gap < bestGap) { bestGap = gap; best = id }
    }
    return bestGap <= 40 ? best : null
  }

  // pointer: press a ¶ title for 200 ms without moving to pick it up; a touch that moves first is a scroll
  // pick a title up to drag it: the article folds under her pointer, so a page element that stays takes over the pointer
  const pickUp = (id, x, y, pointerId) => {
    press.current = null
    setSwapped([])
    const title = stateRef.current.placement[id]
    const picked = { title, from: id, over: null, x, y, mode: 'pointer' }
    dragRef.current = picked
    setDrag(picked)
    setFolded(true)
    update({ revealed: true })
    try { mainRef.current?.setPointerCapture(pointerId) } catch { /* a pointer that is already gone */ }
    window.scrollTo({ top: Math.max(0, (foldRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 90) })
  }
  // pointer: a finger presses a ¶ title for 200 ms without moving to pick it up (a touch that moves first is a scroll);
  // a mouse has no scroll to mistake, so it picks the title up as soon as it moves
  const down = (event, id) => {
    if (state.filed || press.current || dragRef.current) return
    if (event.button !== undefined && event.button !== 0) return
    const { clientX: x, clientY: y, pointerId, pointerType } = event
    // keep receiving the moves even if the pointer slips off the small title before it passes the slop
    try { event.currentTarget.setPointerCapture?.(pointerId) } catch { /* a pointer that is already gone */ }
    press.current = { id, x, y, pointerId, pointerType, timer: setTimeout(() => pickUp(id, x, y, pointerId), PICKUP_MS) }
  }
  // a quick tap on a ¶ title (no hold) picks it up too: the article folds and she taps the moment it belongs to
  const releasePress = (id) => {
    const p = press.current
    if (!p) return
    clearTimeout(p.timer)
    press.current = null
    if (stateRef.current.filed || dragRef.current) return
    setSwapped([])
    const title = stateRef.current.placement[id]
    const picked = { title, from: id, over: null, x: 0, y: 0, mode: 'tap' }
    dragRef.current = picked
    setDrag(picked)
    setFolded(true)
    update({ revealed: true })
    setAnnounce(`${title} picked up. Tap the moment it belongs to, or cancel.`)
    window.scrollTo({ top: Math.max(0, (foldRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 90) })
  }
  const moveBeforePickup = (event) => {
    const p = press.current
    if (!p || Math.hypot(event.clientX - p.x, event.clientY - p.y) <= MOVE_SLOP) return
    clearTimeout(p.timer)
    if (p.pointerType === 'mouse') { pickUp(p.id, event.clientX, event.clientY, p.pointerId); return }
    press.current = null
  }
  const cancelPress = () => { if (press.current) { clearTimeout(press.current.timer); press.current = null } }

  // while a title is held, follow the pointer and block page scroll; the listeners live on the window because the article
  // folds under the finger
  useEffect(() => {
    const move = (event) => {
      const current = dragRef.current
      if (!current || current.mode !== 'pointer') return
      const over = targetAt(event.clientY, current.from)
      const next = { ...current, x: event.clientX, y: event.clientY, over }
      dragRef.current = next
      setDrag(next)
    }
    const up = () => { const c = dragRef.current; if (c?.mode === 'pointer') dropRef.current(c.over) }
    const cancel = () => { const c = dragRef.current; if (c?.mode === 'pointer') dropRef.current(null) }
    const block = (event) => { if (dragRef.current?.mode === 'pointer' || press.current) event.preventDefault() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', block, { passive: false })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchmove', block)
    }
  }, [])
  useEffect(() => () => cancelPress(), [])

  // keyboard: Space or Enter picks a ¶ title up, the arrow keys move it between the three middle moments,
  // Space or Enter drops it and swaps, Escape puts it back. The article stays open.
  const keyPick = (id) => {
    setSwapped([])
    const others = MOVABLE.filter((m) => m !== id)
    const picked = { title: stateRef.current.placement[id], from: id, over: others[0], x: 0, y: 0, mode: 'key' }
    dragRef.current = picked
    setDrag(picked)
    setAnnounce(`${picked.title} picked up. Use the arrow keys to choose a moment, Space to drop, Escape to put it back.`)
  }
  useEffect(() => {
    if (drag?.mode !== 'key') return undefined
    const onKey = (event) => {
      const current = dragRef.current
      if (!current) return
      if (event.key === 'Escape') { event.preventDefault(); setAnnounce(`${current.title} put back.`); dropRef.current(null); return }
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); dropRef.current(current.over); return }
      const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0
      if (!step) return
      event.preventDefault()
      const others = MOVABLE.filter((m) => m !== current.from)
      const over = others[(others.indexOf(current.over) + step + others.length) % others.length]
      const next = { ...current, over }
      dragRef.current = next
      setDrag(next)
      setAnnounce(`Moment ${indexOf(over) + 1}, currently ${stateRef.current.placement[over]}.`)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [drag?.mode])

  // after a drop, keep focus on the title that moved
  useEffect(() => {
    if (folded || !focusTitle.current) return
    const id = focusTitle.current
    focusTitle.current = null
    requestAnimationFrame(() => document.getElementById(`title-${id}`)?.focus({ preventScroll: true }))
  }, [folded, state.placement, state.opened])

  const file = useCallback((from = 'overture') => {
    if (!stateRef.current.filed) {
      log('file', { from })
      update({ filed: true })
    }
    navigate('/receipt/5')
  }, [navigate])
  const plainNext = usePlainNext()
  useFiling(5, file, setGame)

  const markerLabel = (m, n) => `Title of moment ${n}, ${shown(m) ? `shown: ${titleOf(m)}` : 'hidden'}`

  // a plain function, not a component: it must not remount on every render, or a held press would be lost
  const renderMarker = (m, n) => (
    <div className={`rearr__marker-row${shown(m) ? ' is-revealed' : ''}`} key={`marker-${m.id}`}>
      {!shown(m) ? (
        <motion.button type="button" className={`rearr__marker${m.movable ? ' is-movable' : ''}`} aria-label={markerLabel(m, n)} onClick={(event) => { if (event.detail === 0) focusTitle.current = m.id; openMarker(m.id) }} whileTap={{ scale: 0.96 }}>
          <span aria-hidden="true">{m.movable ? '¶' : ''}</span>
        </motion.button>
      ) : m.movable ? (
        <motion.button
          key={titleOf(m)}
          initial={swapped.includes(m.id) && !reducedMotion() ? { opacity: 0.55 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: SWAP_SECONDS, ease: 'easeOut' }}
          whileTap={drag ? undefined : { scale: 0.96 }}
          type="button"
          id={`title-${m.id}`}
          className={`rearr__title is-movable${state.filed ? ' is-locked' : ''}${drag?.from === m.id && drag.mode === 'key' ? ' is-held' : ''}`}
          aria-label={`${titleOf(m)}, title of moment ${n}. Press Space to pick it up.`}
          disabled={state.filed}
          onPointerDown={(event) => down(event, m.id)}
          onPointerMove={moveBeforePickup}
          onPointerUp={() => releasePress(m.id)}
          onPointerCancel={cancelPress}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !dragRef.current) { event.preventDefault(); keyPick(m.id) } }}
        >{state.filed ? '' : '¶ '}{titleOf(m)}</motion.button>
      ) : <span id={`title-${m.id}`} tabIndex={-1} className="rearr__title">{titleOf(m)}</span>}
    </div>
  )

  return (
    <MotionConfig reducedMotion="user">
    <main ref={mainRef} className={`read read--banking read--rearrange${game ? ' read--game' : ''}${folded ? ' is-folded' : ''}`}>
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

        {game && folded && drag?.mode === 'tap' && (
          <div className="rearr__hint" role="status">
            <span>Tap the moment <b>{drag.title}</b> belongs to.</span>
            <button type="button" onClick={() => drop(null)}>Cancel</button>
          </div>
        )}
        {game && folded ? (
          <motion.ol className="rearr__fold" ref={foldRef} aria-label="The six moments, folded" initial={reducedMotion() ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: SWAP_SECONDS, ease: 'easeOut' }}>
            {moments.map((m, i) => {
              const target = drag && m.movable && m.id !== drag.from
              const held = drag?.from === m.id
              const visible = m.movable ? true : !!state.opened[m.id]
              return (
                <li
                  key={m.id}
                  data-drop={target ? m.id : undefined}
                  className={`rearr__line${target ? ' is-drop' : ''}${drag?.over === m.id ? ' is-over' : ''}${held ? ' is-from' : ''}`}
                  role={target && drag?.mode === 'tap' ? 'button' : undefined}
                  tabIndex={target && drag?.mode === 'tap' ? 0 : undefined}
                  onClick={target && drag?.mode === 'tap' ? () => drop(m.id) : undefined}
                  onKeyDown={target && drag?.mode === 'tap' ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); drop(m.id) } } : undefined}
                >
                  {(!visible || held) ? <span className={`rearr__marker rearr__marker--static${m.movable ? ' is-movable' : ''}`} aria-hidden="true">{m.movable ? '¶' : ''}</span> : <span className={`rearr__title${m.movable ? ' is-movable' : ''}`}>{m.movable ? '¶ ' : ''}{titleOf(m)}</span>}
                  <span className="rearr__first">{firstSentence(m.text)}</span>
                  <span className="visually-hidden">Moment {i + 1}</span>
                </li>
              )
            })}
          </motion.ol>
        ) : (
          moments.map((m, i) => (
            <section key={m.id} id={`moment-${m.id}`} className={`rearr__moment${drag?.mode === 'key' && m.movable && m.id !== drag.from ? ' is-drop' : ''}${drag?.over === m.id && drag.mode === 'key' ? ' is-over' : ''}`} data-drop={drag?.mode === 'key' && m.movable && m.id !== drag.from ? m.id : undefined}>
              {game && renderMarker(m, i + 1)}
              <p>{m.text}</p>
            </section>
          ))
        )}

        {/* drawn on the body itself: the page's transition wrapper has a filter, which would make 'fixed' follow the page, not the screen */}
        {drag?.mode === 'pointer' && createPortal(<div className="rearr__ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">¶ {drag.title}</div>, document.body)}

        <div className="read__actions">
          {game && <ReceiptButton />}
          {!game && <motion.button type="button" className="read__next" onClick={() => navigate(plainNext)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>Next article</motion.button>}
        </div>
      </article>
    </main>
    </MotionConfig>
  )
}

export default ReArrange
