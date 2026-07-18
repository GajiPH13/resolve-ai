'use client';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
export default function Register() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    if (password !== String(form.get('confirm'))) {
      setMessage('Passwords do not match.');
      setBusy(false);
      return;
    }
    const { error } = await authClient.signUp.email({
      name: String(form.get('name')),
      email: String(form.get('email')),
      password,
      callbackURL: '/auth-result',
    });
    setMessage(
      error
        ? 'Unable to create the account. Check the details and try again.'
        : 'If the address can be registered, a verification email is on its way.',
    );
    setBusy(false);
  }
  return (
    <main className="shell">
      <form className="card stack" onSubmit={submit}>
        <h1>Create account</h1>
        <label>
          Name
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirm password
          <input name="confirm" type="password" required autoComplete="new-password" />
        </label>
        {message && <p role="status">{message}</p>}
        <button disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <a href="/login">Already have an account?</a>
      </form>
    </main>
  );
}
