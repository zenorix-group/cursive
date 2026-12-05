import { useState } from 'react'
import { fileNow } from '../lib/companion.js'

// The visible way to the receipt at the end of an article with its game on. It files exactly as a tap on the Blot does;
// the Blot's File now stays as the second way.
function ReceiptButton({ label = 'See your receipt' }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="read__submit read__receipt"
      disabled={busy}
      onClick={() => { if (fileNow('button')) setBusy(true) }}
    >
      {busy ? 'Opening your receipt…' : <>{label} <span aria-hidden="true">→</span></>}
    </button>
  )
}

export default ReceiptButton
