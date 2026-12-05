const mongoose = require('mongoose');

// A shared receipt, as a friend sees it: the article and one count of what the reader did. No words of hers are kept here.
const shareSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  article: { type: Number, required: true },
  value: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 365 },
});

module.exports = mongoose.model('Share', shareSchema);
