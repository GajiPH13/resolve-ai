'use client';
import { use, useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../../../../lib/auth-client';

type Ticket = {
  id: string;
  reference: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  assignedMembershipId: string | null;
};
type Message = {
  id: string;
  authorUserId: string;
  kind: 'public' | 'internal';
  body: string;
  createdAt: string;
};
type TicketEvent = {
  id: string;
  type: string;
  fromStatus?: string;
  toStatus?: string;
  createdAt: string;
};
type Assignee = { _id: string; userId: string; role: string };
export default function TicketWorkspace({
  params,
}: {
  params: Promise<{ organizationId: string; ticketId: string }>;
}) {
  const { organizationId, ticketId } = use(params);
  const { data: session, isPending } = authClient.useSession();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [assignees, setAssignees] = useState<Assignee[] | null>(null);
  const [notice, setNotice] = useState('');
  const base = `/api/backend/v1/organizations/${organizationId}/tickets/${ticketId}`;
  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Forganizations');
    if (session)
      void fetch(base)
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json() as Promise<{
            ticket: Ticket;
            messages: Message[];
            events: TicketEvent[];
          }>;
        })
        .then((result) => {
          setTicket(result.ticket);
          setMessages(result.messages);
          setEvents(result.events);
        })
        .catch(() => setNotice('Ticket could not be loaded.'));
    if (session)
      void fetch(`${base.slice(0, base.lastIndexOf('/'))}/available/assignees`)
        .then(async (response) => (response.ok ? (response.json() as Promise<Assignee[]>) : null))
        .then(setAssignees);
  }, [base, isPending, session]);
  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(`${base}/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: String(form.get('kind')), body: String(form.get('body')) }),
      });
      if (!response.ok) throw new Error();
      const created = (await response.json()) as Message;
      setMessages((current) => [...current, created]);
      event.currentTarget.reset();
      setNotice('Message added.');
    } catch {
      setNotice('Message could not be added.');
    }
  }
  async function updateStatus(status: string) {
    try {
      const previousStatus = ticket?.status;
      const response = await fetch(base, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error();
      const updated = (await response.json()) as Ticket;
      setTicket(updated);
      if (previousStatus && previousStatus !== updated.status)
        setEvents((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            type: 'ticket.status_changed',
            fromStatus: previousStatus,
            toStatus: updated.status,
            createdAt: new Date().toISOString(),
          },
        ]);
      setNotice('Ticket status updated.');
    } catch {
      setNotice('Status could not be updated.');
    }
  }
  async function assign(assignedMembershipId: string | null) {
    try {
      const response = await fetch(base, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ assignedMembershipId }),
      });
      if (!response.ok) throw new Error();
      setTicket((await response.json()) as Ticket);
      setNotice('Ticket assignment updated.');
    } catch {
      setNotice('Assignment could not be updated.');
    }
  }
  if (isPending || !session)
    return (
      <main className="shell">
        <p>Checking session…</p>
      </main>
    );
  if (!ticket)
    return (
      <main className="shell">
        <section className="card">
          <p role="status">{notice || 'Loading ticket…'}</p>
        </section>
      </main>
    );
  return (
    <main className="shell wide">
      <section className="card stack">
        <nav>
          <a href={`/org/${organizationId}/tickets`}>Ticket inbox</a>
          <a href="/organizations">Organizations</a>
        </nav>
        <p className="muted">{ticket.reference}</p>
        <h1>{ticket.subject}</h1>
        <p>{ticket.description}</p>
        <p>
          <strong>Status:</strong> {ticket.status.replaceAll('_', ' ')} · <strong>Priority:</strong>{' '}
          {ticket.priority}
        </p>
        <label>
          Change status
          <select
            aria-label="Ticket status"
            value={ticket.status}
            onChange={(event) => void updateStatus(event.target.value)}
          >
            {[
              'new',
              'triaged',
              'investigating',
              'awaiting_agent_review',
              'awaiting_customer',
              'awaiting_approval',
              'escalated',
              'resolved',
              'closed',
            ].map((status) => (
              <option key={status} value={status}>
                {status.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        {assignees && (
          <label>
            Assigned agent
            <select
              aria-label="Assigned agent"
              value={ticket.assignedMembershipId ?? ''}
              onChange={(event) => void assign(event.target.value || null)}
            >
              <option value="">Unassigned</option>
              {assignees.map((assignee) => (
                <option key={assignee._id} value={assignee._id}>
                  {assignee.userId} ({assignee.role.replaceAll('_', ' ')})
                </option>
              ))}
            </select>
          </label>
        )}
        <h2>Conversation</h2>
        {messages.length ? (
          messages.map((message) => (
            <article className="message" key={message.id}>
              <strong>{message.kind === 'internal' ? 'Private note' : 'Public reply'}</strong>
              <p>{message.body}</p>
              <small>{message.authorUserId}</small>
            </article>
          ))
        ) : (
          <p>No replies yet.</p>
        )}
        <h2>History</h2>
        <ol>
          {events.map((event) => (
            <li key={event.id}>
              {event.type === 'ticket.status_changed'
                ? `${(event.fromStatus ?? 'unknown').replaceAll('_', ' ')} → ${(event.toStatus ?? 'unknown').replaceAll('_', ' ')}`
                : event.type.replaceAll('.', ' ')}
            </li>
          ))}
        </ol>
        <form className="stack" onSubmit={reply}>
          <label>
            Message
            <textarea name="body" maxLength={20000} required />
          </label>
          <label>
            Visibility
            <select name="kind">
              <option value="public">Public reply</option>
              <option value="internal">Private internal note</option>
            </select>
          </label>
          <button>Add message</button>
        </form>
        {notice && <p role="status">{notice}</p>}
      </section>
    </main>
  );
}
