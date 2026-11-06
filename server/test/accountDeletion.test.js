import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { customersRouter } from '../src/routes/customers.js';
import { authRouter } from '../src/routes/auth.js';
import { hashPin } from '../src/utils/pin.js';
import { accountRouter } from '../src/routes/account.js';
import { captainsRouter } from '../src/routes/captains.js';
import { Customer } from '../src/models/Customer.js';
import { Captain } from '../src/models/Captain.js';
import { Session } from '../src/models/Session.js';
import { Review } from '../src/models/Review.js';
import { Otp } from '../src/models/Otp.js';
import { PhoneVerification } from '../src/models/PhoneVerification.js';
import { issueSession, tokenHash } from '../src/utils/sessions.js';

// Exercise real HTTP routes and auth with isolated model adapters. Mongo-backed
// persistence is checked separately by the opt-in integration suite.
async function setup(t) {
  const originals = [];
  const stub = (obj, name, fn) => { originals.push([obj, name, obj[name]]); obj[name] = fn; };
  t.after(() => { for (const [obj, name, fn] of originals) obj[name] = fn; });
  const accounts = { customer: new Map(), captain: new Map() };
  const sessions = new Map();
  const reviews = [];
  const cleanup = [];
  let failCleanup = false;
  for (const [role, Model] of [['customer', Customer], ['captain', Captain]]) {
    stub(Model, 'findOne', async ({ phoneNormalized }) => [...accounts[role].values()].find((row) => row.phoneNormalized === phoneNormalized) || null);
    stub(Model, 'findById', async (id) => accounts[role].get(String(id)) || null);
    stub(Model, 'updateOne', async ({ _id }, update) => Object.assign(accounts[role].get(String(_id)), update.$set));
    stub(Model, 'deleteOne', async ({ _id }) => accounts[role].delete(String(_id)));
  }
  stub(Session, 'create', async (session) => { sessions.set(session._id, session); return session; });
  stub(Session, 'findById', async (id) => sessions.get(id));
  stub(Session, 'deleteOne', async ({ _id }) => sessions.delete(_id));
  stub(Session, 'deleteMany', async (filter) => {
    for (const [key, row] of sessions) if (row.role === filter.role && row.accountId === filter.accountId) sessions.delete(key);
  });
  stub(Review, 'deleteMany', async ({ captainId }) => {
    if (failCleanup) throw new Error('simulated database outage');
    for (let i = reviews.length - 1; i >= 0; i--) if (reviews[i].captainId === captainId) reviews.splice(i, 1);
  });
  stub(Review, 'updateMany', async ({ customerId }, update) => {
    for (const row of reviews) if (row.customerId === customerId) { Object.assign(row, update.$set); delete row.customerId; }
  });
  stub(Otp, 'deleteOne', async (filter) => cleanup.push(['otp', filter._id]));
  stub(PhoneVerification, 'deleteMany', async (filter) => cleanup.push(['verification', filter.phoneNormalized]));
  const app = express(); app.use(express.json()); app.use('/customers', customersRouter); app.use('/auth', authRouter); app.use('/auth', accountRouter); app.use('/captains', captainsRouter);
  app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const request = (path, method, token, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const add = async (role, id, phone = '9000000001') => {
    const account = { _id: id, name: 'Test', phoneNormalized: phone };
    accounts[role].set(id, account);
    return { account, token: await issueSession(role, account) };
  };
  return { accounts, sessions, reviews, cleanup, add, request, fail: (value) => { failCleanup = value; } };
}

test('deletion requires a live session and ignores attacker-supplied account IDs', async (t) => {
  const state = await setup(t);
  const owner = await state.add('customer', 'owner');
  await state.add('customer', 'victim');
  for (const token of [undefined, 'a'.repeat(64), 'malformed']) {
    assert.equal((await state.request('/auth/account', 'DELETE', token, { accountId: 'victim' })).status, 401);
  }
  assert.equal(state.accounts.customer.size, 2);
  assert.equal((await state.request('/auth/account', 'DELETE', owner.token, { accountId: 'victim', role: 'captain' })).status, 200);
  assert.equal(state.accounts.customer.has('owner'), false);
  assert.equal(state.accounts.customer.has('victim'), true);
});

test('deleting a Captain revokes every device, removes listing/reviews, and preserves other roles', async (t) => {
  const state = await setup(t);
  const { account, token } = await state.add('captain', 'captain');
  const secondDevice = await issueSession('captain', account);
  const customer = await state.add('customer', 'customer');
  await state.add('captain', 'other');
  state.reviews.push({ captainId: 'captain' }, { captainId: 'other' });
  assert.ok(state.sessions.has(tokenHash(token)));
  assert.ok(!state.sessions.has(token));
  for (const credential of [token, secondDevice]) assert.equal((await state.request('/auth/session', 'GET', credential)).status, 200);
  assert.deepEqual(await (await state.request('/auth/account', 'DELETE', token)).json(), { deleted: true });
  for (const credential of [token, secondDevice]) {
    assert.equal((await state.request('/auth/session', 'GET', credential)).status, 401);
    assert.equal((await state.request('/captains/captain', 'PATCH', credential, { bio: 'stale device' })).status, 401);
  }
  assert.equal((await state.request('/auth/session', 'GET', customer.token)).status, 200);
  assert.deepEqual(state.reviews, [{ captainId: 'other' }]);
  assert.equal(state.accounts.captain.has('captain'), false);
  assert.equal(state.cleanup.length, 2);
});

test('customer deletion removes linked review text/name without deleting other people with the same name', async (t) => {
  const state = await setup(t);
  const owner = await state.add('customer', 'customer');
  state.reviews.push({ customerId: 'customer', customerName: 'Test', comment: 'personal text', rating: 4 }, { customerId: 'other', customerName: 'Test', comment: 'keep' }, { customerName: 'Test', comment: 'unattributed legacy review' });
  assert.equal((await state.request('/auth/account', 'DELETE', owner.token)).status, 200);
  assert.deepEqual(state.reviews[0], { customerName: 'Deleted user', comment: '', rating: 4 });
  assert.equal(state.reviews[1].comment, 'keep');
  assert.equal(state.reviews[2].comment, 'unattributed legacy review');
});

test('failed cleanup never reports success; it blocks access and allows a deletion retry', async (t) => {
  const state = await setup(t);
  const { account, token } = await state.add('captain', 'captain');
  state.fail(true);
  assert.equal((await state.request('/auth/account', 'DELETE', token)).status, 500);
  assert.equal(account.deletionPending, true);
  assert.equal(state.accounts.captain.has('captain'), true);
  assert.equal((await state.request('/captains/captain', 'PATCH', token, { bio: 'blocked' })).status, 401);
  await assert.rejects(issueSession('captain', account));
  state.fail(false);
  assert.equal((await state.request('/auth/account', 'DELETE', token)).status, 200);
  assert.equal(state.accounts.captain.size, 0);
});

test('expired sessions and signing out one device are enforced server-side', async (t) => {
  const state = await setup(t);
  const { account, token } = await state.add('customer', 'customer');
  const second = await issueSession('customer', account);
  state.sessions.get(tokenHash(token)).expiresAt = new Date(0);
  assert.equal((await state.request('/auth/account', 'DELETE', token)).status, 401);
  assert.equal((await state.request('/auth/signout', 'POST', second)).status, 200);
  assert.equal((await state.request('/auth/session', 'GET', second)).status, 401);
  assert.equal(state.accounts.customer.size, 1);
});


test('real PIN sign-in issues independent sessions and a deleted account cannot sign in again', async (t) => {
  const state = await setup(t);
  const { account } = await state.add('customer', 'customer');
  account.pinHash = await hashPin('8937');
  const first = await state.request('/customers/signin', 'POST', undefined, { phone: '9000000001', pin: '8937' });
  const second = await state.request('/customers/signin', 'POST', undefined, { phone: '9000000001', pin: '8937' });
  assert.equal(first.status, 200); assert.equal(second.status, 200);
  const a = (await first.json()).sessionToken;
  const b = (await second.json()).sessionToken;
  assert.equal(a.length, 64); assert.notEqual(a, b);
  assert.equal((await state.request('/auth/account', 'DELETE', a)).status, 200);
  assert.equal((await state.request('/auth/session', 'GET', b)).status, 401);
  const missing = await state.request('/customers/signin', 'POST', undefined, { phone: '9000000001', pin: '8937' });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'ACCOUNT_NOT_FOUND');
});

