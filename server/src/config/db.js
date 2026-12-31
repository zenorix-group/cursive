const mongoose = require('mongoose');

const WAKE_WAIT_MS = 2000;
const CHECK_EVERY_MS = 25;

const isReady = () => mongoose.connection.readyState === 1;

let opened = false;
let connecting;

// A paused serverless instance wakes with a stale heartbeat, which mongoose reports as disconnected.
// The connection is usually still good, so give the next heartbeat a moment before replacing it.
async function recovers() {
  const deadline = Date.now() + WAKE_WAIT_MS;
  while (!isReady() && Date.now() < deadline) {
    await new Promise((resolve) => { setTimeout(resolve, CHECK_EVERY_MS); });
  }
  return isReady();
}

async function open() {
  if (opened) {
    if (await recovers()) return;
    await mongoose.connection.close(true).catch(() => {});
  }
  const conn = await mongoose.connect(process.env.MONGO_URI);
  opened = true;
  console.log(`MongoDB connected: ${conn.connection.host}`);
}

// Makes sure the database is usable; safe to call on every request (serverless) or at startup.
// Requests that arrive together share one attempt, and a later drop starts a new one.
const connectDB = async () => {
  if (isReady()) return;
  connecting ??= open().finally(() => { connecting = undefined; });
  await connecting;
};

module.exports = connectDB;
