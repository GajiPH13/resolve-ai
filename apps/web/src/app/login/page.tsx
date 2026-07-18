'use client';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
import { safeRedirect } from '../../lib/safe-redirect';
export default function Login() {
  const params = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const result = await authClient.signIn.email({
      email: String(form.get('email')),
      password: String(form.get('password')),
      callbackURL: safeRedirect(params.get('next')),
    });
    if (result.error) setError('Sign-in failed. Check your credentials and verification status.');
    setBusy(false);
  }
  return (
    <main className="shell">
      <form className="card stack" onSubmit={submit}>
        <h1>Sign in</h1>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button
          className="secondary"
          type="button"
          onClick={() =>
            void authClient.signIn.social({
              provider: 'google',
              callbackURL: safeRedirect(params.get('next')),
            })
          }
        >
          Continue with Google
        </button>
        <nav>
          <a href="/forgot-password">Forgot password?</a>
          <a href="/register">Create account</a>
        </nav>
      </form>
    </main>
  );
}
