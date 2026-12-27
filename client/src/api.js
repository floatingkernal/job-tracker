// Thin API client. Same-origin /api works in dev (Vite proxy) and prod (Express static).
const json = async (res) => {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

export const api = {
  listLeads: () => fetch('/api/leads').then(json),
  createLead: (data) =>
    fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then(json),
  updateLead: (id, patch) =>
    fetch(`/api/leads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then(json),
  deleteLead: (id) => fetch(`/api/leads/${id}`, { method: 'DELETE' }).then(json),
};
