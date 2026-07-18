'use client';
import { use, useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../../../lib/auth-client';

type Organization = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  branding: { primaryColor: string | null };
  supportEmail: string | null;
};
type Membership = {
  id: string;
  userId: string;
  role: 'support_agent' | 'team_lead' | 'organization_admin';
  status: 'active' | 'suspended';
};
export default function OrganizationSettings({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = use(params);
  const { data: session, isPending } = authClient.useSession();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Membership[] | null>(null);
  const [message, setMessage] = useState('');
  const base = `/api/backend/v1/organizations/${organizationId}`;
  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Forganizations');
    if (session) {
      void fetch(base)
        .then(async (response) => {
          if (response.status === 403) {
            setMessage('You do not have access to this organization.');
            return null;
          }
          if (!response.ok) throw new Error();
          return response.json() as Promise<Organization>;
        })
        .then(setOrganization)
        .catch(() => setMessage('Organization settings could not be loaded.'));
      void fetch(`${base}/members`)
        .then(async (response) => (response.ok ? (response.json() as Promise<Membership[]>) : null))
        .then(setMembers);
    }
  }, [session, isPending, base]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(base, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: String(form.get('name')),
          timezone: String(form.get('timezone')),
          supportEmail: String(form.get('supportEmail')) || null,
          branding: { primaryColor: String(form.get('primaryColor')) || null },
        }),
      });
      setMessage(
        response.ok
          ? 'Organization settings saved.'
          : response.status === 403
            ? 'Administrator permission is required.'
            : 'Settings could not be saved.',
      );
      if (response.ok) setOrganization((await response.json()) as Organization);
    } catch {
      setMessage('The organization service is unavailable. Try again.');
    }
  }
  async function changeRole(membershipId: string, role: Membership['role']) {
    try {
      const response = await fetch(`${base}/members/${membershipId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      setMessage(
        response.ok
          ? 'Member role updated.'
          : response.status === 403
            ? 'The role change is not permitted.'
            : 'Member role could not be updated.',
      );
      if (response.ok) {
        const updated = (await response.json()) as Membership;
        setMembers(
          (current) =>
            current?.map((member) => (member.id === updated.id ? updated : member)) ?? null,
        );
      }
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
  if (!organization)
    return (
      <main className="shell">
        <section className="card">
          <p role="status">{message || 'Loading organization…'}</p>
          <a href="/organizations">Back to organizations</a>
        </section>
      </main>
    );
  return (
    <main className="shell">
      <section className="card stack">
        <h1>{organization.name}</h1>
        <p className="muted">Organization URL: {organization.slug}</p>
        <form className="stack" onSubmit={save}>
          <label>
            Name
            <input name="name" defaultValue={organization.name} required />
          </label>
          <label>
            Timezone
            <input name="timezone" defaultValue={organization.timezone} required />
          </label>
          <label>
            Support email
            <input
              name="supportEmail"
              type="email"
              defaultValue={organization.supportEmail ?? ''}
            />
          </label>
          <label>
            Brand color
            <input
              name="primaryColor"
              pattern="#[0-9a-fA-F]{6}"
              defaultValue={organization.branding.primaryColor ?? ''}
              placeholder="#3157c8"
            />
          </label>
          <button>Save settings</button>
        </form>
        {members && (
          <>
            <h2>Members</h2>
            {members.map((member) => (
              <div key={member.id}>
                <span>{member.userId}</span>{' '}
                <select
                  aria-label={`Role for ${member.userId}`}
                  value={member.role}
                  onChange={(event) =>
                    void changeRole(member.id, event.target.value as Membership['role'])
                  }
                >
                  <option value="support_agent">Support agent</option>
                  <option value="team_lead">Team lead</option>
                  <option value="organization_admin">Administrator</option>
                </select>
              </div>
            ))}
          </>
        )}
        {message && <p role="status">{message}</p>}
        <a href="/organizations">Back to organizations</a>
      </section>
    </main>
  );
}
