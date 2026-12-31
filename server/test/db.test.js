const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const DB_PATH = require.resolve('../src/config/db');
const original = { connect: mongoose.connect, close: mongoose.connection.close };
let state;
let connects;
let closes;
let connectDB;

beforeEach(() => {
  state = 0;
  connects = 0;
  closes = 0;
  Object.defineProperty(mongoose.connection, 'readyState', { get: () => state, configurable: true });
  mongoose.connect = async () => {
    connects += 1;
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    state = 1;
    return { connection: { host: 'test' } };
  };
  mongoose.connection.close = async () => { closes += 1; };
  delete require.cache[DB_PATH];
  connectDB = require('../src/config/db');
});

after(() => {
  delete mongoose.connection.readyState;
  mongoose.connect = original.connect;
  mongoose.connection.close = original.close;
});

test('requests that arrive together share one connection', async () => {
  await Promise.all([connectDB(), connectDB(), connectDB()]);
  await connectDB();
  assert.equal(connects, 1);
});

test('waits for a woken instance to recover instead of reconnecting', async () => {
  await connectDB();
  state = 0;
  setTimeout(() => { state = 1; }, 60);
  await Promise.all([connectDB(), connectDB()]);
  assert.equal(state, 1);
  assert.equal(connects, 1);
  assert.equal(closes, 0);
});

test('replaces a connection that does not come back', async () => {
  await connectDB();
  state = 0;
  await Promise.all([connectDB(), connectDB()]);
  assert.equal(state, 1);
  assert.equal(connects, 2);
  assert.equal(closes, 1);
});

test('a failed connection is tried again on the next request', async () => {
  const working = mongoose.connect;
  mongoose.connect = async () => { throw new Error('unreachable'); };
  await assert.rejects(connectDB(), /unreachable/);
  mongoose.connect = working;
  await connectDB();
  assert.equal(state, 1);
});
