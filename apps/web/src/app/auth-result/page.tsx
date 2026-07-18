'use client';
import { useSearchParams } from 'next/navigation';
export default function AuthResult() {
  const error = useSearchParams().get('error');
  return (
    <main className="shell">
      <section className="card stack">
        <h1>{error ? 'Verification failed' : 'Email verified'}</h1>
        <p>
          {error
            ? 'The link is invalid or expired. Request another verification email and try again.'
            : 'Your email is verified. You can now sign in.'}
        </p>
        <a href="/login">Return to sign in</a>
      </section>
    </main>
  );
}
