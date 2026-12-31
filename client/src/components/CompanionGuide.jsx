// "How the Blot works": one short looping demo per gesture, drawn as the Blot itself (small SVG scenes animated in CSS, so they stay
// sharp, cost nothing to load and match the look). It only explains; nothing here changes what the gestures do.
// With reduced motion each demo shows its end state, still.
import { useState } from 'react'

const Square = ({ className = '' }) => <rect className={`gd-square ${className}`} x="48" y="26" width="24" height="24" rx="6" />
const Finger = ({ className = '' }) => <circle className={`gd-finger ${className}`} cx="64" cy="44" r="6" />
const Ripple = ({ className = '' }) => <circle className={`gd-ripple ${className}`} cx="60" cy="38" r="12" />

const DEMOS = [
  {
    key: 'tap',
    name: 'Tap',
    line: 'Opens this menu.',
    scene: (<><rect className="gd-panel gd-tap-panel" x="26" y="6" width="68" height="58" rx="9" /><Square /><Ripple className="gd-tap-ripple" /><Finger className="gd-tap-finger" /></>),
  },
  {
    key: 'hold',
    name: 'Hold',
    line: 'Reading room: opens or folds the news.',
    scene: (<><rect className="gd-strip gd-hold-strip" x="8" y="26" width="104" height="24" rx="6" /><Square /><rect className="gd-ink gd-hold-ink" x="48" y="26" width="24" height="24" rx="6" /><Finger className="gd-hold-finger" /></>),
  },
  {
    key: 'double',
    name: 'Double-tap',
    line: 'Menu with your reading numbers.',
    scene: (<><rect className="gd-card gd-double-card" x="30" y="4" width="60" height="16" rx="5" /><Square /><Ripple className="gd-double-r1" /><Ripple className="gd-double-r2" /><Finger className="gd-double-finger" /></>),
  },
  {
    key: 'article',
    name: 'In an article',
    line: 'Turns the game on. Tap again to file.',
    scene: (<><Square /><path className="gd-ghost" d="M60 30c1.4 3.6 6 7.6 6 11.4a6 6 0 01-12 0c0-3.8 4.6-7.8 6-11.4z" /><path className="gd-drop" d="M60 30c1.4 3.6 6 7.6 6 11.4a6 6 0 01-12 0c0-3.8 4.6-7.8 6-11.4z" /><Finger className="gd-article-finger" /></>),
  },
]

function KeyboardGuide() {
  return (
    <div className="at-guide__keyboard" role="listitem">
        <strong>Keyboard shortcuts</strong>
        <dl>
          <div><dt><kbd>←</kbd></dt><dd>Reading room: open the news (Bleed)</dd></div>
          <div><dt><kbd>→</kbd></dt><dd>Return to Companion</dd></div>
          <div><dt><kbd>Space</kbd></dt><dd>Open the Overture menu</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>Press twice to file answers; otherwise activate the current game, sign or news</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Close the Overture menu</dd></div>
        </dl>
      </div>
  )
}

// four small cards so the whole guide shows without scrolling; the keyboard list takes their place when asked for
function CompanionGuide() {
  const [keys, setKeys] = useState(false)
  return (
    <div className="at-guide">
      <p className="at-guide__intro">This one button does everything. Here is how.</p>
      {keys ? (
        <div role="list"><KeyboardGuide /></div>
      ) : (
        <div className="at-guide__grid" role="list">
          {DEMOS.map((demo) => (
            <figure key={demo.key} className="at-guide__card" role="listitem">
              <svg className={`at-guide__scene gd-${demo.key}`} viewBox="0 0 120 72" aria-hidden="true">{demo.scene}</svg>
              <figcaption><strong>{demo.name}</strong><span>{demo.line}</span></figcaption>
            </figure>
          ))}
        </div>
      )}
      <button type="button" className="at-guide__switch" aria-expanded={keys} onClick={() => setKeys((value) => !value)}>
        <strong>{keys ? 'Gestures' : 'Keyboard shortcuts'}</strong>
        <span aria-hidden="true">›</span>
      </button>
    </div>
  )
}

export default CompanionGuide
