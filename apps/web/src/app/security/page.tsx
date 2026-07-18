'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';

type SessionItem = {
  token: string;
  createdAt: Date;
  userAgent?: string | null;
  ipAddress?: string | null;
};

export default function Security() {
  const { data: session, isPending } = authClient.useSession();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [message, setMessage] = useState('');
  const [totpUri, setTotpUri] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Fsecurity');
    if (session)
      void authClient.listSessions().then(({ data }) => setSessions((data ?? []) as SessionItem[]));
  }, [session, isPending]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { error } = await authClient.changePassword({
      currentPassword: String(form.get('current')),
      newPassword: String(form.get('next')),
      revokeOtherSessions: true,
    });
    setMessage(error ? 'Password change failed.' : 'Password changed and other sessions revoked.');
  }

  async function enableTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { data, error } = await authClient.twoFactor.enable({
      password: String(form.get('password')),
    });
    if (error) {
      setMessage('Two-factor setup could not be started. Sign in again and retry.');
      return;
    }
    setTotpUri(data.totpURI);
    setBackupCodes(data.backupCodes);
    setMessage('Scan the URI and verify a code to complete setup.');
  }

  async function verifyTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { error } = await authClient.twoFactor.verifyTotp({
      code: String(form.get('code')),
      trustDevice: false,
    });
    setMessage(
      error
        ? 'The authenticator code was not accepted.'
        : 'Two-factor authentication is enabled. Store the recovery codes safely.',
    );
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
        <h1>Security</h1>
        <p>Signed in as {session.user.email}</p>
        <a href="/organizations">Organizations</a>
        <h2>Change password</h2>
        <form className="stack" onSubmit={changePassword}>
          <label>
            Current password
            <input name="current" type="password" required autoComplete="current-password" />
          </label>
          <label>
            New password
            <input
              name="next"
              type="password"
              minLength={12}
              maxLength={128}
              required
              autoComplete="new-password"
            />
          </label>
          <button>Change password</button>
        </form>
        <h2>Two-factor authentication</h2>
        <form className="stack" onSubmit={enableTwoFactor}>
          <label>
            Confirm password
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          <button>Start TOTP setup</button>
        </form>
        {totpUri && (
          <>
            <p className="muted">
              Authenticator URI: <code>{totpUri}</code>
            </p>
            <form className="stack" onSubmit={verifyTwoFactor}>
              <label>
                Authenticator code
                <input name="code" required autoComplete="one-time-code" />
              </label>
              <button>Verify and enable</button>
            </form>
            <div>
              <strong>Recovery codes</strong>
              <ul>
                {backupCodes.map((code) => (
                  <li key={code}>
                    <code>{code}</code>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
        {message && <p role="status">{message}</p>}
        <h2>Active sessions</h2>
        {sessions.map((item) => (
          <div key={item.token}>
            <span>
              {item.userAgent ?? 'Unknown device'} · {item.ipAddress ?? 'Unknown location'}
            </span>{' '}
            <button
              onClick={() =>
                void authClient
                  .revokeSession({ token: item.token })
                  .then(() =>
                    setSessions((current) =>
                      current.filter((sessionItem) => sessionItem.token !== item.token),
                    ),
                  )
              }
            >
              Revoke
            </button>
          </div>
        ))}
        <button
          className="secondary"
          onClick={() =>
            void authClient.revokeOtherSessions().then(() => setMessage('Other sessions revoked.'))
          }
        >
          Revoke other sessions
        </button>
        <button
          onClick={() =>
            void authClient.signOut({
              fetchOptions: { onSuccess: () => window.location.assign('/') },
            })
          }
        >
          Sign out
        </button>
      </section>
    </main>
  );
}
