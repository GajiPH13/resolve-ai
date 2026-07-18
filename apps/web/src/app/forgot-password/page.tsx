'use client';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
export default function Forgot() {
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await authClient.requestPasswordReset({
      email: String(form.get('email')),
      redirectTo: '/reset-password',
    });
    setDone(true);
  }
  return (
    <main className="shell">
      <form className="card stack" onSubmit={submit}>
        <h1>Reset password</h1>
        <p>Enter your email. We’ll send instructions if an account can receive them.</p>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        {done && (
          <p className="success" role="status">
            If an account matches, reset instructions are on their way.
          </p>
        )}
        <button>Send instructions</button>
      </form>
    </main>
  );
}
