import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { safeLink } from './links.js';

const STAGES = ['Inbox', 'Offer', 'Interviewing', 'Reply needed', 'In progress', 'New', 'Closed', 'Rejected'];

// Stage badge colours (light + dark), per the design notes.
const STAGE_STYLE = {
  Inbox: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
  'Reply needed': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  'In progress': 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  Interviewing: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  Offer: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  New: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  Closed: 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400',
  Rejected: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400',
};

function StatTile({ label, value, accent }) {
  return (
    <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className={`text-2xl font-semibold ${accent}`}>{value}</div>
      <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}

function PersonIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM3 17a7 7 0 0114 0H3z" />
    </svg>
  );
}

function LeadCard({ lead, onPatch, onDelete }) {
  const [note, setNote] = useState(lead.note);
  useEffect(() => setNote(lead.note), [lead.note, lead.id]);

  const saveNote = () => {
    if (note !== lead.note) onPatch(lead.id, { note });
  };

  const emailLink = safeLink(lead.email_link);
  const isInbox = lead.stage === 'Inbox' || !lead.reviewed;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
              {lead.company || '(no company)'}
            </h3>
            {lead.source === 'gmail' && (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                via Gmail
              </span>
            )}
          </div>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">{lead.role}</p>
          {lead.contact && (
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <PersonIcon /> {lead.contact}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STAGE_STYLE[lead.stage] || ''}`}>
          {lead.stage}
        </span>
      </div>

      {(lead.salary || lead.location || lead.remote) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[lead.salary, lead.location, lead.remote].filter(Boolean).map((t, i) => (
            <span key={i} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {t}
            </span>
          ))}
        </div>
      )}

      <textarea
        className="mt-3 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700 outline-none focus:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
        rows={2}
        value={note}
        placeholder="Next action / context…"
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            saveNote();
            e.currentTarget.blur();
          }
        }}
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <select
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
            value={lead.stage}
            onChange={(e) => onPatch(lead.id, { stage: e.target.value, reviewed: 1 })}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {emailLink && (
            <a
              href={emailLink}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-blue-600 hover:underline dark:text-blue-400"
            >
              Open email ↗
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isInbox && (
            <button
              onClick={() => onPatch(lead.id, { stage: 'New', reviewed: 1 })}
              className="rounded-lg bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700"
            >
              Confirm
            </button>
          )}
          <span className="text-xs text-slate-400">{lead.updated}</span>
          <button
            onClick={() => {
              if (confirm(`Delete ${lead.company || 'this lead'}?`)) onDelete(lead.id);
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/30"
            title="Delete"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function AddForm({ onAdd }) {
  const [form, setForm] = useState({ company: '', role: '', contact: '' });
  const submit = (e) => {
    e.preventDefault();
    if (!form.company.trim()) return;
    onAdd(form);
    setForm({ company: '', role: '', contact: '' });
  };
  const field = (key, placeholder) => (
    <input
      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
      placeholder={placeholder}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
      {field('company', 'Company')}
      {field('role', 'Role')}
      {field('contact', 'Contact')}
      <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
        Add
      </button>
    </form>
  );
}

export default function App() {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [filter, setFilter] = useState('active');
  const [dark, setDark] = useState(() => localStorage.getItem('jt-dark') === '1');
  const [error, setError] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('jt-dark', dark ? '1' : '0');
  }, [dark]);

  const refresh = () =>
    api.listLeads().then((d) => { setLeads(d.leads); setStats(d.stats); }).catch((e) => setError(e.message));

  useEffect(() => { refresh(); }, []);

  const patch = async (id, p) => { await api.updateLead(id, p); refresh(); };
  const add = async (data) => { await api.createLead(data); refresh(); };
  const remove = async (id) => { await api.deleteLead(id); refresh(); };

  const filtered = useMemo(() => {
    if (filter === 'all') return leads;
    if (filter === 'active') return leads.filter((l) => l.stage !== 'Closed' && l.stage !== 'Rejected');
    return leads.filter((l) => l.stage === filter);
  }, [leads, filter]);

  const tabs = ['active', 'all', ...STAGES];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Job Tracker</h1>
          <button
            onClick={() => setDark((d) => !d)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700"
          >
            {dark ? '☀️ Light' : '🌙 Dark'}
          </button>
        </header>

        {error && (
          <div className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">
            Couldn’t reach the API: {error}. Is the server running?
          </div>
        )}

        <div className="mb-5 flex gap-3">
          <StatTile label="Active" value={stats.active ?? 0} accent="text-blue-600 dark:text-blue-400" />
          <StatTile label="To review" value={stats.toReview ?? 0} accent="text-yellow-600 dark:text-yellow-400" />
          <StatTile label="Reply needed" value={stats.replyNeeded ?? 0} accent="text-amber-600 dark:text-amber-400" />
          <StatTile label="Interviewing" value={stats.interviewing ?? 0} accent="text-purple-600 dark:text-purple-400" />
          <StatTile label="Closed" value={stats.closed ?? 0} accent="text-slate-500" />
          <StatTile label="Rejected" value={stats.rejected ?? 0} accent="text-red-500 dark:text-red-400" />
        </div>

        <div className="mb-4">
          <AddForm onAdd={add} />
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                filter === t
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              {t === 'active' ? 'Active' : t === 'all' ? 'All' : t}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No leads in this view.</p>
          ) : (
            filtered.map((lead) => (
              <LeadCard key={lead.id} lead={lead} onPatch={patch} onDelete={remove} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
