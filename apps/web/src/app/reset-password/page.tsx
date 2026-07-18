'use client';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
export default function Reset() {
  const token = useSearchParams().get('token') ?? '';
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    const { error } = await authClient.resetPassword({ token, newPassword: password });
    setMessage(
      error ? 'This reset link is invalid or expired.' : 'Password reset. You can now sign in.',
    );
  }
  return (
    <main className="shell">
      <form className="card stack" onSubmit={submit}>
        <h1>Choose a new password</h1>
        <label>
          New password
          <input
            name="password"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
          />
        </label>
        {message && <p role="status">{message}</p>}
        <button disabled={!token}>Reset password</button>
      </form>
    </main>
  );
}
