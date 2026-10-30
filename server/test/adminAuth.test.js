import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import { createRequireAdmin } from '../src/middleware/adminAuth.js';
import { createAdminRouter } from '../src/routes/admin.js';
import { categoriesRouter } from '../src/routes/categories.js';
import { citiesRouter } from '../src/routes/cities.js';
import { captainsRouter } from '../src/routes/captains.js';
import { Captain } from '../src/models/Captain.js';

const audience = 'test.apps.googleusercontent.com';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const verifier = new OAuth2Client();
const auth = createRequireAdmin({
  clientId: () => audience,
  report: () => {},
  verify: async (token, aud) => (await verifier.verifySignedJwtWithCertsAsync(token,
    { test: publicKey.export({ type: 'spki', format: 'pem' }) }, aud,
    ['accounts.google.com', 'https://accounts.google.com'])).getPayload(),
});
function token(overrides = {}, key = privateKey) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${part({ alg: 'RS256', kid: 'test' })}.${part({ sub: 'google-admin-id', iss: 'https://accounts.google.com', aud: audience,
    email: 'admin@home-serv.in', email_verified: true, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, ...overrides })}`;
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
}
async function serve(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options = {}, credential) => fetch(`${base}${path}`, { ...options,
    headers: { 'Content-Type': 'application/json', ...(credential ? { Authorization: `Bearer ${credential}` } : {}), ...options.headers } });
}
function appForAdmin() {
  const app = express(); app.use(express.json()); app.use('/api/admin', createAdminRouter(auth)); return app;
}

test('requires a signed, unexpired Google identity for the configured audience and exact verified email', async (t) => {
  const request = await serve(t, appForAdmin());
  assert.equal((await request('/api/admin/me')).status, 401);
  for (const credential of ['forged', token({ iss: 'https://attacker.example' }), token({ exp: 1 }), token({ sub: '' })]) {
    assert.equal((await request('/api/admin/me', {}, credential)).status, 401);
  }
  assert.equal((await request('/api/admin/me', {}, token({ aud: 'another-client' }))).status, 503);
  const otherKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  assert.equal((await request('/api/admin/me', {}, token({}, otherKey))).status, 401);
  for (const claims of [{ email: 'someone@gmail.com' }, { email: 'admin@home-serv.in.attacker.example' }, { email_verified: false }, { email_verified: 'true' }]) {
    assert.equal((await request('/api/admin/me', {}, token(claims))).status, 403);
  }
  assert.equal((await request('/api/admin/me', { headers: { 'X-Goog-Authenticated-User-Email': 'accounts.google.com:admin@home-serv.in' } })).status, 401);
  const allowed = await request('/api/admin/me', {}, token());
  assert.equal(allowed.status, 200); assert.equal(allowed.headers.get('cache-control'), 'no-store');
  const body = await allowed.json(); assert.equal(body.email, 'admin@home-serv.in'); assert.ok(body.expiresAt > Date.now());
});

test('fails closed when the Google client ID is missing', async (t) => {
  const app = express(); app.use(createRequireAdmin({ clientId: () => '' })); app.get('/', (_req, res) => res.json({}));
  assert.equal((await (await serve(t, app))('/', {}, token())).status, 503);
});

test('all admin mutations reject anonymous and other-account requests before database access', async (t) => {
  const request = await serve(t, appForAdmin());
  for (const [path, method] of [['categories', 'POST'], ['categories/test/toggle', 'PATCH'], ['cities/test/toggle', 'PATCH'], ['captains/test/verification', 'PATCH']]) {
    for (const credential of [undefined, token({ email: 'other@gmail.com' })]) {
      assert.equal((await request(`/api/admin/${path}`, { method, body: '{}' }, credential)).status, credential ? 403 : 401);
    }
  }
});

test('old category/city URLs require auth; public captain updates cannot set privileged fields', async (t) => {
  const previous = process.env.GOOGLE_ADMIN_CLIENT_ID; process.env.GOOGLE_ADMIN_CLIENT_ID = audience;
  t.after(() => { if (previous === undefined) delete process.env.GOOGLE_ADMIN_CLIENT_ID; else process.env.GOOGLE_ADMIN_CLIENT_ID = previous; });
  const app = express(); app.use(express.json()); app.use('/api/categories', categoriesRouter); app.use('/api/cities', citiesRouter); app.use('/api/captains', captainsRouter);
  const request = await serve(t, app);
  for (const [path, method] of [['categories', 'POST'], ['categories/test/toggle', 'PATCH'], ['cities/test/toggle', 'PATCH']]) {
    assert.equal((await request(`/api/${path}`, { method, body: '{}' })).status, 401);
  }
  for (const body of [{ kycStatus: 'verified' }, { rating: 5 }, { reviewCount: 99 }, { bio: 'test', kycStatus: 'verified' }]) {
    assert.equal((await request('/api/captains/test', { method: 'PATCH', body: JSON.stringify(body) })).status, 403);
  }
});

test('authorized verification accepts only supported states and ignores injected profile fields', async (t) => {
  const previous = Captain.findByIdAndUpdate;
  const calls = [];
  Captain.findByIdAndUpdate = async (...args) => { calls.push(args); return { id: args[0], ...args[1] }; };
  t.after(() => { Captain.findByIdAndUpdate = previous; });
  const request = await serve(t, appForAdmin());
  const patch = (body) => request('/api/admin/captains/test/verification', { method: 'PATCH', body: JSON.stringify(body) }, token());
  assert.equal((await patch({ kycStatus: 'invalid' })).status, 400);
  assert.equal(calls.length, 0);
  const response = await patch({ kycStatus: 'verified', rating: 5, categories: ['injected'] });
  assert.equal(response.status, 200);
  assert.deepEqual(calls[0], ['test', { kycStatus: 'verified' }, { new: true, runValidators: true }]);
  assert.equal((await patch({ kycStatus: 'rejected' })).status, 200);
});

test('authorized category and city changes work while public catalog reads remain available', async (t) => {
  const { Category } = await import('../src/models/Category.js');
  const { City } = await import('../src/models/City.js');
  const originals = { categoryFind: Category.find, categoryFindById: Category.findById, categoryCreate: Category.create, cityFind: City.find, cityFindById: City.findById };
  let saves = 0;
  const category = { id: 'electrician', isActive: true, save: async () => { saves++; } };
  const city = { id: 'test', isActive: true, save: async () => { saves++; } };
  Category.find = async () => [category];
  Category.findById = async (id) => id === 'electrician' ? category : null;
  Category.create = async (data) => data;
  City.find = () => ({ sort: async () => [city] });
  City.findById = async () => city;
  t.after(() => { Category.find = originals.categoryFind; Category.findById = originals.categoryFindById; Category.create = originals.categoryCreate; City.find = originals.cityFind; City.findById = originals.cityFindById; });
  const app = appForAdmin(); app.use('/api/categories', categoriesRouter); app.use('/api/cities', citiesRouter);
  const request = await serve(t, app);
  assert.equal((await request('/api/categories')).status, 200);
  assert.equal((await request('/api/cities')).status, 200);
  const created = await request('/api/admin/categories', { method: 'POST', body: JSON.stringify({ title: 'Test Service', iconName: 'Wrench' }) }, token());
  assert.equal(created.status, 201); assert.equal((await created.json())._id, 'test-service');
  assert.equal((await request('/api/admin/categories/electrician/toggle', { method: 'PATCH', body: '{}' }, token())).status, 200);
  assert.equal(category.isActive, false);
  assert.equal((await request('/api/admin/cities/test/toggle', { method: 'PATCH', body: '{}' }, token())).status, 200);
  assert.equal(city.isActive, false); assert.equal(saves, 2);
});


test('reports safe diagnostics for Google certificate outages and OAuth client mismatches', async (t) => {
  for (const [message, status, code] of [
    ['Failed to retrieve verification certificates: network timeout', 503, 'GOOGLE_KEYS_UNAVAILABLE'],
    ['Wrong recipient, payload audience != requiredAudience', 503, 'GOOGLE_CLIENT_MISMATCH'],
    ['Token used too late: PRIVATE_JWT_CONTENT', 401, 'GOOGLE_TOKEN_EXPIRED'],
    ['Token used too early: PRIVATE_JWT_CONTENT', 401, 'GOOGLE_TOKEN_NOT_YET_VALID'],
    ['Invalid token signature: PRIVATE_JWT_CONTENT', 401, 'GOOGLE_TOKEN_INVALID'],
  ]) {
    const entries = [];
    const app = express();
    app.use(createRequireAdmin({ clientId: () => ` ${audience} `, verify: async (_token, expected) => { assert.equal(expected, audience); throw new Error(message); }, report: (entry) => entries.push(entry) }));
    app.get('/', (_req, res) => res.json({}));
    const request = await serve(t, app);
    const response = await request('/', {}, 'PRIVATE_BEARER_TOKEN');
    assert.equal(response.status, status);
    const body = await response.json();
    assert.equal(body.code, code);
    assert.equal(entries[0].reference, body.reference);
    assert.equal(entries[0].expectedClientId, audience);
    for (const secret of ['PRIVATE_JWT_CONTENT', 'PRIVATE_BEARER_TOKEN']) {
      assert.ok(!JSON.stringify(entries).includes(secret));
      assert.ok(!JSON.stringify(body).includes(secret));
    }
  }
});
