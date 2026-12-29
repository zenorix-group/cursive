import { kvGet, kvSet } from './cursiveStore.js'

// What the reader did in article 7. `notes` are her two notes exactly as typed (never corrected, trimmed or shortened); `game` is
// whether the game is on. `events` is the raw log: game, note and file, one row each, never edited.
const KEY = 'cursive:article:7:files:v1'
export const MAX_WORDS = 12

// a field takes no thirteenth word: text past the twelfth word is cut there, and everything before it stays exactly as typed
export function limitWords(text) {
  const cut = /^(\s*\S+){12}/.exec(text)
  return cut && text.slice(cut[0].length).trim() ? cut[0] : text
}
export const countWords = (text) => text.split(/\s+/).filter(Boolean).length

// The latest story break is the final version of each logical file. An untouched
// second-break field falls back to the first; an explicitly cleared field does not.
export function finalFilesNotes(breakNotes) {
  return Object.fromEntries(['hotel', 'bureau'].map((file) => [
    file, breakNotes.b2[file] ?? breakNotes.b1[file] ?? '',
  ]))
}

export function normalizeFiles(value) {
  const note = (t) => (typeof t === 'string' ? limitWords(t.slice(0, 400)) : '')
  const events = Array.isArray(value?.events) ? value.events.filter((e) => e && typeof e === 'object') : []
  const breakNotes = { b1: {}, b2: {} }
  if (value?.breakNotes && typeof value.breakNotes === 'object') {
    for (const at of ['b1', 'b2']) {
      for (const file of ['hotel', 'bureau']) {
        const text = value.breakNotes[at]?.[file]
        if (typeof text === 'string') breakNotes[at][file] = note(text)
      }
    }
  } else {
    // Older saves had only two shared fields. Recover their break-specific
    // history where available, keeping the last saved text even if not logged.
    for (const file of ['hotel', 'bureau']) {
      let lastAt = 'b1'
      for (const event of events) {
        if (event.type !== 'note' || event.file !== file || !['b1', 'b2'].includes(event.at) || typeof event.text !== 'string') continue
        lastAt = event.at
        breakNotes[lastAt][file] = note(event.text)
      }
      const text = value?.notes?.[file]
      if (typeof text === 'string' && (text || Object.hasOwn(breakNotes[lastAt], file))) {
        // The old shared value is authoritative, even if the reader went back
        // to the first break after visiting the second.
        const finalAt = Object.hasOwn(breakNotes.b2, file) ? 'b2' : lastAt
        breakNotes[finalAt][file] = note(text)
      }
    }
  }
  return {
    notes: finalFilesNotes(breakNotes),
    breakNotes,
    game: value?.game === true,
    filed: value?.filed === true,
    events,
  }
}

export function loadFiles() {
  try { return normalizeFiles(JSON.parse(kvGet(KEY))) } catch { return normalizeFiles(null) }
}

export function saveFiles(progress) {
  try { return kvSet(KEY, JSON.stringify(normalizeFiles(progress))) } catch { return false }
}
