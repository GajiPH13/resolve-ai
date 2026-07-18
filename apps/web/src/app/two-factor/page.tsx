'use client';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
export default function TwoFactor() {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code'));
    const backup = form.get('backup') === 'on';
    const result = backup
      ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice: false })
      : await authClient.twoFactor.verifyTotp({ code, trustDevice: false });
    if (result.error) setError('The code is invalid or the account is temporarily locked.');
    else window.location.assign('/security');
  }
  return (
    <main className="shell">
      <form className="card stack" onSubmit={submit}>
        <h1>Two-factor verification</h1>
        <label>
          Authenticator or recovery code
          <input name="code" required autoComplete="one-time-code" />
        </label>
        <label>
          <span>
            <input name="backup" type="checkbox" /> Use a recovery code
          </span>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button>Verify</button>
      </form>
    </main>
  );
}
