import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import cors from 'cors';
import { corsOptions } from '../src/utils/corsOptions.js';

test('restricted web deployment permits Android API reads and authenticated preflight', async (t) => {
  const app = express();
  app.use(cors(corsOptions('https://home-serv.in, https://admin.home-serv.in')));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const origin of ['https://localhost', 'https://home-serv.in', 'https://admin.home-serv.in']) {
    const health = await fetch(base + '/api/health', { headers: { Origin: origin } });
    assert.deepEqual(await health.json(), { ok: true });
    assert.equal(health.headers.get('access-control-allow-origin'), origin);
    assert.match(health.headers.get('vary'), /Origin/);
    const preflight = await fetch(base + '/api/auth/account', { method: 'OPTIONS', headers: {
      Origin: origin, 'Access-Control-Request-Method': 'DELETE', 'Access-Control-Request-Headers': 'authorization,content-type',
    } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
    assert.match(preflight.headers.get('access-control-allow-methods'), /DELETE/);
    assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/);
  }
  for (const origin of ['https://evil.example', 'https://localhost.evil.example', 'http://localhost']) {
    const response = await fetch(base + '/api/health', { headers: { Origin: origin } });
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
});

test('unset allowlist preserves default while configured origins are additive and exact', () => {
  assert.deepEqual(corsOptions(''), {});
  assert.deepEqual(corsOptions(' https://home-serv.in,https://localhost,https://home-serv.in '), { origin: ['https://home-serv.in', 'https://localhost'] });
});
