'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';

type Organization = { id: string; name: string; slug: string; timezone: string };
export default function Organizations() {
  const { data: session, isPending } = authClient.useSession();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Forganizations');
    if (session)
      void fetch('/api/backend/v1/organizations')
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json() as Promise<Organization[]>;
        })
        .then(setOrganizations)
        .catch(() => setMessage('Organizations could not be loaded.'));
  }, [session, isPending]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch('/api/backend/v1/organizations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: String(form.get('name')),
          slug: String(form.get('slug')),
          timezone: String(form.get('timezone')),
        }),
      });
      if (!response.ok) {
        setMessage(
          response.status === 409
            ? 'That organization URL is unavailable.'
            : 'The organization could not be created. Check every field.',
        );
        return;
      }
      const organization = (await response.json()) as Organization;
      window.location.assign(`/org/${organization.id}/settings`);
    } catch {
      setMessage('The organization service is unavailable. Try again.');
    }
  }
  if (isPending || !session)
    return (
      <main className="shell">
        <p>Checking session…</p>
      </main>
    );
  return (
    <main className="shell">
      <section className="card stack">
        <h1>Organizations</h1>
        <p className="muted">Create a workspace or open one you already belong to.</p>
        {organizations.length === 0 ? (
          <p>No organizations yet.</p>
        ) : (
          <ul>
            {organizations.map((organization) => (
              <li key={organization.id}>
                <a href={`/org/${organization.id}/settings`}>{organization.name}</a>{' '}
                <span className="muted">({organization.slug})</span>
                {' · '}
                <a href={`/org/${organization.id}/tickets`}>Tickets</a>
              </li>
            ))}
          </ul>
        )}
        <h2>Create organization</h2>
        <form className="stack" onSubmit={create}>
          <label>
            Name
            <input name="name" minLength={2} maxLength={100} required />
          </label>
          <label>
            URL slug
            <input
              name="slug"
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              minLength={3}
              maxLength={50}
              required
            />
          </label>
          <label>
            Timezone
            <input name="timezone" defaultValue="Europe/Berlin" required />
          </label>
          <button>Create organization</button>
        </form>
        {message && (
          <p role="status" className="error">
            {message}
          </p>
        )}
        <a href="/security">Security settings</a>
      </section>
    </main>
  );
}
