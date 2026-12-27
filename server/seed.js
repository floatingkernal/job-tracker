import db from './db.js';
import { createLead } from './leads.js';

// Fictional sample data. Every company and person here is made up.
const SEED = [
  {
    id: 'sample-1', company: 'Northwind Robotics', role: 'Senior Backend Engineer',
    contact: 'Jordan Example', stage: 'Interviewing',
    note: 'Technical interview booked. Review queueing and idempotency.',
    salary: '$150-170K', location: 'Canada', remote: 'Remote', updated: '2026-01-14',
  },
  {
    id: 'sample-2', company: 'Bluebird Health', role: 'Full-Stack Developer (Python/React)',
    contact: 'Sam Placeholder', stage: 'Reply needed',
    note: 'Asked for availability next week.',
    salary: '$140-160K', remote: 'Remote', updated: '2026-01-13',
  },
  {
    id: 'sample-3', company: 'Harbour Analytics', role: 'Platform Engineer',
    contact: 'Alex Sample', stage: 'In progress', note: 'Intro call done, awaiting next steps.',
    location: 'Toronto', remote: 'Hybrid', updated: '2026-01-12',
  },
  {
    id: 'sample-4', company: 'Maple Ledger', role: 'Software Engineer, Payments',
    contact: 'Robin Demo', stage: 'Inbox', reviewed: 0, source: 'gmail',
    note: 'Recruiter reached out about a payments team role.',
    salary: '$145K', remote: 'Remote', confidence: 0.86,
    thread_id: 'sample-thread-4', message_id: 'sample-message-4',
    email_link: 'https://mail.google.com/', last_email_date: '2026-01-15', updated: '2026-01-15',
  },
  {
    id: 'sample-5', company: 'Cedar Logistics', role: 'Backend Developer',
    contact: 'Casey Test', stage: 'Closed', note: 'Role requires full-time onsite.',
    location: 'Vancouver', remote: 'Onsite', updated: '2026-01-08',
  },
];

const count = db.prepare('SELECT COUNT(*) AS n FROM leads').get().n;
if (count > 0) {
  console.log(`Leads table already has ${count} row(s); skipping seed.`);
} else {
  for (const lead of SEED) {
    createLead({ created_at: lead.updated, ...lead });
  }
  console.log(`Seeded ${SEED.length} sample leads.`);
}
