'use client';
import { use, useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../../../lib/auth-client';

type Ticket = {
  id: string;
  reference: string;
  subject: string;
  priority: string;
  status: string;
  updatedAt: string;
};
export default function Tickets({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = use(params);
  const { data: session, isPending } = authClient.useSession();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [message, setMessage] = useState('');
  const base = `/api/backend/v1/organizations/${organizationId}/tickets`;
  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Forganizations');
    if (session)
      void fetch(base)
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json() as Promise<{ items: Ticket[] }>;
        })
        .then((result) => setTickets(result.items))
        .catch(() => setMessage('Tickets could not be loaded.'));
  }, [base, isPending, session]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          subject: String(form.get('subject')),
          description: String(form.get('description')),
          category: String(form.get('category')) || null,
          priority: String(form.get('priority')),
          tags: String(form.get('tags'))
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        }),
      });
      if (!response.ok) throw new Error();
      const ticket = (await response.json()) as Ticket;
      window.location.assign(`/org/${organizationId}/tickets/${ticket.id}`);
    } catch {
      setMessage('Ticket could not be created. Check every field and try again.');
    }
  }
  if (isPending || !session)
    return (
      <main className="shell">
        <p>Checking session…</p>
      </main>
    );
  return (
    <main className="shell wide">
      <section className="card stack">
        <nav>
          <a href="/organizations">Organizations</a>
          <a href={`/org/${organizationId}/settings`}>Settings</a>
        </nav>
        <h1>Ticket inbox</h1>
        {tickets.length ? (
          <ul className="ticket-list">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <a href={`/org/${organizationId}/tickets/${ticket.id}`}>
                  <strong>{ticket.reference}</strong> {ticket.subject}
                </a>
                <span>
                  {ticket.status.replaceAll('_', ' ')} · {ticket.priority}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No tickets yet.</p>
        )}
        <h2>Create ticket</h2>
        <form className="stack" onSubmit={create}>
          <label>
            Subject
            <input name="subject" maxLength={160} required />
          </label>
          <label>
            Description
            <textarea name="description" maxLength={20000} required />
          </label>
          <label>
            Category
            <input name="category" maxLength={80} />
          </label>
          <label>
            Tags, comma separated
            <input name="tags" />
          </label>
          <label>
            Priority
            <select name="priority" defaultValue="normal">
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <button>Create ticket</button>
        </form>
        {message && (
          <p className="error" role="status">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}
