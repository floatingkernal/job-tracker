import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import db from './db.js';
import { createLead, updateLead, getLead } from './leads.js';

// Normalize a string for fuzzy matching (lowercase, strip punctuation/whitespace).
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Find an existing lead that this parsed email most likely refers to.
// Priority: same Gmail thread > same message > same company + overlapping role.
function findMatch(parsed) {
  if (parsed.thread_id) {
    const byThread = db.prepare('SELECT * FROM leads WHERE thread_id = ? LIMIT 1').get(parsed.thread_id);
    if (byThread) return byThread;
  }
  if (parsed.message_id) {
    const byMsg = db.prepare('SELECT * FROM leads WHERE message_id = ? LIMIT 1').get(parsed.message_id);
    if (byMsg) return byMsg;
  }
  if (parsed.company) {
    const company = norm(parsed.company);
    const role = norm(parsed.role);
    const candidates = db.prepare('SELECT * FROM leads').all();
    for (const c of candidates) {
      if (norm(c.company) !== company) continue;
      // Same company is a strong signal; tighten with role overlap when we have a role.
      if (!role || !norm(c.role)) return c;
      const roleWords = new Set(role.split(' '));
      const overlap = norm(c.role).split(' ').filter((w) => roleWords.has(w)).length;
      if (overlap >= 1) return c;
    }
  }
  return null;
}

/**
 * Ingest an array of parsed leads (from a Claude Gmail scan).
 * New leads land in the "Inbox" stage, reviewed=0, awaiting human triage.
 * Matches to existing leads refresh provenance/recency without clobbering
 * manual edits to stage or note.
 *
 * @param {Array<object>} parsedLeads
 * @returns {{created: object[], updated: object[], skipped: object[]}}
 */
export function ingestLeads(parsedLeads = []) {
  const result = { created: [], updated: [], skipped: [] };

  const run = db.transaction((items) => {
    for (const raw of items) {
      const parsed = {
        company: raw.company ?? '',
        role: raw.role ?? '',
        contact: raw.contact ?? '',
        note: raw.note ?? '',
        salary: raw.salary ?? '',
        location: raw.location ?? '',
        remote: raw.remote ?? '',
        message_id: raw.message_id ?? raw.messageId ?? '',
        thread_id: raw.thread_id ?? raw.threadId ?? '',
        email_link: raw.email_link ?? raw.emailLink ?? '',
        confidence: raw.confidence ?? 0.7,
        last_email_date: raw.last_email_date ?? raw.lastEmailDate ?? raw.date ?? '',
      };

      if (!parsed.company && !parsed.thread_id && !parsed.message_id) {
        result.skipped.push({ reason: 'no company / thread / message id', raw });
        continue;
      }

      const match = findMatch(parsed);

      if (!match) {
        const created = createLead({
          ...parsed,
          stage: 'Inbox',
          reviewed: 0,
          source: 'gmail',
        });
        result.created.push(created);
        continue;
      }

      // Refresh recency + provenance; only touch fields that are safe to update.
      const patch = {};
      if (parsed.last_email_date && parsed.last_email_date > (match.last_email_date || '')) {
        patch.last_email_date = parsed.last_email_date;
      }
      if (parsed.email_link && !match.email_link) patch.email_link = parsed.email_link;
      if (parsed.message_id && !match.message_id) patch.message_id = parsed.message_id;
      if (parsed.thread_id && !match.thread_id) patch.thread_id = parsed.thread_id;
      if (parsed.salary && !match.salary) patch.salary = parsed.salary;
      if (parsed.location && !match.location) patch.location = parsed.location;

      if (Object.keys(patch).length === 0) {
        result.skipped.push({ reason: 'duplicate, nothing new', id: match.id });
        continue;
      }
      result.updated.push(updateLead(match.id, patch) || getLead(match.id));
    }
  });

  run(parsedLeads);
  return result;
}

// CLI entry: `npm run ingest -- path/to/leads.json`  (or pipe JSON via stdin).
function main() {
  const fileArg = process.argv[2];
  let payload;
  if (fileArg) {
    payload = JSON.parse(readFileSync(fileArg, 'utf8'));
  } else {
    payload = JSON.parse(readFileSync(0, 'utf8')); // stdin
  }
  const items = Array.isArray(payload) ? payload : payload.leads || [];
  const res = ingestLeads(items);
  console.log(
    `Ingested: ${res.created.length} created, ${res.updated.length} updated, ${res.skipped.length} skipped.`
  );
  if (res.created.length) {
    console.log('New (in Inbox, awaiting review):');
    for (const l of res.created) console.log(`  - ${l.company} — ${l.role || '(role?)'}`);
  }
}

// Run as CLI only when invoked directly, not when imported by the server.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
