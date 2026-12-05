const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth');
const recordRoutes = require('./routes/records');
const combinedReceiptRoutes = require('./routes/combinedReceipt');
const { generateReceipt } = require('./services/receipt');
const { generateLiftReceipt } = require('./services/liftReceipt');
const { generateNarrativeReceipt } = require('./services/narrativeReceipt');
const { generateHoldReceipt } = require('./services/holdReceipt');
const { generateRearrangeReceipt } = require('./services/rearrangeReceipt');
const { generateCupsReceipt } = require('./services/cupsReceipt');
const { generateFilesReceipt } = require('./services/filesReceipt');
const { generateHighlightsReceipt } = require('./services/highlightsReceipt');
const rateLimit = require('./middleware/rateLimit');
const limits = require('./lib/limits');
const { receiptsOn, track } = require('./middleware/usage');
const { getSettings } = require('./lib/settings');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use((req, res, next) => (req.path.startsWith('/api/me/combined-receipt') ? next() : express.json()(req, res, next)));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// the few switches the site itself needs to know about
app.get('/api/settings', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const { hiddenArticles } = await getSettings();
    res.json({ hiddenArticles });
  } catch (error) {
    next(error);
  }
});

// the Bleed's items: the same list for everyone, newest first, without the ones whose date has passed
app.get('/api/bleed', rateLimit({ max: limits.bleed.max, windowMs: limits.bleed.windowMs, message: 'Too many requests. Please wait a few minutes.' }), async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const { activeFilter, listOrder, orderItems, publicItem } = require('./lib/bleed');
    const items = await require('./models/BleedItem').find(activeFilter()).sort(listOrder).limit(20).lean();
    res.json({ items: orderItems(items).map(publicItem) });
  } catch (error) {
    next(error);
  }
});

// a shared receipt: the article and one count, never the reader's words; anyone may make one and anyone with the link may read it
app.post('/api/shares', rateLimit({ max: limits.shares.max, windowMs: limits.shares.windowMs, message: 'Too many shares. Please wait a few minutes.' }), async (req, res, next) => {
  try {
    const { validateShare, publicShare, newCode } = require('./lib/shares');
    const { value, error } = validateShare(req.body);
    if (error) return res.status(400).json({ message: error });
    const Share = require('./models/Share');
    for (let tries = 0; tries < 4; tries += 1) {
      try {
        const doc = await Share.create({ ...value, code: newCode() });
        return res.status(201).json({ share: publicShare(doc) });
      } catch (err) { if (err.code !== 11000) throw err; }
    }
    return res.status(503).json({ message: 'Could not make a link. Please try again.' });
  } catch (error) {
    return next(error);
  }
});
app.get('/api/shares/:code', rateLimit({ max: limits.bleed.max, windowMs: limits.bleed.windowMs, message: 'Too many requests. Please wait a few minutes.' }), async (req, res, next) => {
  try {
    const code = String(req.params.code || '');
    if (!/^[a-z0-9]{8}$/.test(code)) return res.status(404).json({ message: 'This link is not known.' });
    const doc = await require('./models/Share').findOne({ code }).lean();
    if (!doc) return res.status(404).json({ message: 'This link is not known.' });
    return res.json({ share: require('./lib/shares').publicShare(doc) });
  } catch (error) {
    return next(error);
  }
});

// the companion's records: anyone may send them; a signed-in reader's rows (and her earlier sessions' rows) are tied to her account
app.post('/api/companion/events', rateLimit({ max: limits.companion.max, windowMs: limits.companion.windowMs, message: 'Too many requests. Please wait a few minutes.' }), async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Records are unavailable right now.' });
    const { cleanRows } = require('./lib/companionEvents');
    const { readSession } = require('./middleware/auth');
    const CompanionEvent = require('./models/CompanionEvent');
    const rows = cleanRows(req.body?.events);
    const userId = readSession(req);
    if (rows.length) {
      await CompanionEvent.bulkWrite(
        rows.map((row) => ({ updateOne: { filter: { sessionId: row.sessionId, seq: row.seq }, update: { $setOnInsert: { ...row, userId: userId || null } }, upsert: true } })),
        { ordered: false },
      );
      // she has signed in: every row from the sessions she is sending now becomes hers
      if (userId) await CompanionEvent.updateMany({ sessionId: { $in: [...new Set(rows.map((r) => r.sessionId))] }, userId: null }, { $set: { userId } });
    }
    res.json({ ok: true, kept: rows.length });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/me/records', recordRoutes);
app.use('/api/admin', require('./routes/admin'));
app.use('/api/me/combined-receipt', combinedReceiptRoutes);

app.post('/api/receipts', receiptsOn, track('receipt'), async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await (req.body?.articleNumber === 2 ? generateLiftReceipt(req.body) : generateReceipt(req.body)));
  } catch (error) {
    next(error);
  }
});

// the narrative receipt reads both games together; it is what the combined receipt email carries
app.post('/api/receipts/narrative', receiptsOn, track('narrative'), rateLimit({ max: limits.narrative.max, windowMs: limits.narrative.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await generateNarrativeReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

// the Hold receipt (article 3): written on the server from the holds she played, like the others
app.post('/api/receipts/hold', receiptsOn, track('hold'), rateLimit({ max: limits.hold.max, windowMs: limits.hold.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(generateHoldReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

// the Re-Arrange receipt (article 5): the key lives on the server, so the page only learns it once she has filed
app.post('/api/receipts/rearrange', receiptsOn, track('rearrange'), rateLimit({ max: limits.rearrange.max, windowMs: limits.rearrange.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(generateRearrangeReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

// the Four Cups receipt (article 6): the key lives on the server too
app.post('/api/receipts/cups', receiptsOn, track('cups'), rateLimit({ max: limits.cups.max, windowMs: limits.cups.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(generateCupsReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

// the Two Files receipt (article 7): it reads the words she typed, and the key lives on the server too
app.post('/api/receipts/files', receiptsOn, track('files'), rateLimit({ max: limits.files.max, windowMs: limits.files.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(generateFilesReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

// the Hindsight Highlights receipt (article 4): the key lives on the server, and one model call judges her line
app.post('/api/receipts/highlights', receiptsOn, track('highlights'), rateLimit({ max: limits.highlights.max, windowMs: limits.highlights.windowMs, message: 'Too many receipts requested. Please wait a few minutes and try again.' }), async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await generateHighlightsReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

app.use((err, req, res, next) => {
  console.error('Request failed:', err.status || 500);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

module.exports = app;
