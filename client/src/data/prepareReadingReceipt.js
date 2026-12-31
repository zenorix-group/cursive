import { generateReceipt, getReceiptQuestions } from './receiptStorage.js'
import { generateLiftReceipt } from './liftReceiptStorage.js'
import { loadCallProgress } from './callProgress.js'
import { generateHoldReceipt, getCachedHoldReceipt, receiptHolds } from './holdReceiptStorage.js'
import { generateHighlightsReceipt, getCachedHighlightsReceipt, highlightsReceiptEvents } from './highlightsReceiptStorage.js'
import { generateRearrangeReceipt, getCachedRearrangeReceipt, receiptEvents } from './rearrangeReceiptStorage.js'
import { generateCupsReceipt, getCachedCupsReceipt, cupsReceiptEvents } from './cupsReceiptStorage.js'
import { generateFilesReceipt, getCachedFilesReceipt, filesReceiptEvents } from './filesReceiptStorage.js'

// each reads what was just filed, and is not asked for twice if it is already written
const later = {
  3: [receiptHolds, getCachedHoldReceipt, generateHoldReceipt],
  4: [highlightsReceiptEvents, getCachedHighlightsReceipt, generateHighlightsReceipt],
  5: [receiptEvents, getCachedRearrangeReceipt, generateRearrangeReceipt],
  6: [cupsReceiptEvents, getCachedCupsReceipt, generateCupsReceipt],
  7: [filesReceiptEvents, getCachedFilesReceipt, generateFilesReceipt],
}

// Called only on explicit submission/filing, after the final answers have been saved.
// The receipt screen shares the in-flight promise or reads its cached result.
export function prepareReadingReceipt(articleNumber) {
  if (articleNumber === 1) return generateReceipt(articleNumber, getReceiptQuestions(articleNumber))
  if (articleNumber === 2) return generateLiftReceipt(loadCallProgress())
  if (!later[articleNumber]) return Promise.resolve(null)
  const [read, cached, generate] = later[articleNumber]
  const filed = read()
  return cached(filed) ? Promise.resolve(cached(filed)) : generate(filed)
}
