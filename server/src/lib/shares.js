const crypto = require('crypto');
const { ARTICLE_NUMBERS } = require('./validate');

// What a shared receipt says, per article. The words live here on the server: the reader's browser sends only the article and a
// count, so nothing she wrote can travel in a share ("feat shown, answers hidden").
const UNITS = {
  1: ['question asked', 'questions asked'],
  2: ['line placed', 'lines placed'],
  3: ['hold made', 'holds made'],
  4: ['sentence marked', 'sentences marked'],
  5: ['paragraph opened', 'paragraphs opened'],
  6: ['cup set down', 'cups set down'],
  7: ['note written', 'notes written'],
};

function validateShare(body) {
  const article = Number(body?.article);
  const value = Number(body?.value);
  if (!ARTICLE_NUMBERS.includes(article)) return { error: 'Unknown article.' };
  if (!Number.isInteger(value) || value < 1 || value > 99) return { error: 'Nothing to share yet.' };
  return { value: { article, value } };
}

const feat = ({ article, value }) => `${value} ${UNITS[article][value === 1 ? 0 : 1]}`;
const publicShare = (doc) => ({ code: doc.code, article: doc.article, feat: feat(doc) });
// short and unguessable enough for a link: 8 characters from a 32-letter alphabet without look-alikes
const newCode = () => Array.from(crypto.randomBytes(8), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

module.exports = { UNITS, validateShare, feat, publicShare, newCode };
