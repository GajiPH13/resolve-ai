import { Suspense } from 'react';
export default function ResultLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p>Checking verification…</p>
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
