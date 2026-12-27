import { randomUUID } from 'node:crypto';
import db from './db.js';

// Pipeline stages in display/sort priority order. "Inbox" is the triage zone
// where auto-ingested (unreviewed) leads land before entering the real funnel.
export const STAGES = [
  'Inbox',
  'Offer',
  'Interviewing',
  'Reply needed',
  'In progress',
  'New',
  'Closed',
  'Rejected',
];

const STAGE_PRIORITY = Object.fromEntries(STAGES.map((s, i) => [s, i]));

// Columns a client is allowed to write via the API / ingestion.
const WRITABLE = new Set([
  'company', 'role', 'contact', 'stage', 'note',
  'next_action', 'next_action_date', 'salary', 'location', 'remote',
  'source', 'reviewed', 'message_id', 'thread_id', 'email_link',
  'confidence', 'last_email_date',
]);

const today = () => new Date().toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString();

function rowToLead(row) {
  if (!row) return null;
  return { ...row, reviewed: Boolean(row.reviewed) };
}

export function listLeads() {
  const rows = db.prepare('SELECT * FROM leads').all();
  return rows
    .map(rowToLead)
    .sort((a, b) => {
      const pa = STAGE_PRIORITY[a.stage] ?? 999;
      const pb = STAGE_PRIORITY[b.stage] ?? 999;
      if (pa !== pb) return pa - pb;
      return (b.updated || '').localeCompare(a.updated || ''); // newest first within a stage
    });
}

export function getLead(id) {
  return rowToLead(db.prepare('SELECT * FROM leads WHERE id = ?').get(id));
}

export function getHistory(id) {
  return db
    .prepare('SELECT * FROM lead_history WHERE lead_id = ? ORDER BY id DESC')
    .all(id);
}

const insertHistory = db.prepare(
  'INSERT INTO lead_history (lead_id, field, old_value, new_value, at) VALUES (?, ?, ?, ?, ?)'
);

export function createLead(input = {}) {
  const id = input.id || `l_${randomUUID().slice(0, 8)}`;
  const lead = {
    id,
    company: input.company ?? '',
    role: input.role ?? '',
    contact: input.contact ?? '',
    stage: STAGES.includes(input.stage) ? input.stage : 'New',
    note: input.note ?? '',
    next_action: input.next_action ?? '',
    next_action_date: input.next_action_date ?? '',
    salary: input.salary ?? '',
    location: input.location ?? '',
    remote: input.remote ?? '',
    source: input.source ?? 'manual',
    reviewed: input.reviewed === undefined ? 1 : input.reviewed ? 1 : 0,
    message_id: input.message_id ?? '',
    thread_id: input.thread_id ?? '',
    email_link: input.email_link ?? '',
    confidence: input.confidence ?? 1.0,
    last_email_date: input.last_email_date ?? '',
    created_at: input.created_at ?? today(),
    updated: input.updated ?? today(),
  };

  db.prepare(
    `INSERT INTO leads
      (id, company, role, contact, stage, note, next_action, next_action_date,
       salary, location, remote, source, reviewed, message_id, thread_id,
       email_link, confidence, last_email_date, created_at, updated)
     VALUES
      (@id, @company, @role, @contact, @stage, @note, @next_action, @next_action_date,
       @salary, @location, @remote, @source, @reviewed, @message_id, @thread_id,
       @email_link, @confidence, @last_email_date, @created_at, @updated)`
  ).run(lead);

  return getLead(id);
}

export function updateLead(id, patch = {}) {
  const existing = getLead(id);
  if (!existing) return null;

  const at = nowIso();
  const sets = [];
  const values = {};

  for (const [key, value] of Object.entries(patch)) {
    if (!WRITABLE.has(key)) continue;
    if (key === 'stage' && !STAGES.includes(value)) continue;
    const normalized = key === 'reviewed' ? (value ? 1 : 0) : value;
    const oldValue = key === 'reviewed' ? (existing.reviewed ? 1 : 0) : existing[key];
    if (normalized === oldValue) continue;

    sets.push(`${key} = @${key}`);
    values[key] = normalized;
    insertHistory.run(id, key, String(oldValue ?? ''), String(normalized ?? ''), at);
  }

  if (sets.length === 0) return existing;

  values.id = id;
  values.updated = today();
  db.prepare(`UPDATE leads SET ${sets.join(', ')}, updated = @updated WHERE id = @id`).run(values);
  return getLead(id);
}

export function deleteLead(id) {
  const info = db.prepare('DELETE FROM leads WHERE id = ?').run(id);
  return info.changes > 0;
}

export function stats() {
  const all = listLeads();
  const done = new Set(['Closed', 'Rejected']);
  return {
    active: all.filter((l) => !done.has(l.stage)).length,
    toReview: all.filter((l) => !l.reviewed || l.stage === 'Inbox').length,
    replyNeeded: all.filter((l) => l.stage === 'Reply needed').length,
    interviewing: all.filter((l) => l.stage === 'Interviewing').length,
    closed: all.filter((l) => l.stage === 'Closed').length,
    rejected: all.filter((l) => l.stage === 'Rejected').length,
  };
}
