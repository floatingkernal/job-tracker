import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

process.env.JOB_TRACKER_DB = ':memory:';
process.env.PORT = '0';
delete process.env.HOST;
const { server } = await import('../server/server.js');

let base;
before(async () => {
  if (!server.listening) await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

const send = (path, method, body) => fetch(base + path, {
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('only listens on this computer by default', () => {
  assert.equal(server.address().address, '127.0.0.1');
});

test('creates, updates and deletes a lead', async () => {
  const created = await send('/leads', 'POST', { company: 'Acme' });
  assert.equal(created.status, 201);
  const { lead } = await created.json();

  const patched = await (await send(`/leads/${lead.id}`, 'PATCH', { stage: 'Offer' })).json();
  assert.equal(patched.lead.stage, 'Offer');

  assert.equal((await fetch(`${base}/leads/${lead.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await fetch(`${base}/leads/${lead.id}`)).status, 404);
});

test('ingests leads over HTTP', async () => {
  const res = await send('/ingest', 'POST', [{ company: 'Globex', role: 'Engineer' }]);
  assert.equal((await res.json()).created, 1);
});
