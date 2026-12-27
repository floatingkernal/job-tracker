# Job Tracker

A local-first dashboard for running a job search, with an AI agent doing the data entry.

Recruiter emails are easy to lose track of. Here, Claude reads recruiter mail through a Gmail
MCP connector and turns it into structured leads. They wait in an **Inbox** until you review
them, so the agent can suggest leads but never changes the real pipeline on its own.

![Job Tracker dashboard showing fictional sample leads](docs/screenshot.png)

## Features

- **Pipeline dashboard:** stages, notes, stats, filters and dark mode
- **Human review:** agent-created leads stay unreviewed until you confirm or delete them
- **Safe to re-run:** scanning the same email again doesn't create a duplicate lead
- **Audit trail:** edits to a lead are recorded field by field
- **Local storage:** your leads live in one SQLite file on your machine

## How it works

```
Gmail ──(MCP)──> Claude ──(JSON)──> ingest ──> SQLite <──> Express API <──> React UI
                                      │
                                      └─ dedupe, then place in Inbox for review
```

The app has no Gmail credentials or email-parsing code. The agent's only job is to produce
JSON in a fixed format, so any other tool that produces the same format would work too.

### Design decisions

- **Deduplication** checks the Gmail thread ID, then the message ID, then the company name plus
  at least one shared word in the role. The last check catches the same job arriving in a new
  thread, but can merge two similar roles at one company.
- **Your edits win.** A repeat match can update the last email date and fill in blanks, but never
  overwrites your stage or notes.
- **Each import is one transaction,** so a failure partway through leaves nothing half-written.
- **Node's built-in SQLite** avoids compiling a native module. WAL mode lets the dashboard keep
  reading while an import writes.

## Stack

React, Tailwind CSS and Vite · Node.js and Express · SQLite (`node:sqlite`)

## Getting started

Requires Node.js 22.13 or later.

```bash
npm install
npm run seed     # optional: load fictional sample leads
npm run dev      # http://localhost:5173
```

To run the production build on a single port:

```bash
npm run build
npm start        # http://localhost:3001
```

Set `JOB_TRACKER_DB` to use a different database file, or `PORT` to change the API port. The dev
client expects the API on port 3001.

Run the tests with:

```bash
npm test
```

## Importing leads

Save this as `leads.json`:

```json
[
  {
    "company": "Acme",
    "role": "Senior Backend Engineer",
    "contact": "Jane Recruiter",
    "note": "Reached out about a remote Django role",
    "salary": "$150K",
    "location": "Remote US",
    "remote": "Remote",
    "thread_id": "example-thread-1",
    "message_id": "example-message-1",
    "last_email_date": "2026-01-15",
    "confidence": 0.82
  }
]
```

Then run:

```bash
npm run ingest -- leads.json
```

You can also pipe JSON to `npm run ingest`, or send it to `POST /api/ingest`. To automate it, have
an agent with Gmail access search for new recruiter mail on a schedule and import the result.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/leads` | List leads and stats |
| GET | `/api/leads/:id` | Get one lead and its history |
| POST | `/api/leads` | Create a lead |
| PATCH | `/api/leads/:id` | Update a lead |
| DELETE | `/api/leads/:id` | Delete a lead |
| POST | `/api/ingest` | Import parsed leads |

## Privacy and limitations

- This is a single-user app with no authentication, so the server only accepts connections from
  your own computer by default. Setting `HOST` changes that; don't expose it to a network you
  don't trust.
- Leads are stored locally, but the AI provider you use for scanning processes the emails it reads.
- Imported leads are treated as untrusted: only `https://` email links are clickable.
- Automated tests cover importing, the API and link checks, but not the React interface.

## License

[MIT](LICENSE)
