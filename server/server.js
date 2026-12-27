import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';

import {
  listLeads, getLead, getHistory, createLead, updateLead, deleteLead, stats, STAGES,
} from './leads.js';
import { ingestLeads } from './ingest.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
// There is no login, so only accept connections from this computer by default.
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
app.use(express.json({ limit: '2mb' }));

const api = express.Router();

api.get('/health', (_req, res) => res.json({ ok: true }));
api.get('/stages', (_req, res) => res.json({ stages: STAGES }));

api.get('/leads', (_req, res) => {
  res.json({ leads: listLeads(), stats: stats() });
});

api.get('/leads/:id', (req, res) => {
  const lead = getLead(req.params.id);
  if (!lead) return res.status(404).json({ error: 'not found' });
  res.json({ lead, history: getHistory(lead.id) });
});

api.post('/leads', (req, res) => {
  const lead = createLead(req.body || {});
  res.status(201).json({ lead });
});

api.patch('/leads/:id', (req, res) => {
  const lead = updateLead(req.params.id, req.body || {});
  if (!lead) return res.status(404).json({ error: 'not found' });
  res.json({ lead });
});

api.delete('/leads/:id', (req, res) => {
  const ok = deleteLead(req.params.id);
  if (!ok) return res.status(404).json({ error: 'not found' });
  res.json({ ok: true });
});

// Ingestion endpoint — a running server can also accept parsed leads over HTTP.
api.post('/ingest', (req, res) => {
  const body = req.body || {};
  const items = Array.isArray(body) ? body : body.leads || [];
  const result = ingestLeads(items);
  res.json({
    created: result.created.length,
    updated: result.updated.length,
    skipped: result.skipped.length,
    createdLeads: result.created,
  });
});

app.use('/api', api);

// Serve the built React client in production (`npm run build` -> ./dist).
const distDir = join(__dirname, '..', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(join(distDir, 'index.html')));
}

export const server = app.listen(PORT, HOST, () => {
  console.log(`Job Tracker API on http://${HOST}:${server.address().port}`);
  if (!existsSync(distDir)) {
    console.log('Client not built yet — run `npm run dev` for live dev, or `npm run build`.');
  }
});
