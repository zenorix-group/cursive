import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { GLYPH_LEVELS } from './glyphLevels.js'

// The overture mark as a loader, set like a printer's proof: every step of the job is listed, each is ticked off in turn, and a
// hairline rule fills underneath like a press run. The rule keeps creeping toward the end (it never stops) and the last step
// stays open until the receipt arrives, so a long wait never looks frozen. Plain editorial wording, no "thinking" talk.
const PROOF = 'Proofing the page.'
const EXPECTED_MS = 16000 // about how long a receipt takes; the rule is paced to it and slows as it nears the end

function OvertureLoader({ messages, expected = EXPECTED_MS }) {
  const steps = [...messages, PROOF]
  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const id = setInterval(() => {
      const ms = Date.now() - started
      setElapsed(ms)
      setIndex(Math.min(steps.length - 1, Math.floor(ms / (expected / steps.length))))
    }, 250)
    return () => clearInterval(id)
  }, [expected, steps.length])
  // eases toward 94% over the expected time, then keeps inching on: progress without promising a finish time
  const fill = Math.min(0.97, 0.94 * (1 - Math.exp(-2.6 * (elapsed / expected))) + Math.max(0, elapsed - expected) / 400000)

  return (
    <div className="ov-loader" role="status" aria-live="polite" aria-label={steps[index]}>
      <svg className="ov-loader__glyph" viewBox="0 0 47 47" aria-hidden="true">
        <defs>
          <filter id="ov-wobble" x="8.9" y="8.9" width="28.6" height="29.3" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0629 0.0885" numOctaves="3" seed="2331" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="4.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g filter="url(#ov-wobble)">
          {GLYPH_LEVELS.map((d, i) => <path key={i} d={d} fill="currentColor" style={{ '--i': i }} />)}
        </g>
      </svg>
      <ol className="ov-proof" aria-hidden="true">
        {steps.map((line, i) => (
          <li key={line} className={i < index ? 'is-done' : i === index ? 'is-now' : 'is-next'}>
            <span className="ov-proof__mark">{i < index ? '✓' : String(i + 1).padStart(2, '0')}</span>
            <span className="ov-proof__line">{line}</span>
          </li>
        ))}
      </ol>
      <div className="ov-proof__rule" aria-hidden="true"><motion.span initial={false} animate={{ scaleX: fill }} transition={{ duration: 0.25, ease: 'linear' }} /></div>
    </div>
  )
}

export default OvertureLoader
