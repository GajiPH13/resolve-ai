import { Suspense } from 'react';
export default function LoginLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p>Loading sign in…</p>
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
