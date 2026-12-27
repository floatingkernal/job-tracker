import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.JOB_TRACKER_DB = ':memory:';
const { default: db } = await import('../server/db.js');
const { ingestLeads } = await import('../server/ingest.js');
const { getHistory, getLead, listLeads, updateLead } = await import('../server/leads.js');

const lead = (overrides = {}) => ({
  company: 'Acme', role: 'Senior Backend Engineer',
  thread_id: 'thread-1', message_id: 'message-1', last_email_date: '2026-01-10',
  ...overrides,
});

beforeEach(() => db.exec('DELETE FROM leads'));

test('new leads wait in the Inbox for review', () => {
  const { created } = ingestLeads([lead()]);
  assert.equal(created.length, 1);
  assert.equal(created[0].stage, 'Inbox');
  assert.equal(created[0].reviewed, false);
  assert.equal(created[0].source, 'gmail');
});

test('ingesting the same email twice creates one lead', () => {
  ingestLeads([lead()]);
  const { created, skipped } = ingestLeads([lead()]);
  assert.equal(created.length, 0);
  assert.equal(skipped.length, 1);
  assert.equal(listLeads().length, 1);
});

test('matches on message ID when the thread ID is different', () => {
  ingestLeads([lead()]);
  ingestLeads([lead({ company: 'Other name', thread_id: 'thread-2' })]);
  assert.equal(listLeads().length, 1);
});

test('matches the same company and a similar role across threads', () => {
  ingestLeads([lead()]);
  ingestLeads([lead({
    company: 'ACME!', role: 'Backend Engineer', thread_id: 'thread-2', message_id: 'message-2',
  })]);
  assert.equal(listLeads().length, 1);
});

test('keeps unrelated roles at the same company separate', () => {
  ingestLeads([lead()]);
  ingestLeads([lead({ role: 'Product Designer', thread_id: 'thread-2', message_id: 'message-2' })]);
  assert.equal(listLeads().length, 2);
});

test('a repeat match fills blanks but keeps manual edits', () => {
  const { created: [{ id }] } = ingestLeads([lead()]);
  updateLead(id, { stage: 'Interviewing', note: 'My note', reviewed: 1 });

  ingestLeads([lead({ note: 'Parsed note', salary: '$150K', last_email_date: '2026-01-20' })]);

  const updated = getLead(id);
  assert.equal(updated.stage, 'Interviewing');
  assert.equal(updated.note, 'My note');
  assert.equal(updated.reviewed, true);
  assert.equal(updated.salary, '$150K');
  assert.equal(updated.last_email_date, '2026-01-20');
});

test('records field changes in the history', () => {
  const { created: [{ id }] } = ingestLeads([lead()]);
  updateLead(id, { stage: 'New' });
  const [change] = getHistory(id);
  assert.equal(change.field, 'stage');
  assert.equal(change.old_value, 'Inbox');
  assert.equal(change.new_value, 'New');
});

test('a failed import leaves nothing half-written', () => {
  assert.throws(() => ingestLeads([lead(), null]));
  assert.equal(listLeads().length, 0);
});

test('the CLI works from a folder with spaces in its name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'job tracker '));
  try {
    cpSync(new URL('../server', import.meta.url), join(dir, 'server'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    writeFileSync(join(dir, 'leads.json'), JSON.stringify([lead()]));
    const output = execFileSync(
      process.execPath,
      [join(dir, 'server', 'ingest.js'), join(dir, 'leads.json')],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    assert.match(output, /1 created/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
