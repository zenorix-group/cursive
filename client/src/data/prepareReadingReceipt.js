import { generateReceipt, getReceiptQuestions } from './receiptStorage.js'
import { generateLiftReceipt } from './liftReceiptStorage.js'
import { loadCallProgress } from './callProgress.js'

// Called only on explicit submission/filing, after the final answers have been saved.
// The receipt screen shares the in-flight promise or reads its cached result.
export function prepareReadingReceipt(articleNumber) {
  if (articleNumber === 1) return generateReceipt(articleNumber, getReceiptQuestions(articleNumber))
  if (articleNumber === 2) return generateLiftReceipt(loadCallProgress())
  return Promise.resolve(null)
}