test('a live Captain cannot edit another account', async (t) => {
  const state = await setup(t);
  const { token } = await state.add('captain', 'owner');
  await state.add('captain', 'other');
  assert.equal((await state.request('/captains/other', 'PATCH', token, { bio: 'unauthorized edit' })).status, 403);
});

test('missing customer and Captain logins prompt signup while wrong PINs retain retry limits', async (t) => {
  const state = await setup(t);
  for (const [role, path] of [['customer', '/customers/signin'], ['captain', '/auth/captain/signin']]) {
    const missing = await state.request(path, 'POST', undefined, { phone: '9000000001', pin: '8937' });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).code, 'ACCOUNT_NOT_FOUND');
    const { account } = await state.add(role, role);
    account.pinHash = await hashPin('8937');
    account.save = async () => {};
    const wrong = await state.request(path, 'POST', undefined, { phone: '9000000001', pin: '1111' });
    assert.equal(wrong.status, 401);
    const body = await wrong.json();
    assert.match(body.error, /Wrong PIN/);
    assert.equal(body.code, undefined);
    assert.equal(account.failedAttempts, 1);
    account.deletionPending = true;
    const pending = await state.request(path, 'POST', undefined, { phone: '9000000001', pin: '8937' });
    assert.equal(pending.status, 409);
    assert.equal((await pending.json()).code, 'ACCOUNT_DELETION_PENDING');
  }
});
